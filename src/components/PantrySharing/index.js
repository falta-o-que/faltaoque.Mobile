import { useEffect, useRef, useState } from 'react';
import { Alert, Modal, Share } from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { useAppPreferences } from '../../contexts/AppPreferencesContext';
import { CancelCircleIcon, RemoveUserIcon, UsersIcon } from '../../assets/icons/export';
import FormField from '../FormField';
import ButtonClick from '../ButtonClick';
import { Overlay, Card, Scroller } from '../CreatePantryModal/styles';
import ModalActionButton from '../ModalActionButton';
import {LeaveAction, LeaveLabel, RevokeAction, RevokeLabel} from './styles';
import { ModalHeadingRow, ModalTitle, ClosePosition, PersonIcon, SharingContent, InviteDetails, CodeLabel, Empty, Panel, PanelHeader, Title, MemberRow, Avatar, Name, Remove, Hint, Error, Body, Link, LinkText, Code } from './styles';
import * as sharing from '../../services/pantrySharingService';
const message = (error, t) => t(error?.remoteCommitted ? 'sharing.committed' : error?.message === 'SHARING_OUTCOME_UNKNOWN' ? 'sharing.unknown' : error?.message === 'SHARING_INVALID_CODE' ? 'sharing.invalid' : error?.status === 403 ? 'sharing.forbidden' : error?.status === 404 ? 'sharing.notFound' : error?.status === 410 ? 'sharing.expired' : error?.status === 409 ? 'sharing.conflict' : 'sharing.error');
export function PantryMembersPanel({
  pantry,
  onLeft,
  visible = true,
  disabled = false,
  showInvite = false
}) {
  const {
    account
  } = useAuth();
  const {
    t,
    language
  } = useAppPreferences();
  const [state, setState] = useState(null),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(null),
    [uncertain, setUncertain] = useState(false);
  const generation = useRef(0),
    readVersion = useRef(0),
    lock = useRef(false);
  const accountId = account?.id,
    pantryId = pantry?.id;
  const valid = token => token === generation.current;
  const load = async () => {
    const token = generation.current,
      read = ++readVersion.current;
    setLoading(true);
    setError(null);
    try {
      const result = await sharing.readSharing(accountId, pantryId);
      if (valid(token) && read === readVersion.current) {
        setState(result);
        setUncertain(false);
      }
    } catch (cause) {
      if (valid(token) && read === readVersion.current) setError(message(cause, t));
    } finally {
      if (valid(token) && read === readVersion.current) setLoading(false);
    }
  };
  useEffect(() => {
    generation.current++;
    lock.current = false;
    setState(null);
    setError(null);
    setBusy(false);
    setUncertain(false);
    if (visible && accountId && pantryId) load();
    return () => {
      generation.current++;
    };
  }, [visible, accountId, pantryId]);
  const run = async (operation, {
    left = false
  } = {}) => {
    if (lock.current || disabled) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    const token = generation.current;
    try {
      await operation();
      if (!valid(token)) return;
      if (left) {
        onLeft?.();
        return;
      }
      await load();
    } catch (cause) {
      if (valid(token)) {
        setError(message(cause, t));
        if (cause.message === 'SHARING_OUTCOME_UNKNOWN' || cause.remoteCommitted) setUncertain(true);
        if (left && cause.remoteCommitted) onLeft?.();
      }
    } finally {
      if (valid(token)) {
        lock.current = false;
        setBusy(false);
      }
    }
  };
  const confirm = (title, body, operation, options) => Alert.alert(title, body, [{
    text: t('sharing.cancel'),
    style: 'cancel'
  }, {
    text: t('sharing.confirm'),
    style: 'destructive',
    onPress: () => run(operation, options)
  }]);
  const blocked = disabled || busy || loading || uncertain || Boolean(error);
  const others = state?.members.filter(member => member.id !== accountId) ?? [];
  const invite = state?.invite;
  return <>
  <Panel>
   <PanelHeader accessibilityRole="button" accessibilityLabel={t('sharing.saved')} disabled={disabled || busy || loading} onPress={load}><Title>{t('sharing.members')}</Title><UsersIcon/></PanelHeader>
   {loading ? <Body><Hint accessibilityLiveRegion="polite">{t('sharing.load')}</Hint></Body> : null}
   {!loading && state && !others.length ? <Body><Empty>{t('sharing.empty')}</Empty></Body> : null}
   {!loading && state ? others.map(member => <MemberRow key={member.id}>
    <Avatar $color={member.avatarColor} /><Name numberOfLines={1} ellipsizeMode="tail">{member.name}</Name>
    <Remove accessibilityRole="button" accessibilityLabel={t('sharing.remove', {
          name: member.name
        })} accessibilityState={{
          disabled: blocked
        }} disabled={blocked} onPress={() => confirm(t('sharing.confirmRemove'), t('sharing.confirmRemoveBody', {
          name: member.name
        }), () => sharing.removeSharingMember(accountId, pantryId, member.id))}><RemoveUserIcon/></Remove>
   </MemberRow>) : null}
   {state?.members.length > 1 && (
     <LeaveAction disabled={blocked} accessibilityState={{disabled: blocked}}
       onPress={() => confirm(t('sharing.confirmLeave'), t('sharing.leaveBody'),
         () => sharing.removeSharingMember(accountId, pantryId, accountId), {left: true})}>
       <LeaveLabel>{t('sharing.leave')}</LeaveLabel>
     </LeaveAction>
   )}
  </Panel>
  {error ? <Error accessibilityRole="alert" accessibilityLiveRegion="polite">{error}</Error> : null}
  {!busy && error ? <Link accessibilityRole="button" disabled={disabled || loading} onPress={load}><LinkText>{t(error ? 'sharing.retry' : 'sharing.saved')}</LinkText></Link> : null}
  {showInvite && state ? <>
   {invite ? <>
    <InviteDetails>
      <CodeLabel>{t('sharing.code')}</CodeLabel>
      <Code selectable>{invite.shareInvite}</Code>
    <Hint>{t('sharing.expires', {
            date: new Date(invite.expiresAt).toLocaleString(language)
          })}</Hint>
      <RevokeAction disabled={blocked} accessibilityState={{disabled: blocked}}
        onPress={() => confirm(t('sharing.confirmRevoke'), t('sharing.revokeBody'),
          () => sharing.revokeSharingInvite(accountId, pantryId))}>
        <RevokeLabel>{t('sharing.revoke')}</RevokeLabel>
      </RevokeAction>
    </InviteDetails>
    <ButtonClick disabled={blocked} title={t('sharing.share')} onPress={async () => {
          try {
            await Share.share({
              message: t('sharing.message', {
                name: pantry.name,
                code: invite.shareInvite
              })
            });
          } catch (cause) {
            setError(message(cause, t));
          }
        }} />
   </> : <ButtonClick disabled={blocked} title={t(busy ? 'sharing.busy' : 'sharing.invite')} onPress={() => run(() => sharing.createSharingInvite(accountId, pantryId))} />}
  </> : null}
 </>;
}
function SharingHeader({title, closeLabel, disabled, onClose}) {
  return (
    <ModalHeadingRow>
      <PersonIcon/>
      <ModalTitle>{title}</ModalTitle>
      <ClosePosition>
        <ModalActionButton accessibilityLabel={closeLabel} Icon={CancelCircleIcon} variant="cancel" disabled={disabled} onPress={onClose}/>
      </ClosePosition>
    </ModalHeadingRow>
  );
}

export default function PantrySharingModal({
  visible,
  pantry,
  onClose,
  onLeft
}) {
  const {
    t
  } = useAppPreferences();
  return <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}><Overlay accessibilityViewIsModal><Card>
  <SharingHeader title={t('sharing.title')} closeLabel={t('sharing.close')} onClose={onClose}/>
  <Scroller keyboardShouldPersistTaps="handled"><SharingContent>
  {visible && pantry ? <PantryMembersPanel pantry={pantry} onLeft={onLeft} showInvite /> : null}
 </SharingContent></Scroller></Card></Overlay></Modal>;
}
export function JoinPantryModal({
  visible,
  onClose,
  onJoined
}) {
  const {
    account
  } = useAuth();
  const {
    t
  } = useAppPreferences();
  const [code, setCode] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(null),
    [uncertain, setUncertain] = useState(false);
  const generation = useRef(0),
    lock = useRef(false);
  useEffect(() => {
    generation.current++;
    setCode('');
    setError(null);
    setBusy(false);
    setUncertain(false);
    lock.current = false;
    return () => {
      generation.current++;
    };
  }, [visible, account?.id]);
  const close = () => {
    if (!lock.current) onClose();
  };
  const submit = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    const token = generation.current;
    try {
      await sharing.joinSharingInvite(account?.id, code);
      if (token === generation.current) onJoined?.();
    } catch (cause) {
      if (token === generation.current) {
        setError(message(cause, t));
        if (cause.message === 'SHARING_OUTCOME_UNKNOWN' || cause.remoteCommitted) setUncertain(true);
      }
    } finally {
      if (token === generation.current) {
        lock.current = false;
        setBusy(false);
      }
    }
  };
  return <Modal transparent animationType="fade" visible={visible} onRequestClose={close}><Overlay accessibilityViewIsModal><Card>
  <SharingHeader title={t('sharing.useInvite')} closeLabel={t('sharing.close')} disabled={busy} onClose={close}/>
  <Scroller keyboardShouldPersistTaps="handled"><SharingContent><Hint>{t('sharing.joinHint')}</Hint>
  <FormField accessibilityLabel={t('sharing.code')} placeholder={t('sharing.code')} value={code} onChangeText={setCode} editable={!busy && !uncertain} autoCapitalize="none" autoCorrect={false} maxLength={36} />
  {error ? <Error accessibilityRole="alert" accessibilityLiveRegion="polite">{error}</Error> : null}
  <ButtonClick title={t(busy ? 'sharing.joining' : 'sharing.join')} disabled={busy || !code.trim() || uncertain} onPress={submit} />
 </SharingContent></Scroller></Card></Overlay></Modal>;
}

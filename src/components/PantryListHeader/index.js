import {useAppPreferences} from '../../contexts/AppPreferencesContext';
import {Header, InviteAction, InviteIcon} from './styles';

export default function PantryListHeader({children, onUseInvite}) {
    const {t} = useAppPreferences();

    return (
        <Header>
            {children}
            <InviteAction accessibilityRole="button" accessibilityLabel={t('sharing.useInvite')} onPress={onUseInvite}>
                <InviteIcon/>
            </InviteAction>
        </Header>
    );
}

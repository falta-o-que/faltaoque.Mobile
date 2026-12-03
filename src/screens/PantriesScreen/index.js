import {getConnectionState, subscribeConnection} from '../../services/connectivityService';
import {useCallback, useRef, useState} from 'react';
import {ActivityIndicator, Alert, RefreshControl} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';

import Navbar from '../../components/Navbar';
import {JoinPantryModal} from '../../components/PantrySharing';
import CreatePantryModal, {PantryFormModal} from '../../components/CreatePantryModal';
import QuickActionButton from '../../components/QuickActionButton';
import {AddCircleIcon} from '../../assets/icons/export';
import PantryCard from '../../components/PantryCard';
import PantryDestinationModal from '../../components/PantryDestinationModal';
import SearchField from '../../components/SearchField';
import {useAuth} from '../../contexts/AuthContext';
import {useAppPreferences} from '../../contexts/AppPreferencesContext';
import {AUTHENTICATED_ROUTES} from '../../navigation/routes';
import * as pantryService from '../../services/pantryService';
import {showUserErrorAlert} from '../../utils/userErrors';
import {
    Avatar,
    Content,
    CreateAction,
    EmptyText,
    GradientBackground,
    Header,
    InviteButton,
    InviteIcon,
    InviteLabel,
    ErrorPanel,
    ErrorSymbol,
    ErrorHint,
    LoadError,
    PantryList,
    PantrySection,
    PantryTitle,
    RetryButton,
    RetryText,
    SearchArea,
    Screen,
    TitleRow,
} from './styles';

const normalizeSearchText = (value) => value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export default function PantriesScreen({navigation}) {
    const {account} = useAuth();
    const {t} = useAppPreferences();
    const [pantries, setPantries] = useState([]);
    const [pantriesLoading, setPantriesLoading] = useState(true);
    const [pantriesRefreshing, setPantriesRefreshing] = useState(false);
    const [pantriesError, setPantriesError] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedPantry, setSelectedPantry] = useState(null);
    const [pantryForEdit, setPantryForEdit] = useState(null);
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [isJoinOpen,setIsJoinOpen]=useState(false);
    const [isSavingPantry, setIsSavingPantry] = useState(false);
    const pantriesFocused = useRef(false);
    const pantriesLoadVersion = useRef(0);
    const pantriesLoadInFlight = useRef(null);

    const loadPantries = useCallback(({refresh = false} = {}) => {
        if (!pantriesFocused.current) return Promise.resolve();
        if (pantriesLoadInFlight.current) {
            if (refresh) setPantriesRefreshing(true);
            return pantriesLoadInFlight.current.promise;
        }

        const version = ++pantriesLoadVersion.current;
        if (refresh) {
            setPantriesRefreshing(true);
        } else {
            setPantriesLoading(true);
        }
        setPantriesError(null);

        let receivedPantries = false;
        const request = {
            version,
            promise: pantryService.listPantries(account?.id, {onPantriesReady: (items) => {
                if (!pantriesFocused.current || pantriesLoadVersion.current !== version) return;
                receivedPantries = true;
                setPantries(items);
                setPantriesLoading(false);
            }}),
        };
        pantriesLoadInFlight.current = request;

        request.promise = request.promise
            .then((storedPantries) => {
                if (pantriesFocused.current && pantriesLoadVersion.current === version) {
                    setPantries(storedPantries);
                    setPantriesError(null);
                }
            })
            .catch(() => {
                if (pantriesFocused.current && pantriesLoadVersion.current === version) {
                    if (!refresh && !receivedPantries) setPantries([]);
                    setPantriesError(t('pantries.loadError'));
                }
            })
            .finally(() => {
                if (pantriesLoadInFlight.current !== request) return;
                pantriesLoadInFlight.current = null;
                if (!pantriesFocused.current || pantriesLoadVersion.current !== version) return;
                setPantriesLoading(false);
                setPantriesRefreshing(false);
            });

        return request.promise;
    }, [account?.id, t]);

    const invalidatePantriesLoad = useCallback(() => {
        pantriesLoadVersion.current += 1;
        pantriesLoadInFlight.current = null;
        setPantriesLoading(false);
        setPantriesRefreshing(false);
    }, []);

    useFocusEffect(useCallback(() => {
        pantriesFocused.current = true;
        setPantriesRefreshing(false);
        loadPantries();

        let wasBlocked = getConnectionState().blocked;
        const unsubscribeConnection = subscribeConnection(({blocked}) => {
            if (wasBlocked && !blocked) {
                pantriesLoadVersion.current++;
                pantriesLoadInFlight.current = null;
                loadPantries({refresh: true});
            }
            wasBlocked = blocked;
        });

        return () => {
            unsubscribeConnection();
            pantriesFocused.current = false;
            pantriesLoadVersion.current += 1;
            pantriesLoadInFlight.current = null;
        };
    }, [account?.id, loadPantries]));

    const filteredPantries = searchQuery.trim() ? pantries.filter((pantry) => normalizeSearchText(pantry.name).includes(normalizeSearchText(searchQuery))) : pantries;

    const handleCreatePantry = async (data) => {
        try {
            const pantry = await pantryService.createPantry({...data, accountId: account?.id});
            invalidatePantriesLoad();
            setPantries((current) => [...current, pantry]);
            setSearchQuery('');
            setIsCreateOpen(false);
        } catch (error) {
            showUserErrorAlert(error, {
                title: t('home.createPantryError'),
                fallback: t('home.createPantryFallback'),
                dismissText: t('common.ok'),
                t
            });
        }
    };

    const handleSavePantry = async (changes) => {
        if (isSavingPantry) return;
        setIsSavingPantry(true);
        try {
            const updated = await pantryService.updatePantry({
                accountId: account?.id, pantryId: pantryForEdit?.id, ...changes,
            });
            invalidatePantriesLoad();
            setPantries((current) => current.map((pantry) => pantry.id === updated.id ? updated : pantry));
            setPantryForEdit(null);
        } catch (error) {
            showUserErrorAlert(error, {
                title: t('pantries.saveErrorTitle'), fallback: t('pantries.saveError'), dismissText: t('common.ok'), t
            });
        } finally {
            setIsSavingPantry(false);
        }
    };

    const handleDeletePantry = () => {
        const pantry = pantryForEdit;
        if (!pantry || isSavingPantry) return;
        Alert.alert(t('pantries.deleteTitle'), t('pantries.deleteMessage', {name: pantry.name}), [{
            text: t('pantries.cancel'), style: 'cancel'
        }, {
            text: t('pantries.delete'), style: 'destructive', onPress: async () => {
                setIsSavingPantry(true);
                try {
                    await pantryService.deletePantry({accountId: account?.id, pantryId: pantry.id});
                    invalidatePantriesLoad();
                    setPantries((current) => current.filter((item) => item.id !== pantry.id));
                    setSelectedPantry((current) => current?.id === pantry.id ? null : current);
                    setPantryForEdit(null);
                } catch (error) {
                    showUserErrorAlert(error, {
                        title: t('pantries.deleteErrorTitle'),
                        fallback: t('pantries.deleteError'),
                        dismissText: t('common.ok'),
                        t
                    });
                } finally {
                    setIsSavingPantry(false);
                }
            }
        },]);
    };

    const handleOpenPantry = () => {
        const pantryId = selectedPantry?.id;
        setSelectedPantry(null);
        if (pantryId) navigation.navigate(AUTHENTICATED_ROUTES.PANTRY, {pantryId});
    };

    const handleOpenShoppingList = () => {
        const pantryId = selectedPantry?.id;
        setSelectedPantry(null);
        if (pantryId) navigation.navigate(AUTHENTICATED_ROUTES.GROCERY_LIST, {pantryId});
    };

    const handleRefreshPantries = useCallback(() => {
        loadPantries({refresh: true});
    }, [loadPantries]);

    const handleNavbarItemChange = (key, item) => {
        if (key === 'profile') navigation.navigate(AUTHENTICATED_ROUTES.HOME); else if (key === 'shopping-list') navigation.navigate(AUTHENTICATED_ROUTES.GROCERY_PANTRY_PICKER); else if (key === 'dashboard') navigation.navigate(AUTHENTICATED_ROUTES.DASHBOARD_PANTRY_PICKER); else if (key !== 'pantry') Alert.alert(t('pantries.comingSoon'), t('pantries.comingSoonMessage', {feature: item.label}), [{text: t('common.ok')}]);
    };

    return (<Screen edges={['top', 'right', 'left']}>
        <GradientBackground/>
        <Content>
            <Header>
                <TitleRow>
                    <Avatar $color={account?.avatarColor}/>
                    <PantryTitle>{t('pantries.title')}</PantryTitle>
                </TitleRow>
                <SearchArea>
                    <SearchField
                        accessibilityLabel={t('pantries.searchA11y')}
                        onChangeText={setSearchQuery}
                        placeholder={t('pantries.search')}
                        value={searchQuery}
                    />
                    <InviteButton accessibilityRole="button" onPress={() => setIsJoinOpen(true)}>
                        <InviteIcon/>
                        <InviteLabel>{t('sharing.useInvite')}</InviteLabel>
                    </InviteButton>
                </SearchArea>
            </Header>
            <PantrySection>
                <PantryList refreshControl={<RefreshControl
                    refreshing={pantriesRefreshing}
                    onRefresh={handleRefreshPantries}
                />}>
                    {pantriesLoading ? <ActivityIndicator accessibilityLabel={t('common.loading')}/> : null}
                    {!pantriesLoading && pantriesError ? (<ErrorPanel>
                        <ErrorSymbol>!</ErrorSymbol>
                        <LoadError accessibilityLiveRegion="polite"
                                   accessibilityRole="alert">{pantriesError}</LoadError>
                        <ErrorHint>{t('pantries.errorHint')}</ErrorHint>
                        <RetryButton accessibilityRole="button" onPress={() => loadPantries()}>
                            <RetryText>{t('pantries.retry')}</RetryText>
                        </RetryButton>
                    </ErrorPanel>) : null}
                    {!pantriesLoading && filteredPantries.length === 0 && !pantriesError ? (<EmptyText>
                        {pantries.length === 0 ? t('shopping.noPantries') : t('pantries.noneFound')}
                    </EmptyText>) : null}
                    {!pantriesLoading && !pantriesError && filteredPantries.length > 0 ? (<>
                    {filteredPantries.map((pantry) => (<PantryCard
                        key={pantry.id}
                        color={pantry.color}
                        name={pantry.name}
                        productCount={pantry.productCount}
                        shoppingListCount={pantry.shoppingListCount}
                        shoppingListCountUnavailable={pantry.shoppingListCountUnavailable}
                        onPress={() => setSelectedPantry(pantry)}
                        onSettingsPress={() => setPantryForEdit(pantry)}
                    />))}
                    </>) : null}
                </PantryList>
                <CreateAction>
                    <QuickActionButton Icon={AddCircleIcon} accessibilityLabel={t('home.createPantry')}
                                       onPress={() => setIsCreateOpen(true)} text={t('home.create')}/>
                </CreateAction>
            </PantrySection>
        </Content>
        <CreatePantryModal visible={isCreateOpen} onCreate={handleCreatePantry}
                           onRequestClose={() => setIsCreateOpen(false)}/>
        <JoinPantryModal visible={isJoinOpen} onClose={() => {setIsJoinOpen(false); loadPantries({refresh:true});}} onJoined={() => {setIsJoinOpen(false); loadPantries({refresh:true});}}/>
        <PantryFormModal
            onLeft={() => {setPantryForEdit(null); loadPantries({refresh:true});}}
            busy={isSavingPantry}
            onDelete={handleDeletePantry}
            onRequestClose={() => setPantryForEdit(null)}
            onSave={handleSavePantry}
            pantry={pantryForEdit}
            visible={Boolean(pantryForEdit)}
        />
        <PantryDestinationModal
            onOpenPantry={handleOpenPantry}
            onOpenShoppingList={handleOpenShoppingList}
            onRequestClose={() => setSelectedPantry(null)}
            pantryName={selectedPantry?.name}
            visible={Boolean(selectedPantry)}
        />
        <Navbar activeItem="pantry" onItemChange={handleNavbarItemChange}/>
    </Screen>);
}

import {getConnectionState, subscribeConnection} from '../../services/connectivityService';
import {useCallback, useEffect, useRef, useState} from 'react';
import * as Notifications from 'expo-notifications';
import {useFocusEffect} from '@react-navigation/native';
import {ActivityIndicator, Alert, Keyboard, RefreshControl} from 'react-native';

import Navbar from '../../components/Navbar';
import {JoinPantryModal} from '../../components/PantrySharing';
import CreatePantryModal, {PantryFormModal} from '../../components/CreatePantryModal';
import PantryCard from '../../components/PantryCard';
import PantryListHeader from '../../components/PantryListHeader';
import PantryDestinationModal from '../../components/PantryDestinationModal';
import QuickActionButton from '../../components/QuickActionButton';
import NotificationsScreen from '../NotificationsScreen';
import ProfileScreen from '../ProfileScreen';
import SettingsScreen from '../SettingsScreen';
import {
    AddCircleIcon, PantryIcon, SettingsIcon, SinoIcon, UserIcon,
} from '../../assets/icons/export';
import {useAuth} from '../../contexts/AuthContext';
import {useAppPreferences} from '../../contexts/AppPreferencesContext';
import {AUTHENTICATED_ROUTES} from '../../navigation/routes';
import {showUserErrorAlert} from '../../utils/userErrors';
import * as pantryService from '../../services/pantryService';
import {listNotifications, syncDeviceNotifications} from '../../services/notificationService';
import {
    Avatar,
    Content,
    CreateAction,
    EmptyText,
    Greeting,
    GreetingRow,
    GreetingText,
    ErrorPanel,
    ErrorSymbol,
    ErrorHint,
    LoadError,
    RetryButton,
    RetryText,
    PantryList,
    PantryTitle,
    Question,
    QuickActions,
    Screen,
    PantrySection,
    Section,
    Subtitle,
} from './styles';

export function HomeScreen({navigation, route}) {
    const {account} = useAuth();
    const {t} = useAppPreferences();
    const quickActions = [{
        key: 'pantry', label: t('home.action.pantry'), text: t('home.action.pantry'), icon: PantryIcon
    }, {
        key: 'notifications',
        label: t('home.action.notifications'),
        text: t('home.action.notificationsShort'),
        icon: SinoIcon
    }, {
        key: 'profile', label: t('home.action.profile'), text: t('home.action.profile'), icon: UserIcon
    }, {key: 'settings', label: t('home.action.settings'), text: t('home.action.settingsShort'), icon: SettingsIcon},];
    const [selectedAction, setSelectedAction] = useState('pantry');
    const [keyboardVisible, setKeyboardVisible] = useState(false);
    const [isCreatePantryModalOpen, setIsCreatePantryModalOpen] = useState(false);
    const [isJoinOpen, setIsJoinOpen] = useState(false);
    const [selectedPantry, setSelectedPantry] = useState(null);
    const [pantryForEdit, setPantryForEdit] = useState(null);
    const [isSavingPantry, setIsSavingPantry] = useState(false);
    const [pantries, setPantries] = useState([]);
    const [pantriesLoading, setPantriesLoading] = useState(true);
    const [pantriesRefreshing, setPantriesRefreshing] = useState(false);
    const [pantriesError, setPantriesError] = useState(null);
    const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
    const requestedNotificationPermission = useRef(false);
    const pantriesFocused = useRef(false);
    const pantriesLoadVersion = useRef(0);
    const pantriesLoadInFlight = useRef(null);

    useEffect(() => {
        const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
        const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
        setKeyboardVisible(Keyboard.isVisible());
        return () => { show.remove(); hide.remove(); };
    }, []);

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
                    setPantriesError(t('home.loadPantriesError'));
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

    useEffect(() => {
        const section = route?.params?.section;
        if (!['pantry', 'notifications', 'profile', 'settings'].includes(section)) return;
        setSelectedAction(section);
        navigation.setParams({section: undefined});
    }, [navigation, route?.params?.section, t]);

    useFocusEffect(useCallback(() => {
        let isMounted = true;
        const shouldRequestNotificationPermission = !requestedNotificationPermission.current;
        requestedNotificationPermission.current = true;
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

        syncDeviceNotifications(account?.id, shouldRequestNotificationPermission ? {requestPermission: true} : undefined)
            .then(({unreadCount}) => {
                if (isMounted) setUnreadNotificationCount(unreadCount);
            })
            .catch(() => listNotifications(account?.id)
                .then((items) => {
                    if (isMounted) setUnreadNotificationCount(items.filter((item) => !item.isRead).length);
                })
                .catch(() => {
                }));

        return () => {
            isMounted = false;
            unsubscribeConnection();
            pantriesFocused.current = false;
            pantriesLoadVersion.current += 1;
            pantriesLoadInFlight.current = null;
        };
    }, [account?.id, loadPantries]));

    useEffect(() => {
        const subscription = Notifications.addNotificationReceivedListener(() => {
            syncDeviceNotifications(account?.id)
                .then(({unreadCount}) => setUnreadNotificationCount(unreadCount))
                .catch(() => {
                });
        });
        return () => subscription.remove();
    }, [account?.id]);

    const handleActionPress = (key) => {
        setSelectedAction(key);
    };

    const handleUnreadCountChange = useCallback((count) => {
        setUnreadNotificationCount(count);
    }, []);

    const handleNavbarItemChange = (key, item) => {
        if (key === 'shopping-list') {
            navigation.navigate(AUTHENTICATED_ROUTES.GROCERY_PANTRY_PICKER);
        } else if (key === 'pantry') {
            navigation.navigate(AUTHENTICATED_ROUTES.PANTRIES);
        } else if (key === 'dashboard') {
            navigation.navigate(AUTHENTICATED_ROUTES.DASHBOARD_PANTRY_PICKER);
        } else if (key !== 'profile') {
            Alert.alert(t('common.comingSoon'), t('common.comingSoonMessage', {feature: item.label}), [{text: t('common.ok')}]);
        }
    };

    const handlePantrySettingsPress = (pantry) => {
        setPantryForEdit(pantry);
    };

    const handlePantryPress = (pantry) => {
        setSelectedPantry(pantry);
    };

    const handleOpenPantry = () => {
        const pantryId = selectedPantry?.id;
        setSelectedPantry(null);

        if (pantryId) {
            navigation.navigate(AUTHENTICATED_ROUTES.PANTRY, {pantryId});
        }
    };

    const handleOpenShoppingList = () => {
        const pantryId = selectedPantry?.id;
        setSelectedPantry(null);
        if (pantryId) {
            navigation.navigate(AUTHENTICATED_ROUTES.GROCERY_LIST, {pantryId});
        }
    };

    const handleCreatePantryPress = () => {
        setIsCreatePantryModalOpen(true);
    };

    const handleRefreshPantries = useCallback(() => {
        loadPantries({refresh: true});
    }, [loadPantries]);

    const handleCreatePantry = async ({color, name, location, locationName}) => {
        try {
            const pantry = await pantryService.createPantry({
                accountId: account?.id, color, location, locationName, name,
            });

            invalidatePantriesLoad();
            setPantries((currentPantries) => [...currentPantries, pantry]);
            setIsCreatePantryModalOpen(false);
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
            await syncDeviceNotifications(account?.id).catch(() => {
            });
            setPantryForEdit(null);
        } catch (error) {
            showUserErrorAlert(error, {
                title: t('home.savePantryError'), fallback: t('home.savePantryFallback'), dismissText: t('common.ok'), t
            });
        } finally {
            setIsSavingPantry(false);
        }
    };

    const handleDeletePantry = () => {
        const pantry = pantryForEdit;
        if (!pantry || isSavingPantry) return;
        Alert.alert(t('home.deletePantryTitle'), t('home.deletePantryMessage', {name: pantry.name}), [{
            text: t('common.cancel'), style: 'cancel'
        }, {
            text: t('home.delete'), style: 'destructive', onPress: async () => {
                setIsSavingPantry(true);
                try {
                    await pantryService.deletePantry({accountId: account?.id, pantryId: pantry.id});
                    invalidatePantriesLoad();
                    setPantries((current) => current.filter((item) => item.id !== pantry.id));
                    await syncDeviceNotifications(account?.id).catch(() => {
                    });
                    setSelectedPantry((current) => current?.id === pantry.id ? null : current);
                    setPantryForEdit(null);
                } catch (error) {
                    showUserErrorAlert(error, {
                        title: t('home.deletePantryError'),
                        fallback: t('home.deletePantryFallback'),
                        dismissText: t('common.ok'),
                        t
                    });
                } finally {
                    setIsSavingPantry(false);
                }
            }
        },]);
    };

    return (<Screen edges={['top', 'right', 'left']}>
        <Content $profileKeyboard={selectedAction === 'profile' && keyboardVisible}>
            {!(selectedAction === 'profile' && keyboardVisible) ? <>
            <GreetingRow><Avatar $color={account?.avatarColor}/><GreetingText><Greeting numberOfLines={1}
                                                                                        ellipsizeMode="tail">{account?.name ? t('home.greeting', {name: account.name}) : t('home.greetingFallback')}</Greeting><Subtitle>{t('home.subtitle')}</Subtitle></GreetingText></GreetingRow>
            <Section>
                <Question>{t('home.question')}</Question>
                <QuickActions>
                    {quickActions.map(({icon, key, label, text}) => (<QuickActionButton
                        key={key}
                        Icon={icon}
                        accessibilityLabel={label}
                        onPress={() => handleActionPress(key)}
                        selected={selectedAction === key}
                        showBadge={key === 'notifications' && unreadNotificationCount > 0}
                        text={text}
                    />))}
                </QuickActions>
            </Section>
            </> : null}
            {selectedAction === 'pantry' ? (<PantrySection>
                <PantryList refreshControl={<RefreshControl
                    refreshing={pantriesRefreshing}
                    onRefresh={handleRefreshPantries}
                />}>
                    <PantryListHeader onUseInvite={() => setIsJoinOpen(true)}>
                        <PantryTitle>{t('home.pantries')}</PantryTitle>
                    </PantryListHeader>
                    {pantriesLoading ? <ActivityIndicator accessibilityLabel={t('common.loading')}/> : null}
                    {!pantriesLoading && pantriesError ? (<ErrorPanel>
                        <ErrorSymbol>!</ErrorSymbol>
                        <LoadError accessibilityLiveRegion="polite"
                                   accessibilityRole="alert">{pantriesError}</LoadError>
                        <ErrorHint>{t('pantries.errorHint')}</ErrorHint>
                        <RetryButton accessibilityRole="button"
                                     onPress={() => loadPantries()}>
                            <RetryText>{t('common.retry')}</RetryText>
                        </RetryButton>
                    </ErrorPanel>) : null}
                    {!pantriesLoading && pantries.length === 0 && !pantriesError ? (
                        <EmptyText>{t('home.noPantries')}</EmptyText>) : null}
                    {!pantriesLoading && !pantriesError && pantries.length > 0 ? pantries.map((pantry) => (<PantryCard
                        key={pantry.id}
                        color={pantry.color}
                        name={pantry.name}
                        productCount={pantry.productCount}
                        shoppingListCount={pantry.shoppingListCount}
                        shoppingListCountUnavailable={pantry.shoppingListCountUnavailable}
                        onPress={() => handlePantryPress(pantry)}
                        onSettingsPress={() => handlePantrySettingsPress(pantry)}
                    />)) : null}
                </PantryList>
                <CreateAction>
                    <QuickActionButton
                        Icon={AddCircleIcon}
                        accessibilityLabel={t('home.createPantry')}
                        onPress={handleCreatePantryPress}
                        text={t('home.create')}
                    />
                </CreateAction>
            </PantrySection>) : null}
            {selectedAction === 'notifications' ? (<NotificationsScreen
                navigation={navigation}
                route={route}
                onUnreadCountChange={handleUnreadCountChange}
            />) : null}
            {selectedAction === 'profile' ? (<ProfileScreen/>) : null}
            {selectedAction === 'settings' ? <SettingsScreen embedded/> : null}
        </Content>
        <CreatePantryModal
            onCreate={handleCreatePantry}
            onRequestClose={() => setIsCreatePantryModalOpen(false)}
            visible={isCreatePantryModalOpen}
        />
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
        {!(selectedAction === 'profile' && keyboardVisible) ? <Navbar activeItem="profile" onItemChange={handleNavbarItemChange}/> : null}
    </Screen>);
}

export default HomeScreen;

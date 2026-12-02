import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {ActivityIndicator, Alert, Animated, AppState, Easing} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';

import {
    AddCircleIcon, AngleIcon, FilterIcon, HistoryIcon, SettingsIcon,
} from '../../assets/icons/export';
import CategoryTag from '../../components/CategoryTag';
import GroceryListItemCard from '../../components/GroceryListItemCard';
import {RemoveItemCircleIcon} from '../../assets/icons/export';
import GroceryListHistoryModal from '../../components/GroceryListHistoryModal';
import GroceryListModal from '../../components/GroceryListModal';
import AddProductMethodModal from '../../components/AddProductMethodModal';
import GroceryCheckoutReview from '../../components/GroceryCheckoutReview';
import NfceScannerModal from '../../components/NfceScannerModal';
import Navbar from '../../components/Navbar';
import {useAuth} from '../../contexts/AuthContext';
import {useAppPreferences} from '../../contexts/AppPreferencesContext';
import {getUserErrorMessage, showUserErrorAlert} from '../../utils/userErrors';
import {PRODUCT_CATEGORIES} from '../../domain/productValidation';
import {GROCERY_SUGGESTION_TYPES} from '../../domain/grocerySuggestionOptions';
import {buildGroceryListRows} from '../../domain/groceryListRows';
import {AUTHENTICATED_ROUTES} from '../../navigation/routes';
import * as groceryListService from '../../services/groceryListService';
import {getGroceryMarketSuggestions} from '../../services/groceryMarketSuggestionService';
import {haveRemoteListsChanged} from '../../services/remoteGroceryService';
import {getConnectionState} from '../../services/connectivityService';
import {finalizeGroceryCheckout} from '../../services/groceryCheckoutService';
import {syncDeviceNotifications} from '../../services/notificationService';
import {
    reconcileGroceryCheckout, RECONCILIATION_STATUS, arePresentationsCompatible
} from '../../domain/groceryCheckoutReconciliation';
import {assertFiscalNoteUnused, listProductOccurrences} from '../../services/productService';
import {getCollapsedGroceryListIds, saveCollapsedGroceryListIds} from '../../services/groceryListViewPreferenceService';
import {listPantries} from '../../services/pantryService';
import {
    CategoryScroll,
    Chevron,
    ColorCircle,
    Content,
    EmptyText,
    Header,
    HeaderActions,
    EstimateBox,
    EstimateCopy,
    EstimateDetail,
    EstimateAmount,
    EstimateMissingAction,
    EstimateMissingText,
    EstimatePrice,
    EstimatePriceLabel,
    EstimateTitle,
    EstimateSuggestionOptions,
    EstimateSuggestionOption,
    EstimateSuggestionOptionTitle,
    EstimateSuggestionOptionDetail,
    EstimateDisclaimer,
    EstimateDisclaimerText,
    IconButton,
    ListRow,
    ListActions,
    ListHeading,
    ListName,
    ListScroll,
    ListSection,
    PantryIndicator,
    RetryButton,
    RetryText,
    RoundButton,
    Screen,
    SelectionBar,
    SelectionButton,
    SelectionButtonText,
    SelectionHint,
    StatusText,
    Title,
    TitleBlock,
    TitleRow,
} from './styles';

function ListChevron({expanded}) {
    const rotation = useRef(new Animated.Value(expanded ? 1 : 0)).current;

    useEffect(() => {
        Animated.timing(rotation, {
            toValue: expanded ? 1 : 0, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: true,
        }).start();
    }, [expanded, rotation]);

    const style = {transform: [{rotate: rotation.interpolate({inputRange: [0, 1], outputRange: ['180deg', '0deg']})}]};
    return <Chevron style={style}><AngleIcon width={21} height={13} color="#303030"/></Chevron>;
}

function formatEstimatedPrice(value, language) {
    return new Intl.NumberFormat(language, {style: 'currency', currency: 'BRL'}).format(Number(value));
}

function formatMarketLocation(market, unknownMarket) {
    if (!market) return '';
    return market.local_name || unknownMarket;
}

function getSuggestionLabel(type, t) {
    const keyByType = {
        [GROCERY_SUGGESTION_TYPES.NEAREST]: 'shopping.suggestionNearest',
        [GROCERY_SUGGESTION_TYPES.BEST_VALUE]: 'shopping.suggestionBestValue',
        [GROCERY_SUGGESTION_TYPES.MOST_BOUGHT_BRANDS]: 'shopping.suggestionFavoriteBrands',
    };
    return t(keyByType[type]);
}

const localToday = () => {
    const now = new Date();
    return `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
};
const displayDate = (iso) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ''));
    return match ? `${match[3]}/${match[2]}/${match[1]}` : '';
};
const sameName = (a, b) => String(a ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim() === String(b ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const priceText = (value) => value == null ? '' : String(value).replace('.', ',');

function withPantryConflict(draft, existingProducts) {
    const current = existingProducts.find((product) => sameName(product.name, draft.name) && arePresentationsCompatible(product, draft) && arePresentationsCompatible(draft, product) && product.category !== draft.category);
    return current ? {
        ...draft,
        categoryConflict: {listCategory: draft.category, pantryCategory: current.category},
        categoryResolved: false
    } : draft;
}

export default function GroceryListScreen({navigation, route}) {
    const {account} = useAuth();
    const {t, language} = useAppPreferences();
    const pantryId = route.params?.pantryId;
    const [pantry, setPantry] = useState(null);
    const [lists, setLists] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [activeModal, setActiveModal] = useState(null);
    const [activeListId, setActiveListId] = useState(null);
    const [activeItem, setActiveItem] = useState(null);
    const [selectedCategories, setSelectedCategories] = useState([]);
    const [historyOpen, setHistoryOpen] = useState(false);
    const [removalListId, setRemovalListId] = useState(null);
    const [removalItemIds, setRemovalItemIds] = useState([]);
    const [sortOption, setSortOption] = useState(null);
    const [collapsedIds, setCollapsedIds] = useState([]);
    const collapsedIdsRef = useRef([]);
    const collapsedSaveQueueRef = useRef(Promise.resolve());
    const [busy, setBusy] = useState(false);
    const [suggestionPanelListId, setSuggestionPanelListId] = useState(null);
    const [suggestionOptionsByList, setSuggestionOptionsByList] = useState({});
    const [selectedSuggestionByList, setSelectedSuggestionByList] = useState({});
    const [loadingSuggestionListId, setLoadingSuggestionListId] = useState(null);
    const suggestionGenerationRef = useRef(0);
    const screenFocusedRef = useRef(false);
    const readVersionRef = useRef(0);
    const refreshRequestRef = useRef(null);
    const [checkoutMode, setCheckoutMode] = useState('manual');
    const [checkoutPurchase, setCheckoutPurchase] = useState(null);
    const [checkoutItems, setCheckoutItems] = useState([]);
    const [checkoutDate, setCheckoutDate] = useState(localToday);
    const [checkoutMarketQuery, setCheckoutMarketQuery] = useState('');
    const [checkoutMarket, setCheckoutMarket] = useState(null);
    const [checkoutError, setCheckoutError] = useState('');
    const [pantryOccurrences, setPantryOccurrences] = useState([]);

    const refresh = useCallback(async () => {
        const readVersion = ++readVersionRef.current;
        suggestionGenerationRef.current += 1;
        const [pantries, storedLists] = await Promise.all([listPantries(account?.id, {includeProductCounts: false}), groceryListService.listGroceryLists(account?.id, pantryId),]);
        const found = pantries.find((entry) => entry.id === pantryId);
        if (!screenFocusedRef.current || readVersion !== readVersionRef.current) return;
        if (!found) throw new Error('Esta despensa não está disponível para sua conta.');
        setPantry(found);
        setLists(storedLists);
        setSuggestionPanelListId(null);
        setSuggestionOptionsByList({});
        setSelectedSuggestionByList({});
        setLoadingSuggestionListId(null);
    }, [account?.id, pantryId]);

    useFocusEffect(useCallback(() => {
        let active = true;
        screenFocusedRef.current = true;
        const readVersion = ++readVersionRef.current;
        refreshRequestRef.current = null;
        setRefreshing(false);
        suggestionGenerationRef.current += 1;
        setLoading(true);
        setPantry(null);
        setSuggestionPanelListId(null);
        setSuggestionOptionsByList({});
        setSelectedSuggestionByList({});
        setLoadingSuggestionListId(null);
        (async () => {
            return Promise.all([listPantries(account?.id, {includeProductCounts: false}), groceryListService.listGroceryLists(account?.id, pantryId), getCollapsedGroceryListIds(account?.id, pantryId),]);
        })()
            .then(([pantries, storedLists, storedCollapsedIds]) => {
                if (!active || readVersion !== readVersionRef.current) return;
                const found = pantries.find((entry) => entry.id === pantryId);
                const activeListIds = new Set(storedLists.filter((list) => list.status === 'active').map((list) => list.id));
                const validCollapsedIds = storedCollapsedIds.filter((id) => activeListIds.has(id));
                collapsedIdsRef.current = validCollapsedIds;
                setCollapsedIds(validCollapsedIds);
                setPantry(found ?? null);
                setLists(storedLists);
                setError(found ? null : t('shopping.pantryUnavailable'));
            })
            .catch((loadError) => {
                console.error('[GroceryListScreen] Falha ao carregar listas:', loadError);
                if (active && readVersion === readVersionRef.current) {
                    setPantry(null);
                    setError(t('shopping.loadListsError'));
                }
            })
            .finally(() => {
                if (active && readVersion === readVersionRef.current) setLoading(false);
            });
        return () => {
            active = false;
            screenFocusedRef.current = false;
            readVersionRef.current += 1;
            refreshRequestRef.current = null;
            suggestionGenerationRef.current += 1;
        };
    }, [account?.id, pantryId, t]));

    const handleRefresh = useCallback(() => {
        if (!screenFocusedRef.current || !pantry || loading || busy) return;
        if (refreshRequestRef.current) return refreshRequestRef.current.promise;
        const request = {};
        refreshRequestRef.current = request;
        const readVersion = ++readVersionRef.current;
        suggestionGenerationRef.current += 1;
        setRefreshing(true);
        request.promise = groceryListService.listGroceryLists(account?.id, pantryId, {refreshInventory: false}).then((storedLists) => {
            if (!screenFocusedRef.current || refreshRequestRef.current !== request || readVersion !== readVersionRef.current) return;
            setLists(storedLists);
            setSuggestionPanelListId(null);
            setSuggestionOptionsByList({});
            setSelectedSuggestionByList({});
            setLoadingSuggestionListId(null);
            setError(null);
        }).catch((cause) => {
            if (screenFocusedRef.current && refreshRequestRef.current === request && readVersion === readVersionRef.current) {
                showUserErrorAlert(cause, {title: t('shopping.actionError'), fallback: t('shopping.loadListsError'), dismissText: t('common.ok'), t});
            }
        }).finally(() => {
            if (refreshRequestRef.current !== request) return;
            refreshRequestRef.current = null;
            if (screenFocusedRef.current) setRefreshing(false);
        });
        return request.promise;
    }, [account?.id, busy, loading, pantry, pantryId, t]);

    useFocusEffect(useCallback(() => {
        if (!account?.id || !pantry || loading || busy || activeModal || historyOpen || removalListId || refreshing || suggestionPanelListId) return undefined;
        let active = true;
        let timer;
        const schedule = (delay = 6000) => {
            clearTimeout(timer);
            if (active && AppState.currentState === 'active') timer = setTimeout(check, delay);
        };
        const check = async () => {
            if (!active || AppState.currentState !== 'active' || getConnectionState().blocked || refreshRequestRef.current) { schedule(); return; }
            const version = readVersionRef.current;
            const request = {};
            refreshRequestRef.current = request;
            try {
                const changed = await haveRemoteListsChanged(account.id, pantryId);
                if (!active || AppState.currentState !== 'active' || version !== readVersionRef.current || !changed) return;
                const readVersion = ++readVersionRef.current;
                const updated = await groceryListService.listGroceryLists(account.id, pantryId, {refreshInventory: false});
                if (!active || AppState.currentState !== 'active' || readVersion !== readVersionRef.current) return;
                suggestionGenerationRef.current += 1;
                setLists(updated);
                setSuggestionOptionsByList({});
                setSelectedSuggestionByList({});
                setLoadingSuggestionListId(null);
            } catch {
                // Keep the last confirmed lists; the next check or manual refresh can retry.
            } finally {
                if (refreshRequestRef.current === request) refreshRequestRef.current = null;
                schedule();
            }
        };
        const subscription = AppState.addEventListener('change', state => {
            if (state === 'active') schedule(0); else clearTimeout(timer);
        });
        schedule();
        return () => { active = false; clearTimeout(timer); subscription.remove(); };
    }, [account?.id, pantryId, pantry, loading, busy, activeModal, historyOpen, removalListId, refreshing, suggestionPanelListId]));

    const activeList = lists.find((list) => list.id === activeListId) ?? null;
    const visibleLists = useMemo(() => lists.filter((list) => {
        if (list.status !== 'active') return false;
        if (selectedCategories.length === 0) return true;
        return list.items.some((item) => selectedCategories.includes(item.category));
    }), [lists, selectedCategories]);

    const perform = async (operation) => {
        if (busy) return;
        readVersionRef.current += 1;
        setBusy(true);
        try {
            await operation();
            await refresh();
            setActiveModal(null);
            setError(null);
            return true;
        } catch (operationError) {
            showUserErrorAlert(operationError, {
                title: t('shopping.actionError'),
                fallback: t('shopping.actionErrorFallback'),
                dismissText: t('common.ok'),
                t
            });
            return false;
        } finally {
            setBusy(false);
        }
    };

    const openModal = (mode, listId = null, item = null) => {
        setActiveListId(listId);
        setActiveItem(item);
        setActiveModal(mode);
    };

    const categoryFilters = [...PRODUCT_CATEGORIES].sort((first, second) => {
        if (first === second) return 0;
        if (first === 'outros') return 1;
        if (second === 'outros') return -1;
        return t(`product.category.${first}`).localeCompare(t(`product.category.${second}`), language, {sensitivity: 'base'});
    });

    const toggleCategory = (category) => setSelectedCategories((current) => current.includes(category) ? current.filter((entry) => entry !== category) : [...current, category]);

    const toggleCollapsed = (listId) => {
        const next = collapsedIdsRef.current.includes(listId) ? collapsedIdsRef.current.filter((id) => id !== listId) : [...collapsedIdsRef.current, listId];
        collapsedIdsRef.current = next;
        setCollapsedIds(next);
        collapsedSaveQueueRef.current = collapsedSaveQueueRef.current
            .catch(() => {
            })
            .then(() => saveCollapsedGroceryListIds(account?.id, pantryId, next))
            .catch((saveError) => {
                console.error('[GroceryListScreen] Falha ao salvar estado das listas:', saveError);
            });
    };

    const toggleSuggestionPanel = async (list) => {
        if (suggestionPanelListId === list.id) {
            setSuggestionPanelListId(null);
            return;
        }
        setSuggestionPanelListId(list.id);
        if (suggestionOptionsByList[list.id]) return;
        setLoadingSuggestionListId(list.id);
        const generation = suggestionGenerationRef.current;
        try {
            const options = await getGroceryMarketSuggestions({
                pantryId, pantryCep: pantry?.location, list,
                onInitialOptions: (initialOptions) => {
                    if (generation !== suggestionGenerationRef.current) return;
                    setSuggestionOptionsByList((current) => ({...current, [list.id]: initialOptions}));
                    setLoadingSuggestionListId((current) => current === list.id ? null : current);
                },
            });
            if (generation !== suggestionGenerationRef.current) return;
            setSuggestionOptionsByList((current) => ({...current, [list.id]: options}));
        } catch (suggestionError) {
            if (generation !== suggestionGenerationRef.current) return;
            console.error('[GroceryListScreen] Falha ao calcular sugestões:', suggestionError);
            showUserErrorAlert(suggestionError, {
                title: t('shopping.suggestionsUnavailable'),
                fallback: t('shopping.suggestionsErrorFallback'),
                dismissText: t('common.ok'),
                t
            });
            setSuggestionPanelListId(null);
        } finally {
            if (generation === suggestionGenerationRef.current) setLoadingSuggestionListId((current) => current === list.id ? null : current);
        }
    };

    const selectSuggestion = (listId, type) => {
        setSelectedSuggestionByList((current) => ({...current, [listId]: type}));
        setSuggestionPanelListId(null);
    };

    const sortItems = (items) => {
        if (!sortOption) return items;
        return [...items].sort((first, second) => {
            if (sortOption === 'nameAsc') return first.name.localeCompare(second.name, language);
            if (sortOption === 'nameDesc') return second.name.localeCompare(first.name, language);
            if (sortOption === 'quantityAsc') return first.quantity - second.quantity;
            if (sortOption === 'quantityDesc') return second.quantity - first.quantity;
            return 0;
        });
    };

    const startRemoval = (listId) => {
        setRemovalListId(listId);
        setRemovalItemIds([]);
        const next = collapsedIdsRef.current.filter((id) => id !== listId);
        collapsedIdsRef.current = next;
        setCollapsedIds(next);
    };

    const cancelRemoval = () => {
        setRemovalListId(null);
        setRemovalItemIds([]);
    };

    const toggleRemovalItem = (itemId) => setRemovalItemIds((current) => current.includes(itemId) ? current.filter((id) => id !== itemId) : [...current, itemId]);

    const confirmRemoval = (list) => {
        if (!removalItemIds.length) {
            Alert.alert(t('shopping.noProductSelected'), t('shopping.selectProductsToRemove'), [{text: t('common.ok')}]);
            return;
        }
        const selectedIds = [...removalItemIds];
        Alert.alert(t('shopping.removeProductsQuestion'), t('shopping.removeProductsMessage', {
            count: selectedIds.length, name: list.name
        }), [{text: t('common.cancel'), style: 'cancel'}, {
            text: t('shopping.remove'), style: 'destructive', onPress: async () => {
                const succeeded = await perform(() => groceryListService.removeGroceryItems({
                    accountId: account?.id, pantryId, listId: list.id, itemIds: selectedIds
                }));
                if (succeeded) cancelRemoval();
            }
        },]);
    };

    const handleStartCheckout = () => {
        if (!activeList) return;
        if (!activeList.items.length) {
            Alert.alert(t('shopping.emptyListTitle'), t('shopping.emptyListMessage'), [{text: t('common.ok')}]);
            return;
        }
        setCheckoutError('');
        setActiveModal('checkout-choice');
    };

    const startManualCheckout = async () => {
        if (!activeList) return;
        try {
            const existing = await listProductOccurrences(account?.id, pantryId);
            setPantryOccurrences(existing);
            setCheckoutItems(activeList.items.map((item) => withPantryConflict({
                id: `planned-${item.id}`,
                sourceDescription: '',
                name: item.name,
                brand: '',
                quantity: String(item.quantity ?? 1),
                contentValue: item.weight == null ? '' : String(item.weight),
                unit: item.unit ?? '',
                category: item.category ?? 'outros',
                priceInput: '',
                priceMode: 'unit',
                included: Boolean(item.checked),
                listItemId: item.id,
                needsReview: false,
                reviewed: true,
            }, existing)));
            setCheckoutDate(localToday());
            setCheckoutMarket(activeList.market ?? null);
            setCheckoutMarketQuery(activeList.market?.localName ?? '');
            setCheckoutPurchase(null);
            setCheckoutMode('manual');
            setCheckoutError('');
            setActiveModal('checkout-review');
        } catch (cause) {
            showUserErrorAlert(cause, {
                title: t('shopping.preparePurchaseError'),
                fallback: t('shopping.preparePurchaseFallback'),
                dismissText: t('common.ok'),
                t
            });
        }
    };

    const startFiscalCheckout = async (purchase, isCurrent) => {
        if (!activeList) return;
        try {
            await assertFiscalNoteUnused({accountId: account?.id, pantryId, qrCodeId: purchase.qrCodeId});
            if (!isCurrent()) return;
            const existing = await listProductOccurrences(account?.id, pantryId);
            if (!isCurrent()) return;
            setPantryOccurrences(existing);
            const reconciliation = reconcileGroceryCheckout({
                plannedItems: activeList.items,
                fiscalLines: purchase.items,
                brandCatalog: existing.map((product) => product.brand).filter(Boolean),
            });
            const fiscalItems = reconciliation.occurrences.map(({receiptLineIndex, fiscalLine, proposal, match}) => {
                const matched = activeList.items.find((item) => item.id === match.plannedItemId);
                const quantity = Number(fiscalLine.quantity);
                const fractional = !Number.isInteger(quantity);
                const salesUnit = ({
                    g: 'g', kg: 'kg', ml: 'ml', l: 'L'
                })[String(fiscalLine.unitLabel ?? '').toLowerCase()];
                const draft = {
                    id: `fiscal-${receiptLineIndex}`,
                    sourceDescription: fiscalLine.sourceDescription,
                    name: matched?.name ?? proposal.name,
                    detectedName: proposal.name,
                    brand: proposal.brand ?? '',
                    quantity: String(fractional ? 1 : quantity),
                    contentValue: proposal.weight ?? (fractional && salesUnit ? quantity : ''),
                    unit: proposal.unit ?? (fractional ? salesUnit ?? '' : ''),
                    category: matched?.category ?? fiscalLine.category ?? 'outros',
                    priceInput: priceText(fiscalLine.totalPrice),
                    priceMode: 'total',
                    included: match.status === RECONCILIATION_STATUS.AUTO_MATCHED,
                    listItemId: match.status === RECONCILIATION_STATUS.AUTO_MATCHED ? match.plannedItemId : null,
                    matchStatus: match.status === RECONCILIATION_STATUS.AUTO_MATCHED ? 'automatic' : 'unmatched',
                    requiresReview: proposal.requiresReview,
                    needsReview: match.status !== RECONCILIATION_STATUS.AUTO_MATCHED || fractional,
                    reviewed: false,
                };
                return withPantryConflict(draft, existing);
            });
            const matchedIds = new Set(fiscalItems.map((item) => item.listItemId).filter(Boolean));
            const missingItems = activeList.items.filter((item) => !matchedIds.has(item.id)).map((item) => withPantryConflict({
                id: `missing-${item.id}`,
                sourceDescription: '',
                name: item.name,
                brand: '',
                quantity: String(item.quantity ?? 1),
                contentValue: item.weight == null ? '' : String(item.weight),
                unit: item.unit ?? '',
                category: item.category ?? 'outros',
                priceInput: '',
                priceMode: 'total',
                included: false,
                listItemId: item.id,
                matchStatus: 'planned',
                needsReview: true,
                reviewed: false,
            }, existing));
            setCheckoutItems([...fiscalItems, ...missingItems]);
            setCheckoutDate(displayDate(purchase.purchasedAt));
            setCheckoutMarket(activeList.market ?? null);
            setCheckoutMarketQuery(activeList.market?.localName ?? '');
            setCheckoutPurchase(purchase);
            setCheckoutMode('nfce');
            setCheckoutError('');
            setActiveModal('checkout-review');
        } catch (cause) {
            if (!isCurrent()) return;
            if (cause?.message === 'DUPLICATE_FISCAL_NOTE') throw cause;
            showUserErrorAlert(cause, {
                title: t('shopping.prepareReceiptError'),
                fallback: t('shopping.prepareReceiptFallback'),
                dismissText: t('common.ok'),
                t
            });
            setActiveModal('checkout-choice');
        }
    };

    const changeCheckoutItem = (id, patch) => {
        if (Object.hasOwn(patch, 'listItemId') && patch.listItemId && checkoutItems.some((item) => item.id !== id && item.sourceDescription && item.listItemId === patch.listItemId)) {
            setCheckoutError(t('shopping.itemAlreadyLinked'));
            return;
        }
        setCheckoutItems((current) => {
            const currentItem = current.find((item) => item.id === id);
            const releasedListItemId = patch.listItemId === null ? currentItem?.listItemId : null;
            const releasedMissingId = releasedListItemId ? `missing-${releasedListItemId}` : null;
            let next = current.map((item) => {
                if (item.id !== id) {
                    if (releasedMissingId && item.id === releasedMissingId) {
                        return {...item, included: false, needsReview: true, reviewed: false};
                    }
                    return patch.listItemId && item.id === `missing-${patch.listItemId}` ? {
                        ...item, included: false, reviewed: true
                    } : item;
                }
                const linked = activeList?.items.find((entry) => entry.id === patch.listItemId);
                const changed = {
                    ...item, ...patch, ...(Object.hasOwn(patch, 'listItemId') ? {matchStatus: linked ? 'manual' : 'unmatched'} : {}), ...(linked ? {
                        name: linked.name, category: linked.category
                    } : Object.hasOwn(patch, 'listItemId') && item.sourceDescription ? {name: item.detectedName ?? item.name} : {}),
                };
                const updated = Object.hasOwn(patch, 'listItemId') ? withPantryConflict({
                    ...changed, categoryConflict: null, categoryResolved: true,
                }, pantryOccurrences) : changed;
                return {
                    ...updated,
                    reviewed: Object.hasOwn(patch, 'reviewed') ? patch.reviewed : item.requiresReview ? false : item.reviewed,
                    categoryResolved: Object.hasOwn(patch, 'categoryResolved') ? patch.categoryResolved : Object.hasOwn(patch, 'category') || (updated.categoryConflict ? Boolean(item.categoryResolved) : true),
                };
            });

            if (releasedMissingId && currentItem?.sourceDescription && releasedListItemId && !next.some((item) => item.id === releasedMissingId)) {
                const planned = activeList?.items.find((item) => item.id === releasedListItemId);
                if (planned) next = [...next, withPantryConflict({
                    id: releasedMissingId,
                    sourceDescription: '',
                    name: planned.name,
                    brand: '',
                    quantity: String(planned.quantity ?? 1),
                    contentValue: planned.weight == null ? '' : String(planned.weight),
                    unit: planned.unit ?? '',
                    category: planned.category ?? 'outros',
                    priceInput: '',
                    priceMode: 'total',
                    included: false,
                    listItemId: planned.id,
                    matchStatus: 'planned',
                    needsReview: true,
                    reviewed: false,
                }, pantryOccurrences)];
            }
            return next;
        });
        setCheckoutError('');
    };

    const confirmCheckout = async () => {
        if (busy || !activeList) return;
        setBusy(true);
        setCheckoutError('');
        try {
            await finalizeGroceryCheckout({
                accountId: account?.id,
                pantryId,
                listId: activeList.id,
                mode: checkoutMode,
                dateValue: checkoutDate,
                purchase: checkoutPurchase,
                market: checkoutMarket,
                marketQuery: checkoutMarketQuery,
                items: checkoutItems,
            });
            await syncDeviceNotifications(account?.id).catch(() => {
            });
            await refresh();
            setActiveModal(null);
            setActiveListId(null);
            setCheckoutItems([]);
        } catch (cause) {
            setCheckoutError(cause?.message === 'DUPLICATE_FISCAL_NOTE' ? t('shopping.receiptAlreadyAdded') : cause?.message === 'EMPTY_GROCERY_LIST' ? t('shopping.emptyListMessage') : getUserErrorMessage(cause, t('shopping.actionErrorFallback'), t));
        } finally {
            setBusy(false);
        }
    };

    const requestCheckoutConfirmation = () => {
        if (checkoutMode !== 'manual' || checkoutItems.some((item) => item.included)) {
            confirmCheckout();
            return;
        }
        Alert.alert(t('shopping.emptyManualTitle'), t('shopping.emptyManualMessage'), [{
            text: t('shopping.cancel'), style: 'cancel'
        }, {text: t('common.confirm'), onPress: confirmCheckout},]);
    };

    const handleNavbar = (key, item) => {
        if (key === 'profile') navigation.navigate(AUTHENTICATED_ROUTES.HOME); else if (key === 'pantry') navigation.navigate(AUTHENTICATED_ROUTES.PANTRIES); else if (key === 'shopping-list') navigation.navigate(AUTHENTICATED_ROUTES.GROCERY_PANTRY_PICKER); else if (key === 'dashboard') navigation.navigate(AUTHENTICATED_ROUTES.DASHBOARD_PANTRY_PICKER); else if (key !== 'shopping-list') Alert.alert(t('shopping.upcoming'), t('shopping.availableSoon', {label: item.label}), [{text: t('common.ok')}]);
    };

    const listRows = loading || error ? [] : buildGroceryListRows(visibleLists, collapsedIds, selectedCategories, sortItems);

    return (<Screen edges={['top', 'right', 'left']}>
        <Content>
            <Header>
                <TitleRow>
                    <ColorCircle $color={pantry?.color}/>
                    <TitleBlock>
                        <Title>{t('shopping.title')}</Title>
                        <PantryIndicator numberOfLines={1}
                                         ellipsizeMode="tail">{t('shopping.pantryLabel', {name: pantry?.name ?? '...'})}</PantryIndicator>
                    </TitleBlock>
                </TitleRow>
                <CategoryScroll>
                    {categoryFilters.map((category) => (<CategoryTag
                        key={category}
                        category={category}
                        variant="product"
                        selected={selectedCategories.includes(category)}
                        onPress={() => toggleCategory(category)}
                    />))}
                </CategoryScroll>
                <HeaderActions>
                    <RoundButton $disabled={!pantry || loading || busy} disabled={!pantry || loading || busy}
                                 accessibilityRole="button" accessibilityLabel={t('shopping.createListA11y')}
                                 onPress={() => openModal('create')}>
                        <AddCircleIcon size={20} color="#000000"/>
                    </RoundButton>
                    <RoundButton $disabled={!pantry || loading || busy} disabled={!pantry || loading || busy}
                                 accessibilityRole="button" accessibilityLabel={t('shopping.filterLists')}
                                 onPress={() => openModal('filter')}>
                        <FilterIcon size={20} color="#000000"/>
                    </RoundButton>
                    <RoundButton $disabled={!pantry || loading || busy} disabled={!pantry || loading || busy}
                                 accessibilityRole="button" accessibilityLabel={t('shopping.openHistory')}
                                 onPress={() => setHistoryOpen(true)}>
                        <HistoryIcon size={20} color="#000000"/>
                    </RoundButton>
                </HeaderActions>
            </Header>
            <ListScroll
                data={listRows}
                refreshing={refreshing}
                onRefresh={handleRefresh}
                keyExtractor={(row) => row.key}
                extraData={{busy, removalListId, removalItemIds, suggestionOptionsByList, selectedSuggestionByList, suggestionPanelListId, loadingSuggestionListId, language}}
                ListEmptyComponent={loading ? <ActivityIndicator accessibilityLabel={t('shopping.loadingLists')}/> : error ? (<>
                    <StatusText accessibilityRole="alert">{error}</StatusText>
                    <RetryButton accessibilityRole="button" onPress={() => {
                        setLoading(true);
                        refresh().then(() => setError(null)).catch((loadError) => {
                            console.error('[GroceryListScreen] Falha ao recarregar listas:', loadError);
                            setPantry(null);
                            setError(t('shopping.loadListsError'));
                        }).finally(() => setLoading(false));
                    }}>
                        <RetryText>{t('shopping.retry')}</RetryText>
                    </RetryButton>
                </>) : visibleLists.length === 0 ? (
                    <EmptyText>{lists.some((list) => list.status === 'active') ? t('shopping.noFilteredLists') : t('shopping.noActiveLists')}</EmptyText>) : null}
                renderItem={({item: row}) => {
                    const {list, item} = row;
                    if (row.type === 'empty') return <ListRow $last={row.last}><EmptyText>{t('shopping.noItemsInList')}</EmptyText></ListRow>;
                    if (row.type === 'item') return (<ListRow $last={row.last}><GroceryListItemCard
                        name={item.name}
                        category={item.category}
                        weight={item.weight ? `${item.weight}${item.unit ?? ''}` : ''}
                        quantity={`${item.quantity}x`}
                        checked={removalListId === list.id ? removalItemIds.includes(item.id) : item.checked}
                        disabled={list.status !== 'active' || busy}
                        onEdit={removalListId === list.id ? undefined : () => openModal('editItem', list.id, item)}
                        onToggle={removalListId === list.id ? () => toggleRemovalItem(item.id) : () => perform(() => groceryListService.setGroceryItemChecked({
                            accountId: account?.id, pantryId, listId: list.id, itemId: item.id, checked: !item.checked
                        }))}
                    /></ListRow>);
                    const expanded = !collapsedIds.includes(list.id);
                    const showsMarketSuggestions = !list.marketId && !list.location;
                    const suggestionOptions = suggestionOptionsByList[list.id] ?? [];
                    const selectedSuggestionType = selectedSuggestionByList[list.id];
                    const selectedSuggestion = suggestionOptions.find((option) => option.type === selectedSuggestionType);
                    const selectedCandidate = selectedSuggestion?.candidate;
                    const selectedEstimate = selectedCandidate?.estimate;
                    const selectedSuggestionLabel = getSuggestionLabel(selectedSuggestionType, t);
                    const selectedMarketLabel = formatMarketLocation(selectedCandidate?.market, t('shopping.unknownMarket'));
                    return (<ListSection $collapsed={!expanded}>
                        <ListHeading>
                            <ListName numberOfLines={1} ellipsizeMode="tail">{list.name}</ListName>
                            <ListActions>
                                {list.status === 'active' ? (<>
                                    <IconButton accessibilityRole="button"
                                                accessibilityLabel={t('shopping.selectForRemoval', {name: list.name})}
                                                onPress={() => startRemoval(list.id)}>
                                        <RemoveItemCircleIcon size={24} color="#494949"/>
                                    </IconButton>
                                    <IconButton accessibilityRole="button"
                                                accessibilityLabel={t('shopping.addItemTo', {name: list.name})}
                                                onPress={() => openModal('item', list.id)}>
                                        <RemoveItemCircleIcon add size={24} color="#494949"/>
                                    </IconButton>
                                </>) : null}
                                <IconButton accessibilityRole="button"
                                            accessibilityLabel={expanded ? t('shopping.collapse', {name: list.name}) : t('shopping.expand', {name: list.name})}
                                            onPress={() => toggleCollapsed(list.id)}>
                                    <ListChevron expanded={expanded}/>
                                </IconButton>
                                <IconButton accessibilityRole="button"
                                            accessibilityLabel={t('shopping.configure', {name: list.name})}
                                            onPress={() => openModal('settings', list.id)}>
                                    <SettingsIcon size={24} color="#494949"/>
                                </IconButton>
                            </ListActions>
                        </ListHeading>
                        {expanded && list.items.length > 0 && showsMarketSuggestions ? (<>
                            <EstimateBox
                                accessibilityRole="button"
                                accessibilityLabel={selectedCandidate?.market ? t('shopping.selectedSuggestionA11y', {
                                    suggestion: selectedSuggestionLabel,
                                    market: selectedMarketLabel,
                                    estimate: selectedEstimate?.estimatedPrice == null ? t('shopping.noEstimate') : t('shopping.estimatedPrice', {price: formatEstimatedPrice(selectedEstimate.estimatedPrice, language)})
                                }) : t('shopping.marketSuggestionsA11y')}
                                disabled={loadingSuggestionListId === list.id}
                                onPress={() => toggleSuggestionPanel(list)}
                            >
                                <EstimateCopy>
                                    <EstimateTitle>{selectedCandidate?.market ? selectedSuggestionLabel : t('shopping.marketSuggestions')}</EstimateTitle>
                                    {selectedCandidate?.market ? (<>
                                        <EstimateDetail>{selectedSuggestionType === GROCERY_SUGGESTION_TYPES.NEAREST ? t('shopping.nearestSuggestionDetail', {
                                            market: selectedMarketLabel,
                                            distance: new Intl.NumberFormat(language, {maximumFractionDigits: 1}).format(selectedCandidate.distanceKm)
                                        }) : selectedSuggestionType === GROCERY_SUGGESTION_TYPES.MOST_BOUGHT_BRANDS ? t('shopping.favoriteBrandsDetail', {
                                            market: selectedMarketLabel,
                                            available: selectedCandidate.brandCoverage.available,
                                            total: selectedCandidate.brandCoverage.total
                                        }) : `${selectedMarketLabel} · ${t('shopping.purchaseHistoryFor', {
                                            matched: selectedEstimate.matchedItems, total: selectedEstimate.totalItems
                                        })}`}</EstimateDetail>
                                        {selectedEstimate.missingItems?.length ? (
                                            <EstimateMissingAction accessibilityRole="button"
                                                                   onPress={(event) => {
                                                                       event.stopPropagation();
                                                                       Alert.alert(t('shopping.productsWithoutHistoryAlert'), selectedEstimate.missingItems.join('\n'), [{text: t('common.ok')}]);
                                                                   }}>
                                                <EstimateMissingText>{t('shopping.viewProductsWithoutHistory')}</EstimateMissingText>
                                            </EstimateMissingAction>) : null}
                                    </>) : <EstimateDetail>{t('shopping.compareSuggestions')}</EstimateDetail>}
                                </EstimateCopy>
                                {selectedEstimate?.estimatedPrice != null ? (<EstimateAmount>
                                    <EstimatePriceLabel>{t('shopping.estimatedPriceLabel')}</EstimatePriceLabel>
                                    <EstimatePrice>{formatEstimatedPrice(selectedEstimate.estimatedPrice, language)}</EstimatePrice>
                                </EstimateAmount>) : null}
                            </EstimateBox>
                            {suggestionPanelListId === list.id ? (<EstimateSuggestionOptions>
                                <EstimateDisclaimer>
                                    <EstimateDisclaimerText>{t('shopping.estimateDisclaimer')}</EstimateDisclaimerText>
                                </EstimateDisclaimer>
                                {loadingSuggestionListId === list.id ?
                                    <EstimateDetail>{t('shopping.loadingHistory')}</EstimateDetail> : null}
                                {suggestionOptions.map((option) => {
                                    const candidate = option.candidate;
                                    const detail = option.disabled ? (option.messageKey ? t(option.messageKey, option.messageValues) : t('shopping.suggestionsErrorFallback')) : option.type === GROCERY_SUGGESTION_TYPES.NEAREST ? t('shopping.nearestSuggestionDetail', {
                                        market: formatMarketLocation(candidate.market, t('shopping.unknownMarket')),
                                        distance: new Intl.NumberFormat(language, {maximumFractionDigits: 1}).format(candidate.distanceKm)
                                    }) : option.type === GROCERY_SUGGESTION_TYPES.MOST_BOUGHT_BRANDS ? t('shopping.favoriteBrandsDetail', {
                                        market: formatMarketLocation(candidate.market, t('shopping.unknownMarket')),
                                        available: candidate.brandCoverage.available,
                                        total: candidate.brandCoverage.total
                                    }) : `${formatMarketLocation(candidate.market, t('shopping.unknownMarket'))} · ${candidate.estimate.estimatedPrice == null ? t('shopping.noEstimate') : t('shopping.estimatedPrice', {price: formatEstimatedPrice(candidate.estimate.estimatedPrice, language)})}`;
                                    return (<EstimateSuggestionOption
                                        key={option.type}
                                        accessibilityRole="button"
                                        accessibilityState={{
                                            disabled: option.disabled, selected: selectedSuggestionType === option.type
                                        }}
                                        disabled={option.disabled || loadingSuggestionListId === list.id}
                                        onPress={() => selectSuggestion(list.id, option.type)}
                                        $selected={selectedSuggestionType === option.type}
                                    >
                                        <EstimateSuggestionOptionTitle>{getSuggestionLabel(option.type, t)}</EstimateSuggestionOptionTitle>
                                        <EstimateSuggestionOptionDetail>{detail}</EstimateSuggestionOptionDetail>
                                    </EstimateSuggestionOption>);
                                })}
                            </EstimateSuggestionOptions>) : null}
                        </>) : expanded && list.items.length > 0 ? (<EstimateBox
                            accessibilityLabel={list.estimatedPrice == null ? t('shopping.availableHistoryFor', {
                                matched: list.matchedItems, total: list.totalItems
                            }) : `${t(list.matchedItems < list.totalItems ? 'shopping.estimatePartial' : 'shopping.estimateTotal')}: ${formatEstimatedPrice(list.estimatedPrice, language)}; ${t('shopping.purchaseHistoryFor', {
                                matched: list.matchedItems, total: list.totalItems
                            })}`}>
                            {list.estimatedPrice == null ? (<>
                                <EstimateCopy>
                                    <EstimateTitle>{list.location ? t('shopping.noEstimateAtMarket') : t('shopping.estimatePartial')}</EstimateTitle>
                                    <EstimateDetail>{list.location ? `${list.market?.localName || t('shopping.selectedMarket')} · ${t('shopping.purchaseHistoryFor', {
                                        matched: list.matchedItems, total: list.totalItems
                                    })}.` : t('shopping.availableHistoryFor', {
                                        matched: list.matchedItems, total: list.totalItems
                                    })}</EstimateDetail>
                                    {list.missingItems?.length ? (<EstimateMissingAction accessibilityRole="button"
                                                                                         onPress={() => Alert.alert(t('shopping.productsWithoutHistoryTitle'), list.missingItems.join('\n'), [{text: t('common.ok')}],)}>
                                        <EstimateMissingText>{t('shopping.viewProductsWithoutHistory')}</EstimateMissingText>
                                    </EstimateMissingAction>) : null}
                                </EstimateCopy>
                            </>) : (<>
                                <EstimateCopy>
                                    <EstimateTitle>{list.location ? t('shopping.estimatedAtMarket') : t(list.matchedItems < list.totalItems ? 'shopping.estimatePartial' : 'shopping.estimateTotal')}</EstimateTitle>
                                    <EstimateDetail>{list.matchedItems < list.totalItems ? t('shopping.estimateSumDetail', {
                                        market: list.location ? `${list.market?.localName || t('shopping.selectedMarket')} · ` : '',
                                        matched: list.matchedItems,
                                        total: list.totalItems
                                    }) : list.location ? `${list.market?.localName || t('shopping.selectedMarket')} · ${t('shopping.estimateBasedOnHistory')}` : t('shopping.estimateBasedOnHistory')}</EstimateDetail>
                                    {list.missingItems?.length ? (<EstimateMissingAction accessibilityRole="button"
                                                                                         onPress={() => Alert.alert(t('shopping.productsWithoutHistoryTitle'), list.missingItems.join('\n'), [{text: t('common.ok')}],)}>
                                        <EstimateMissingText>{t('shopping.viewProductsWithoutHistory')}</EstimateMissingText>
                                    </EstimateMissingAction>) : null}
                                </EstimateCopy>
                                <EstimateAmount>
                                    <EstimatePriceLabel>{t('shopping.estimatedPriceLabel')}</EstimatePriceLabel>
                                    <EstimatePrice>{formatEstimatedPrice(list.estimatedPrice, language)}</EstimatePrice>
                                </EstimateAmount>
                            </>)}
                        </EstimateBox>) : expanded && list.location ? (
                            <EstimateBox accessibilityLabel={t('shopping.selectedMarketA11y', {
                                market: list.market?.localName || t('shopping.unknownMarket'),
                                hint: t('shopping.addProductsToEstimate')
                            })}>
                                <EstimateCopy>
                                    <EstimateTitle>{t('shopping.selectedMarket')}</EstimateTitle>
                                    <EstimateDetail>{list.market?.localName || t('shopping.unknownMarket')} · {t('shopping.addProductsToEstimate')}</EstimateDetail>
                                </EstimateCopy>
                            </EstimateBox>) : null}
                        {removalListId === list.id ? (<SelectionBar>
                            <SelectionHint>{t('shopping.removeCount', {count: removalItemIds.length})}</SelectionHint>
                            <SelectionButton accessibilityRole="button"
                                             onPress={cancelRemoval}><SelectionButtonText>{t('shopping.cancel')}</SelectionButtonText></SelectionButton>
                            <SelectionButton accessibilityRole="button" onPress={() => confirmRemoval(list)}
                                             $confirm><SelectionButtonText
                                $confirm>{t('shopping.removeSelected')}</SelectionButtonText></SelectionButton>
                        </SelectionBar>) : null}
                    </ListSection>);
                }}
            />
        </Content>
        <GroceryListModal
            visible={Boolean(activeModal) && !['checkout-choice', 'checkout-scanner', 'checkout-review'].includes(activeModal)}
            mode={activeModal}
            list={activeList}
            item={activeItem}
            busy={busy}
            sortOption={sortOption}
            onRequestClose={() => setActiveModal(null)}
            onCreate={(draft) => perform(() => groceryListService.createGroceryList({
                ...draft, accountId: account?.id, pantryId
            }))}
            onAddItem={(draft) => perform(() => groceryListService.addGroceryItem({
                ...draft, accountId: account?.id, pantryId, listId: activeListId
            }))}
            onUpdateItem={(draft) => perform(() => groceryListService.updateGroceryItem({
                ...draft, accountId: account?.id, pantryId, listId: activeListId, itemId: activeItem?.id
            }))}
            onUpdate={(draft) => perform(() => groceryListService.updateGroceryList({
                ...draft, accountId: account?.id, pantryId, listId: activeListId
            }))}
            onRepeat={(draft) => perform(() => groceryListService.repeatGroceryList({
                ...draft, accountId: account?.id, pantryId, listId: activeListId
            }))}
            onStartCheckout={handleStartCheckout}
            onDelete={() => perform(() => groceryListService.deleteGroceryList({
                accountId: account?.id, pantryId, listId: activeListId
            }))}
            onSortChange={setSortOption}
        />
        <AddProductMethodModal checkout visible={activeModal === 'checkout-choice'}
                               onRequestClose={() => setActiveModal('settings')}
                               onManual={startManualCheckout}
                               onQrCode={() => setActiveModal('checkout-scanner')}/>
        <NfceScannerModal visible={activeModal === 'checkout-scanner'}
                          accountId={account?.id}
                          onRequestClose={() => setActiveModal(null)}
                          onPurchaseLoaded={startFiscalCheckout}/>
        <GroceryCheckoutReview visible={activeModal === 'checkout-review'}
                               mode={checkoutMode} list={activeList ?? {}} purchase={checkoutPurchase}
                               dateValue={checkoutDate} dateReadOnly={checkoutMode === 'nfce'}
                               marketQuery={checkoutMarketQuery} selectedMarket={checkoutMarket}
                               items={checkoutItems}
                               busy={busy} error={checkoutError}
                               onChangeDate={(value) => {
                                   setCheckoutDate(value);
                                   setCheckoutError('');
                               }}
                               onChangeMarketQuery={(value) => {
                                   setCheckoutMarketQuery(value);
                                   setCheckoutMarket(null);
                                   setCheckoutError('');
                               }}
                               onSelectMarket={(value) => {
                                   setCheckoutMarket(value);
                                   setCheckoutMarketQuery(value.displayName ?? value.localName ?? '');
                                   setCheckoutError('');
                               }}
                               onChangeItem={changeCheckoutItem} onResetItems={setCheckoutItems}
                               onConfirm={requestCheckoutConfirmation}
                               onClose={() => setActiveModal('settings')}/>
        <GroceryListHistoryModal
            visible={historyOpen}
            lists={lists.filter((list) => list.status === 'finished')}
            busy={busy}
            onClose={() => setHistoryOpen(false)}
            onRepeat={(list) => {
                setHistoryOpen(false);
                openModal('repeat', list.id);
            }}
        />
        <Navbar activeItem="shopping-list" onItemChange={handleNavbar}/>
    </Screen>);
}

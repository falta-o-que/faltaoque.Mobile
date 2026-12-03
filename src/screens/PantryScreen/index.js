import PantrySharingModal from '../../components/PantrySharing';
import {useCallback, useRef, useState} from 'react';
import {ActivityIndicator, Alert} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {AddCircleIcon, AddUserIcon, FilterIcon} from '../../assets/icons/export';
import CategoryTag from '../../components/CategoryTag';
import ModalActionButton from '../../components/ModalActionButton';
import Navbar from '../../components/Navbar';
import SearchField from '../../components/SearchField';
import ProductCard from '../../components/ProductCard';
import AddProductModal from '../../components/AddProductModal';
import ProductInfoModal from '../../components/ProductInfoModal';
import ProductFilterModal from '../../components/ProductFilterModal';
import AddProductMethodModal from '../../components/AddProductMethodModal';
import NfceScannerModal from '../../components/NfceScannerModal';
import {useAuth} from '../../contexts/AuthContext';
import {useAppPreferences} from '../../contexts/AppPreferencesContext';
import {
    getProductPresentationKey, hasDistinctBrands, normalizeProductIdentity
} from '../../domain/pantryProductGrouping';
import {AUTHENTICATED_ROUTES} from '../../navigation/routes';
import {listPantries} from '../../services/pantryService';
import {syncDeviceNotifications} from '../../services/notificationService';
import {
    addProduct,
    assertFiscalNoteUnused,
    deleteProduct,
    getProductViewPreferences,
    getProductInventory,
    PANTRY_BRAND_GROUPING,
    saveProductDuplicatePromptCount,
    setProductBrandGrouping,
    updateProduct,
    updateProductQuantity,
} from '../../services/productService';
import {PRODUCT_CATEGORIES} from '../../domain/productValidation';
import {showUserErrorAlert} from '../../utils/userErrors';
import {
    Screen,
    Content,
    Header,
    TitleRow,
    ColorCircle,
    Title,
    Actions,
    Categories,
    CategorySection,
    ProductList,
    EmptyState,
    EmptyText,
    StatusArea,
    ErrorText,
    Retry,
    RetryText,
} from './styles';

const normalize = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

const formatExpirationDate = (value) => {
    if (!value) return null;
    const [year, month, day] = value.split('-');
    return `${day}/${month}/${year}`;
};

export default function PantryScreen({route, navigation}) {
    const {account} = useAuth();
    const [isSharingOpen, setIsSharingOpen] = useState(false);
    const {t, language} = useAppPreferences();
    const [pantry, setPantry] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [reloadKey, setReloadKey] = useState(0);
    const [query, setQuery] = useState('');
    const [storedProducts, setStoredProducts] = useState([]);
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [isAddMethodOpen, setIsAddMethodOpen] = useState(false);
    const [isScannerOpen, setIsScannerOpen] = useState(false);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [isFilterOpen, setIsFilterOpen] = useState(false);
    const [sortOption, setSortOption] = useState(null);
    const [selectedCategories, setSelectedCategories] = useState([]);
    const [updatingProductIds, setUpdatingProductIds] = useState([]);
    const brandGroupingRef = useRef({});
    const productOccurrencesRef = useRef(null);
    const focusGenerationRef = useRef(0);
    const screenFocusedRef = useRef(false);
    const refreshRequestRef = useRef(null);
    const productsReadVersionRef = useRef(0);
    const duplicatePromptTimersRef = useRef(new Set());
    const pendingDuplicatePromptResolversRef = useRef(new Set());
    const pantryId = route.params?.pantryId;

    const isFocusGenerationCurrent = useCallback((generation) => screenFocusedRef.current && focusGenerationRef.current === generation, []);

    const refreshProducts = useCallback(async (groupings = brandGroupingRef.current, generation = focusGenerationRef.current, {refresh = true} = {}) => {
        const readVersion = ++productsReadVersionRef.current;
        const {products: items, occurrences} = await getProductInventory(account?.id, pantryId, {brandGroupingByPresentation: groupings, refresh});
        if (isFocusGenerationCurrent(generation) && readVersion === productsReadVersionRef.current) {
            setStoredProducts(items);
            productOccurrencesRef.current = occurrences;
        }
        return occurrences;
    }, [account?.id, isFocusGenerationCurrent, pantryId]);

    const applyBrandGrouping = useCallback(async (presentationKey, mode, generation) => {
        if (!isFocusGenerationCurrent(generation)) return;
        const nextPreferences = {...brandGroupingRef.current, [presentationKey]: mode};
        await setProductBrandGrouping(account?.id, pantryId, presentationKey, mode);
        if (!isFocusGenerationCurrent(generation)) return;
        brandGroupingRef.current = nextPreferences;
        await refreshProducts(nextPreferences, generation, {refresh: false});
    }, [account?.id, isFocusGenerationCurrent, pantryId, refreshProducts]);

    const promptForDuplicateProducts = useCallback(async (occurrences, generation = focusGenerationRef.current) => {
        if (!isFocusGenerationCurrent(generation)) return;
        const preferences = await getProductViewPreferences(account?.id, pantryId);
        if (!isFocusGenerationCurrent(generation)) return;
        const previousCounts = preferences.promptedDuplicateCounts ?? {};
        const groups = new Map();
        (occurrences ?? []).forEach((product) => {
            if (Number(product.quantity) <= 0) return;
            const key = getProductPresentationKey(product);
            const group = groups.get(key) ?? {count: 0, product, products: []};
            group.count += 1;
            group.products.push(product);
            groups.set(key, group);
        });

        const queue = [];
        const countsToPersist = new Map();
        const knownKeys = new Set([...Object.keys(previousCounts), ...groups.keys()]);
        knownKeys.forEach((duplicateKey) => {
            const currentCount = groups.get(duplicateKey)?.count ?? 0;
            const previousCount = Number(previousCounts[duplicateKey]) || 0;
            if (currentCount < previousCount) countsToPersist.set(duplicateKey, currentCount);
            if (currentCount >= 2 && !hasDistinctBrands(groups.get(duplicateKey).products)) {
                if (currentCount !== previousCount) countsToPersist.set(duplicateKey, currentCount);
                return;
            }
            if (currentCount >= 2 && currentCount > previousCount) {
                const product = groups.get(duplicateKey).product;
                for (let count = Math.max(2, previousCount + 1); count <= currentCount; count += 1) {
                    queue.push({duplicateKey, count, presentationKey: duplicateKey, product});
                }
            }
        });
        for (const [key, count] of countsToPersist) {
            if (!isFocusGenerationCurrent(generation)) return;
            await saveProductDuplicatePromptCount(account?.id, pantryId, key, count);
            if (!isFocusGenerationCurrent(generation)) return;
        }

        for (const prompt of queue) {
            if (!isFocusGenerationCurrent(generation)) return;
            await new Promise((resolve) => {
                let finished = false;
                const finish = () => {
                    if (finished) return;
                    finished = true;
                    pendingDuplicatePromptResolversRef.current.delete(finish);
                    resolve();
                };
                pendingDuplicatePromptResolversRef.current.add(finish);
                let showChoice;
                const confirmChoice = (mode) => () => {
                    if (!isFocusGenerationCurrent(generation)) {
                        finish();
                        return;
                    }
                    Alert.alert(t('pantry.confirmDisplayTitle'), t('pantry.confirmDisplayMessage'), [{
                        text: t('pantry.back'), style: 'cancel', onPress: showChoice
                    }, {
                        text: t('pantry.confirm'), onPress: async () => {
                            if (!isFocusGenerationCurrent(generation)) {
                                finish();
                                return;
                            }
                            try {
                                await applyBrandGrouping(prompt.presentationKey, mode, generation);
                                if (isFocusGenerationCurrent(generation)) {
                                    await saveProductDuplicatePromptCount(account?.id, pantryId, prompt.duplicateKey, prompt.count);
                                }
                            } catch {
                                if (isFocusGenerationCurrent(generation)) {
                                    showUserErrorAlert(null, {
                                        title: t('pantry.displaySaveErrorTitle'),
                                        fallback: t('pantry.displaySaveError'),
                                        dismissText: t('common.ok'),
                                        t,
                                    });
                                }
                            } finally {
                                finish();
                            }
                        },
                    },], {cancelable: false},);
                };

                showChoice = () => {
                    if (!isFocusGenerationCurrent(generation)) {
                        finish();
                        return;
                    }
                    Alert.alert(t('pantry.displayTitle'), t('pantry.displayMessage', {name: prompt.product.name}), [{
                        text: t('pantry.groupBrands'), onPress: confirmChoice(PANTRY_BRAND_GROUPING.GROUPED)
                    }, {
                        text: t('pantry.separateBrands'), onPress: confirmChoice(PANTRY_BRAND_GROUPING.SEPARATE)
                    },], {cancelable: false},);
                };

                showChoice();
            });
        }
    }, [account?.id, applyBrandGrouping, isFocusGenerationCurrent, pantryId, t]);

    const scheduleDuplicatePrompt = useCallback((occurrences, generation) => {
        if (!isFocusGenerationCurrent(generation)) return;
        const timer = setTimeout(() => {
            duplicatePromptTimersRef.current.delete(timer);
            if (!isFocusGenerationCurrent(generation)) return;
            promptForDuplicateProducts(occurrences, generation).catch(() => {
                if (isFocusGenerationCurrent(generation)) {
                    showUserErrorAlert(null, {
                        title: t('pantry.displaySaveErrorTitle'),
                        fallback: t('pantry.displaySaveError'),
                        dismissText: t('common.ok'),
                        t,
                    });
                }
            });
        }, 250);
        duplicatePromptTimersRef.current.add(timer);
    }, [isFocusGenerationCurrent, promptForDuplicateProducts, t]);

    const handleRefresh = useCallback(() => {
        if (!screenFocusedRef.current || loading) return;
        if (refreshRequestRef.current) return refreshRequestRef.current.promise;
        const generation = focusGenerationRef.current;
        const request = {};
        refreshRequestRef.current = request;
        setRefreshing(true);
        const productsPromise = refreshProducts(brandGroupingRef.current, generation);
        const readVersion = productsReadVersionRef.current;
        request.promise = productsPromise.then((occurrences) => {
            if (!isFocusGenerationCurrent(generation) || productOccurrencesRef.current !== occurrences) return;
            scheduleDuplicatePrompt(occurrences, generation);
            syncDeviceNotifications(account?.id, {confirmedPantryId: pantryId}).catch(() => {});
        }).catch(() => {
            if (isFocusGenerationCurrent(generation) && readVersion === productsReadVersionRef.current) setError(t('pantry.loadError'));
        }).finally(() => {
            if (refreshRequestRef.current !== request) return;
            refreshRequestRef.current = null;
            if (isFocusGenerationCurrent(generation)) setRefreshing(false);
        });
        return request.promise;
    }, [account?.id, isFocusGenerationCurrent, loading, pantryId, refreshProducts, scheduleDuplicatePrompt, t]);

    useFocusEffect(useCallback(() => {
        let active = true;
        const focusGeneration = focusGenerationRef.current + 1;
        focusGenerationRef.current = focusGeneration;
        screenFocusedRef.current = true;
        refreshRequestRef.current = null;
        setRefreshing(false);
        setLoading(true);
        setPantry(null);
        setError(null);
        setStoredProducts([]);
        setIsAddOpen(false);
        setIsAddMethodOpen(false);
        setIsScannerOpen(false);
        setIsFilterOpen(false);
        setSelectedProduct(null);
        Promise.all([listPantries(account?.id, {includeProductCounts: false}), getProductViewPreferences(account?.id, pantryId)]).then(async ([pantries, preferences]) => {
            if (!active) return;
            const groupings = preferences.brandGroupingByPresentation ?? {};
            const {products: items, occurrences} = await getProductInventory(account?.id, pantryId, {brandGroupingByPresentation: groupings});
            if (!active) return;
            const found = pantries.find((item) => item.id === pantryId);
            setPantry(found ?? null);
            brandGroupingRef.current = groupings;
            productOccurrencesRef.current = occurrences;
            setStoredProducts(items);
            if (!found) setError(t('pantry.unavailable'));
            setLoading(false);
            if (found) {
                syncDeviceNotifications(account?.id, {confirmedPantryId: pantryId}).catch(() => {});
                await promptForDuplicateProducts(occurrences, focusGeneration);
            }
        }).catch(() => {
            if (active) setError(t('pantry.loadError'));
        }).finally(() => {
            if (active) setLoading(false);
        });
        return () => {
            active = false;
            screenFocusedRef.current = false;
            focusGenerationRef.current += 1;
            refreshRequestRef.current = null;
            for (const timer of duplicatePromptTimersRef.current) clearTimeout(timer);
            duplicatePromptTimersRef.current.clear();
            for (const finishPrompt of pendingDuplicatePromptResolversRef.current) finishPrompt();
            pendingDuplicatePromptResolversRef.current.clear();
        };
    }, [account?.id, pantryId, reloadKey, promptForDuplicateProducts, t]));

    const categoryFilters = [...PRODUCT_CATEGORIES].sort((first, second) => {
        if (first === second) return 0;
        if (first === 'outros') return 1;
        if (second === 'outros') return -1;
        return t(`product.category.${first}`).localeCompare(t(`product.category.${second}`), language, {sensitivity: 'base'});
    });

    const products = storedProducts
        .filter((product) => normalize(product.name).includes(normalize(query)) && (selectedCategories.length === 0 || selectedCategories.includes(product.category)))
        .sort((first, second) => {
            if (sortOption === 'nameAsc') return first.name.localeCompare(second.name, language);
            if (sortOption === 'nameDesc') return second.name.localeCompare(first.name, language);
            if (sortOption === 'priceAsc') return first.unitPrice - second.unitPrice;
            if (sortOption === 'priceDesc') return second.unitPrice - first.unitPrice;
            if (sortOption === 'quantityAsc') return first.quantity - second.quantity;
            if (sortOption === 'quantityDesc') return second.quantity - first.quantity;
            return 0;
        });

    const toggleCategory = (key) => {
        setSelectedCategories((current) => current.includes(key) ? current.filter((category) => category !== key) : [...current, key]);
    };

    const updateQuantity = async (product, quantity) => {
        if (updatingProductIds.includes(product.id)) return;
        const focusGeneration = focusGenerationRef.current;
        setUpdatingProductIds((current) => [...current, product.id]);
        try {
            await updateProductQuantity({
                accountId: account?.id, pantryId, productIds: product.occurrenceIds, quantity, previousQuantity: product.quantity,
            });
            await refreshProducts(brandGroupingRef.current, focusGeneration, {refresh: false});
            syncDeviceNotifications(account?.id, {confirmedPantryId: pantryId}).catch(() => {
            });
        } catch (error) {
            showUserErrorAlert(error, {
                title: t('pantry.quantityErrorTitle'),
                fallback: t('pantry.quantityError'),
                dismissText: t('common.ok'),
                t
            });
        } finally {
            setUpdatingProductIds((current) => current.filter((id) => id !== product.id));
        }
    };

    const sections = selectedCategories.length === 0 ? [] : selectedCategories.map((category) => ({
        category, data: products.filter((product) => product.category === category),
    })).filter((section) => section.data.length > 0);

    const renderProduct = ({item, section}) => (<ProductCard
        {...item}
        category={item.category}
        expirationLabel={formatExpirationDate(item.expirationDate)}
        disabled={updatingProductIds.includes(item.id)}
        onDecrement={() => updateQuantity(item, item.quantity - 1)}
        onIncrement={() => updateQuantity(item, item.quantity + 1)}
        onInfoPress={() => {
            const openOccurrence = () => setSelectedProduct(item.primaryOccurrence);
            if (item.occurrenceCount > 1) {
                Alert.alert(t('pantry.multiPurchaseTitle'), t('pantry.multiPurchaseMessage', {count: item.occurrenceCount}), [{
                    text: t('pantry.cancel'), style: 'cancel'
                }, {
                    text: t('pantry.latestPurchase'), onPress: openOccurrence
                }],);
            } else openOccurrence();
        }}
        showCategory={!section}
    />);

    const handleCreate = async (draft) => {
        const focusGeneration = focusGenerationRef.current;
        const previousOccurrences = productOccurrencesRef.current ?? [];
        await addProduct({...draft, accountId: account?.id, pantryId});
        if (isFocusGenerationCurrent(focusGeneration)) setIsAddOpen(false);
        const occurrences = await refreshProducts(brandGroupingRef.current, focusGeneration, {refresh: false});
        syncDeviceNotifications(account?.id, {confirmedPantryId: pantryId}).catch(() => {
        });
        if (!isFocusGenerationCurrent(focusGeneration)) return;
        setQuery('');
        setSelectedCategories([]);
        setIsAddOpen(false);
        if (previousOccurrences.length) {
            scheduleDuplicatePrompt(occurrences, focusGeneration);
        }
    };


    const handleUpdate = async (draft) => {
        if (!selectedProduct) return;
        const focusGeneration = focusGenerationRef.current;
        const previousOccurrences = productOccurrencesRef.current ?? [];
        await updateProduct({
            ...draft, accountId: account?.id, pantryId, productId: selectedProduct.id, expectedQuantity: selectedProduct.quantity,
        });
        if (isFocusGenerationCurrent(focusGeneration)) setSelectedProduct(null);
        const occurrences = await refreshProducts(brandGroupingRef.current, focusGeneration, {refresh: false});
        syncDeviceNotifications(account?.id, {confirmedPantryId: pantryId}).catch(() => {
        });
        if (!isFocusGenerationCurrent(focusGeneration)) return;
        setSelectedProduct(null);
        const updatedOccurrence = occurrences.find((item) => item.id === selectedProduct.id);
        if (updatedOccurrence && normalizeProductIdentity(updatedOccurrence.brand) !== normalizeProductIdentity(selectedProduct.brand)) {
            const key = getProductPresentationKey(updatedOccurrence);
            const matching = occurrences.filter((item) => Number(item.quantity) > 0 && getProductPresentationKey(item) === key);
            if (hasDistinctBrands(matching)) {
                await saveProductDuplicatePromptCount(account?.id, pantryId, key, Math.max(1, matching.length - 1));
            }
        }
        if (previousOccurrences.length) {
            scheduleDuplicatePrompt(occurrences, focusGeneration);
        }
    };

    const handleDelete = () => {
        if (!selectedProduct) return;
        const focusGeneration = focusGenerationRef.current;
        Alert.alert(t('pantry.deleteProductTitle'), t('pantry.deleteProductMessage', {name: selectedProduct.name}), [{
            text: t('pantry.cancel'), style: 'cancel'
        }, {
            text: t('pantries.delete'), style: 'destructive', onPress: async () => {
                try {
                    await deleteProduct({accountId: account?.id, pantryId, productId: selectedProduct.id});
                    const occurrences = await refreshProducts(brandGroupingRef.current, focusGeneration, {refresh: false});
                    syncDeviceNotifications(account?.id, {confirmedPantryId: pantryId}).catch(() => {
                    });
                    if (!isFocusGenerationCurrent(focusGeneration)) return;
                    await promptForDuplicateProducts(occurrences, focusGeneration);
                    setSelectedProduct(null);
                } catch (error) {
                    if (isFocusGenerationCurrent(focusGeneration)) showUserErrorAlert(error, {
                        title: t('pantry.deleteProductErrorTitle'),
                        fallback: t('pantry.deleteProductError'),
                        dismissText: t('common.ok'),
                        t
                    });
                }
            },
        },],);
    };

    const handleNavbar = (key, item) => {
        if (key === 'profile') navigation.navigate(AUTHENTICATED_ROUTES.HOME); else if (key === 'pantry') navigation.navigate(AUTHENTICATED_ROUTES.PANTRIES); else if (key === 'shopping-list') navigation.navigate(AUTHENTICATED_ROUTES.GROCERY_PANTRY_PICKER); else if (key === 'dashboard') navigation.navigate(AUTHENTICATED_ROUTES.DASHBOARD_PANTRY_PICKER); else Alert.alert(t('pantries.comingSoon'), t('pantries.comingSoonMessage', {feature: item.label}), [{text: t('common.ok')}]);
    };

    return (<Screen edges={['top', 'left', 'right']}>
        <Content>
            {loading ?
                <StatusArea><ActivityIndicator accessibilityLabel={t('pantry.loading')}/></StatusArea> : error ? (
                    <StatusArea>
                        <ErrorText accessibilityRole="alert">{error}</ErrorText>
                        <Retry accessibilityRole="button" onPress={() => setReloadKey((value) => value + 1)}>
                            <RetryText>{t('pantries.retry')}</RetryText>
                        </Retry>
                    </StatusArea>) : (<>
                    <Header>
                        <TitleRow>
                            <ColorCircle $color={pantry.color}/>
                            <Title accessibilityRole="header">{pantry.name}</Title>
                        </TitleRow>
                        <Actions>
                            <ModalActionButton Icon={AddUserIcon} accessibilityLabel={t('pantry.share')}
                                               onPress={() => setIsSharingOpen(true)}/>
                            <ModalActionButton Icon={AddCircleIcon} accessibilityLabel={t('pantry.addProduct')}
                                               onPress={() => setIsAddMethodOpen(true)}/>
                            <ModalActionButton Icon={FilterIcon} accessibilityLabel={t('pantry.filter')}
                                               onPress={() => setIsFilterOpen(true)}/>
                        </Actions>
                        <SearchField value={query} onChangeText={setQuery}/>
                        <Categories horizontal showsHorizontalScrollIndicator={false}>
                            {categoryFilters.map((key) => (<CategoryTag key={key} category={key} variant="product"
                                                                           selected={selectedCategories.includes(key)}
                                                                           onSelectionChange={() => toggleCategory(key)}/>))}
                        </Categories>
                    </Header>
                    <ProductList
                        $empty={products.length === 0}
                        sections={products.length === 0 ? [] : selectedCategories.length === 0 ? [{data: products}] : sections}
                        keyExtractor={(item) => item.id}
                        renderItem={renderProduct}
                        renderSectionHeader={({section}) => section.category ?
                            <CategorySection><CategoryTag category={section.category} disabled
                                                          variant="product"/></CategorySection> : null}
                        ListEmptyComponent={<EmptyState>
                            <EmptyText>{storedProducts.length === 0 ? t('pantry.empty') : t('pantry.noneFound')}</EmptyText>
                        </EmptyState>}
                        refreshing={refreshing}
                        onRefresh={handleRefresh}
                    />
                </>)}
        </Content>
        <AddProductModal visible={isAddOpen} onCreate={handleCreate} onRequestClose={() => setIsAddOpen(false)}/>
        <AddProductMethodModal
            visible={isAddMethodOpen}
            onRequestClose={() => setIsAddMethodOpen(false)}
            onManual={() => {
                setIsAddMethodOpen(false);
                setIsAddOpen(true);
            }}
            onQrCode={() => {
                setIsAddMethodOpen(false);
                setIsScannerOpen(true);
            }}
        />
        <NfceScannerModal
            visible={isScannerOpen}
            accountId={account?.id}
            onRequestClose={() => setIsScannerOpen(false)}
            onPurchaseLoaded={async (purchase, isCurrent) => {
                await assertFiscalNoteUnused({accountId: account?.id, pantryId, qrCodeId: purchase.qrCodeId});
                if (!isCurrent()) return;
                setIsScannerOpen(false);
                setQuery('');
                setSelectedCategories([]);
                navigation.navigate(AUTHENTICATED_ROUTES.NFCE_REVIEW, {
                    purchase, pantryId, pantryName: pantry?.name, pantryColor: pantry?.color
                });
            }}
        />
        <ProductInfoModal
            visible={Boolean(selectedProduct)}
            product={selectedProduct}
            onDelete={handleDelete}
            onRequestClose={() => setSelectedProduct(null)}
            onSave={handleUpdate}
        />
        <ProductFilterModal
            visible={isFilterOpen}
            selectedSort={sortOption}
            onApply={setSortOption}
            onRequestClose={() => setIsFilterOpen(false)}
        />
        <PantrySharingModal visible={isSharingOpen} pantry={pantry} onClose={() => setIsSharingOpen(false)} onLeft={() => {setIsSharingOpen(false); navigation.navigate(AUTHENTICATED_ROUTES.PANTRIES);}}/>
        <Navbar activeItem="pantry" onItemChange={handleNavbar}/>
    </Screen>);
}

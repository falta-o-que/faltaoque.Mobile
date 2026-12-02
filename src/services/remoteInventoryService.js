import {complete as completeGroceryList} from './groceryApi';
import * as api from './inventoryApi';
import {getSession} from '../repositories/sessionRepository';
import {readDatabase, updateDatabase, getCategoryId} from '../storage/localDatabase';
import {normalizeDateOnly} from '../domain/dateValidation';
import {normalizeCep} from '../domain/locationValidation';
import {categoryKeyFromApiName} from '../domain/categories';

const UNIT_ID = {GRAM: 1, KILOGRAM: 2, MILLILITER: 3, LITER: 4};
const API_UNIT = {g: 'GRAM', kg: 'KILOGRAM', ml: 'MILLILITER', L: 'LITER'};
const tails = new Map();
const pendingReads = new Map();
const invalid = () => new Error('INVALID_API_RESPONSE');
const validId = (value) => typeof value === 'string' && value.trim() === value && Boolean(value);
const int = (value) => Number.isInteger(value) && value >= 0 && value <= 2147483647;
const money = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 99999999.99
    && Math.abs(value * 100 - Math.round(value * 100)) < 0.00001;
const key = (accountId, pantryId) => JSON.stringify([accountId, pantryId]);

async function assertAccount(accountId) {
    const session = await getSession();
    if (!accountId || !session?.token) throw new Error('UNAUTHENTICATED');
    if (session.account?.id !== accountId) throw new Error('ACCOUNT_MISMATCH');
}

export {assertAccount as assertInventorySession};

function enqueue(accountId, pantryId, operation) {
    const scope = key(accountId, pantryId);
    const result = (tails.get(scope) ?? Promise.resolve()).catch(() => {}).then(operation);
    tails.set(scope, result);
    result.finally(() => { if (tails.get(scope) === result) tails.delete(scope); }).catch(() => {});
    return result;
}

function catalog(raw) {
    if (!Array.isArray(raw) || !raw.length) throw invalid();
    const names = new Map();
    const ids = new Map();
    for (const row of raw) {
        if (!row || !Number.isInteger(row.id) || row.id <= 0 || typeof row.name !== 'string' || !row.name.trim() || names.has(row.id)) throw invalid();
        const name = categoryKeyFromApiName(row.name);
        names.set(row.id, name);
        if (name) {
            if (ids.has(name)) throw invalid();
            ids.set(name, row.id);
        }
    }
    return {names, ids};
}

function date(value, optional = false) {
    if (value == null && optional) return null;
    const parsed = normalizeDateOnly(value);
    if (!parsed) throw invalid();
    return parsed;
}

function marketRow(raw, expectedId) {
    if (!raw || !validId(raw.id) || (expectedId && raw.id !== expectedId) || typeof raw.localName !== 'string' || !raw.localName.trim()
        || typeof raw.latitude !== 'number' || !Number.isFinite(raw.latitude) || Math.abs(raw.latitude) > 90
        || typeof raw.longitude !== 'number' || !Number.isFinite(raw.longitude) || Math.abs(raw.longitude) > 180) throw invalid();
    let cep;
    try { cep = normalizeCep(raw.cep); } catch { throw invalid(); }
    if (!cep) throw invalid();
    return {id: raw.id, cep, latitude: raw.latitude, longitude: raw.longitude, local_name: raw.localName.trim()};
}

function purchaseRow(raw, pantryId, markets) {
    if (!raw || !validId(raw.id) || raw.pantryId !== pantryId || typeof raw.title !== 'string' || !raw.title.trim()
        || !money(raw.totalPrice) || !int(raw.totalProducts) || typeof raw.isFinished !== 'boolean'
        || (raw.location != null && !markets.has(raw.location))
        || (raw.qrCodeId != null && !/^[0-9]{44}$/.test(raw.qrCodeId))) throw invalid();
    return {id: raw.id, title: raw.title, location: markets.get(raw.location)?.cep ?? null,
        market_id: raw.location ?? null, purchase_date: date(raw.purchaseDate), total_price: raw.totalPrice,
        total_products: raw.totalProducts, is_finished: raw.isFinished, finish_date: date(raw.finishDate, true),
        qr_code_id: raw.qrCodeId ?? null, pantry_id: pantryId};
}

function productRow(raw, purchaseId, categories) {
    if (!raw || !validId(raw.id) || raw.purchase !== purchaseId || typeof raw.name !== 'string' || !raw.name.trim()
        || !int(raw.quantity) || raw.quantity < 1 || !int(raw.currentQuantity) || !money(raw.price)
        || typeof raw.isInPantry !== 'boolean' || typeof raw.isDeleted !== 'boolean' || !categories.names.has(raw.category)
        || (raw.brand != null && typeof raw.brand !== 'string')
        || (raw.contentValue != null && (typeof raw.contentValue !== 'number' || !Number.isFinite(raw.contentValue) || raw.contentValue <= 0))
        || (raw.unitOfMeasure != null && !Object.hasOwn(UNIT_ID, raw.unitOfMeasure))) throw invalid();
    return {id: raw.id, name: raw.name, quantity: raw.quantity, current_quantity: raw.currentQuantity,
        is_in_pantry: raw.isInPantry, content_value: raw.contentValue ?? null, unit_of_measure: UNIT_ID[raw.unitOfMeasure] ?? null,
        price: raw.price, brand: raw.brand ?? null, expiration_date: date(raw.expirationDate, true), finish_date: date(raw.finishDate, true),
        is_deleted: raw.isDeleted, purchase_id: purchaseId, categoryName: categories.names.get(raw.category) ?? 'outros'};
}

async function sync(accountId, pantryId) {
    await assertAccount(accountId);
    const [rawPurchases, rawCategories] = await Promise.all([api.listPurchases(accountId, pantryId), api.listCategories(accountId)]);
    const categories = catalog(rawCategories);
    if (!Array.isArray(rawPurchases) || rawPurchases.some(row => !validId(row?.id)) || new Set(rawPurchases.map(row => row.id)).size !== rawPurchases.length) throw invalid();
    const locationIds = [...new Set(rawPurchases.map(row => row?.location).filter(value => value != null))];
    if (locationIds.some(value => !validId(value))) throw invalid();
    const [marketEntries, productGroups] = await Promise.all([
        Promise.all(locationIds.map(async id => [id, marketRow(await api.getLocation(accountId, id), id)])),
        Promise.all(rawPurchases.map(async purchase => {
        const items = await api.listPurchaseProducts(accountId, purchase.id);
        if (!Array.isArray(items)) throw invalid();
        return items.map(item => ({raw: item, row: productRow(item, purchase.id, categories)}));
        })),
    ]);
    const markets = new Map(marketEntries);
    const purchases = rawPurchases.map(row => purchaseRow(row, pantryId, markets));
    const rawProducts = productGroups.flat();
    if (new Set(rawProducts.map(item => item.row.id)).size !== rawProducts.length) throw invalid();
    await updateDatabase(async (database, localMetadata) => {
        await assertAccount(accountId);
        if (!database.users_pantries.some(row => row.user_id === accountId && row.pantry_id === pantryId)) throw new Error('PANTRY_UNAVAILABLE');
        const oldPurchases = new Set(database.purchases.filter(row => row.pantry_id === pantryId).map(row => row.id));
        const remotePurchaseIds = new Set(purchases.map(row => row.id));
        const obsoleteHistoryIds = new Set(database.grocery_lists.filter(row => row.pantry_id === pantryId && !row.is_active
            && oldPurchases.has(localMetadata.listCheckout[row.id]?.purchaseId)
            && !remotePurchaseIds.has(localMetadata.listCheckout[row.id]?.purchaseId)).map(row => row.id));
        if (purchases.some(row => database.purchases.some(old => old.id === row.id && old.pantry_id !== pantryId))
            || rawProducts.some(({row}) => database.pantry_products.some(old => old.id === row.id && !oldPurchases.has(old.purchase_id)))) throw invalid();
        return {...database,
            markets: [...database.markets.filter(row => !markets.has(row.id)), ...markets.values()],
            purchases: [...database.purchases.filter(row => row.pantry_id !== pantryId), ...purchases],
            pantry_products: [...database.pantry_products.filter(row => !oldPurchases.has(row.purchase_id)),
                ...rawProducts.map(({row: {categoryName, ...row}}) => ({...row, category_id: getCategoryId(database, categoryName)}))],
            grocery_lists: database.grocery_lists.filter(row => !obsoleteHistoryIds.has(row.id)),
            grocery_list_products: database.grocery_list_products.filter(row => !obsoleteHistoryIds.has(row.grocery_list_id)),
        };
    });
    return {categories, rawProducts, purchases};
}

export function syncRemoteInventory(accountId, pantryId) {
    if (!accountId || !pantryId) return Promise.reject(new Error('PANTRY_UNAVAILABLE'));
    const scope = key(accountId, pantryId);
    if (pendingReads.has(scope)) return pendingReads.get(scope);
    const result = enqueue(accountId, pantryId, () => sync(accountId, pantryId));
    pendingReads.set(scope, result);
    result.finally(() => { if (pendingReads.get(scope) === result) pendingReads.delete(scope); }).catch(() => {});
    return result;
}

async function mutate(operation, {fiscal = false} = {}) {
    try { return await operation(); } catch (cause) {
        if (cause?.status === 409) throw new Error(fiscal ? 'DUPLICATE_FISCAL_NOTE' : 'PRODUCT_REMOTE_CONFLICT');
        if (cause?.status && cause.status < 500) throw cause;
        if (['ACCOUNT_MISMATCH', 'UNAUTHENTICATED', 'API_NOT_CONFIGURED'].includes(cause?.message)) throw cause;
        const error = new Error('PRODUCT_REMOTE_OUTCOME_UNKNOWN');
        error.cause = cause;
        throw error;
    }
}

async function refreshCommitted(accountId, pantryId) {
    try { return await sync(accountId, pantryId); } catch (cause) {
        const error = new Error('PRODUCT_REMOTE_COMMITTED');
        error.remoteCommitted = true;
        error.cause = cause;
        throw error;
    }
}

function categoryId(categories, name) {
    const id = categories.ids.get(name);
    if (!id) throw new Error('CATEGORY_API_UNAVAILABLE');
    return id;
}

export function createRemotePurchase({accountId, pantryId, title = 'Compra manual', purchasedAt, market, products,
    qrCodeId = null, fiscalTotal = null, listId = null, expectedRevision = null, estimatedPrice = null}) {
    return enqueue(accountId, pantryId, async () => {
        await assertAccount(accountId);
        const categories = catalog(await api.listCategories(accountId));
        const items = products.map(product => ({name: product.name, quantity: product.quantity,
            contentValue: product.weight ?? product.contentValue ?? null, unitOfMeasure: API_UNIT[product.unit] ?? null,
            totalPrice: product.totalPrice, brand: product.brand ?? null, expirationDate: product.expirationDate ?? null,
            category: categoryId(categories, product.category)}));
        if (items.some(item => !int(item.quantity) || item.quantity < 1 || !money(item.totalPrice))) throw new Error('INVALID_FISCAL_ITEM');
        let location = null;
        let confirmedMarket = null;
        if (market) {
            const local = marketRow({...market, id: 'selected-market'}, 'selected-market');
            const response = await mutate(() => api.createLocation(accountId, {localName: local.local_name, customName: null,
                cep: local.cep, latitude: local.latitude, longitude: local.longitude}));
            confirmedMarket = marketRow(response);
            location = confirmedMarket.id;
        }
        if (listId) {
            const list = await mutate(() => completeGroceryList(accountId, pantryId, listId, {
                expectedRevision, estimatedPrice,
                purchase: items.length || qrCodeId ? {title, purchaseDate: date(String(purchasedAt).slice(0, 10)), location, qrCodeId, fiscalTotal, items} : null,
            }), {fiscal: Boolean(qrCodeId)});
            if (list?.id !== listId || list.pantry !== pantryId || list.isActive !== false) {
                const error = new Error('PRODUCT_REMOTE_COMMITTED'); error.remoteCommitted = true; throw error;
            }
            await refreshCommitted(accountId, pantryId);
            return {purchase: list.purchaseId ? {id: list.purchaseId} : null, items: [], list};
        }
        const response = await mutate(() => api.createPurchase(accountId, pantryId, {title,
            purchaseDate: date(String(purchasedAt).slice(0, 10)), location, qrCodeId, fiscalTotal, items}), {fiscal: Boolean(qrCodeId)});
        if (!response?.purchase || response.purchase.pantryId !== pantryId || !validId(response.purchase.id)
            || !Array.isArray(response.items) || response.items.length !== items.length) {
            const error = new Error('PRODUCT_REMOTE_COMMITTED'); error.remoteCommitted = true; throw error;
        }
        try {
            const markets = new Map(confirmedMarket ? [[confirmedMarket.id, confirmedMarket]] : []);
            const purchase = purchaseRow(response.purchase, pantryId, markets);
            const rows = response.items.map(item => productRow(item, purchase.id, categories));
            if (purchase.market_id !== location || new Set(rows.map(row => row.id)).size !== rows.length) throw invalid();
            await updateDatabase(async database => {
                await assertAccount(accountId);
                if (!database.users_pantries.some(row => row.user_id === accountId && row.pantry_id === pantryId) ||
                    database.purchases.some(row => row.id === purchase.id) ||
                    rows.some(row => database.pantry_products.some(existing => existing.id === row.id))) throw invalid();
                return {...database,
                    markets: confirmedMarket ? [...database.markets.filter(row => row.id !== confirmedMarket.id), confirmedMarket] : database.markets,
                    purchases: [...database.purchases, purchase],
                    pantry_products: [...database.pantry_products, ...rows.map(({categoryName, ...row}) => ({...row, category_id: getCategoryId(database, categoryName)}))],
                };
            });
        } catch {
            const snapshot = await refreshCommitted(accountId, pantryId);
            if (!snapshot.purchases.some(row => row.id === response.purchase.id) ||
                response.items.some(item => !snapshot.rawProducts.some(stored => stored.raw.id === item.id && stored.raw.purchase === response.purchase.id))) {
                const error = new Error('PRODUCT_REMOTE_COMMITTED'); error.remoteCommitted = true; throw error;
            }
        }
        return response;
    });
}

export function editRemoteProduct({accountId, pantryId, productId, values}) {
    return enqueue(accountId, pantryId, async () => {
        const snapshot = await sync(accountId, pantryId);
        const existing = snapshot.rawProducts.find(item => item.raw.id === productId)?.raw;
        if (!existing || existing.isDeleted) throw new Error('PRODUCT_UNAVAILABLE');
        const existingName = snapshot.categories.names.get(existing.category) ?? 'outros';
        const price = values.priceType === 'unit' ? Math.round(values.unitPrice * 100) * existing.quantity / 100 : values.totalPrice;
        if (!money(price)) throw new Error('INVALID_PRODUCT');
        await mutate(() => api.updateProduct(accountId, productId, {name: values.name, quantity: existing.quantity,
            currentQuantity: values.quantity, expectedCurrentQuantity: values.expectedQuantity ?? existing.currentQuantity,
            contentValue: values.weight ?? null, unitOfMeasure: API_UNIT[values.unit] ?? null, price,
            brand: values.brand ?? null, expirationDate: values.expirationDate ?? null, purchase: existing.purchase,
            category: values.category === existingName ? existing.category : categoryId(snapshot.categories, values.category)}));
        await refreshCommitted(accountId, pantryId);
    });
}

export function removeRemoteProduct({accountId, pantryId, productId}) {
    return enqueue(accountId, pantryId, async () => {
        await assertAccount(accountId);
        const response = await mutate(() => api.deleteProduct(accountId, productId));
        try {
            if (response?.isDeleted !== true) throw invalid();
            await updateDatabase(async database => {
                await assertAccount(accountId);
                if (!database.users_pantries.some(row => row.user_id === accountId && row.pantry_id === pantryId)) throw invalid();
                const purchaseIds = new Set(database.purchases.filter(row => row.pantry_id === pantryId).map(row => row.id));
                const matching = database.pantry_products.filter(row => row.id === productId && purchaseIds.has(row.purchase_id) && !row.is_deleted);
                if (matching.length !== 1) throw invalid();
                return {...database, pantry_products: database.pantry_products.map(row => row.id === productId && purchaseIds.has(row.purchase_id) ? {...row, is_deleted: true} : row)};
            });
        } catch { await refreshCommitted(accountId, pantryId); }
    });
}

export function adjustRemoteStock({accountId, pantryId, productIds, quantity, previousQuantity}) {
    return enqueue(accountId, pantryId, async () => {
        if (!Array.isArray(productIds) || !productIds.length || productIds.some(id => !validId(id)) || new Set(productIds).size !== productIds.length) throw new Error('INVALID_PRODUCT_QUANTITY');
        const database = await readDatabase();
        const rows = database.pantry_products.filter(row => productIds.includes(row.id));
        const before = previousQuantity ?? rows.reduce((sum, row) => sum + row.current_quantity, 0);
        const delta = quantity - before;
        if (!Number.isInteger(delta) || delta < -2147483648 || delta > 2147483647) throw new Error('INVALID_PRODUCT_QUANTITY');
        if (!delta) return;
        await assertAccount(accountId);
        const response = await mutate(() => api.adjustStock(accountId, pantryId, {productIds, delta}));
        try {
            if (!Array.isArray(response?.items) || response.items.length !== productIds.length ||
                new Set(productIds).size !== productIds.length || !Number.isSafeInteger(response.currentQuantity) || response.currentQuantity < 0) throw invalid();
            const returned = new Map();
            for (const item of response.items) {
                if (!item || !productIds.includes(item.id) || returned.has(item.id) || !validId(item.purchase) ||
                    !int(item.currentQuantity) || typeof item.isInPantry !== 'boolean' || item.isDeleted !== false) throw invalid();
                returned.set(item.id, {...item, finishDate: date(item.finishDate, true)});
            }
            if ([...returned.values()].reduce((sum, item) => sum + item.currentQuantity, 0) !== response.currentQuantity) throw invalid();
            await updateDatabase(async current => {
                await assertAccount(accountId);
                if (!current.users_pantries.some(row => row.user_id === accountId && row.pantry_id === pantryId)) throw invalid();
                const purchases = new Set(current.purchases.filter(row => row.pantry_id === pantryId).map(row => row.id));
                for (const item of returned.values()) {
                    if (!current.pantry_products.some(row => row.id === item.id && row.purchase_id === item.purchase && purchases.has(row.purchase_id) && !row.is_deleted)) throw invalid();
                }
                return {...current, pantry_products: current.pantry_products.map(row => {
                    const item = returned.get(row.id);
                    return item && item.purchase === row.purchase_id && purchases.has(row.purchase_id) ? {...row, current_quantity: item.currentQuantity, is_in_pantry: item.isInPantry, finish_date: item.finishDate} : row;
                })};
            });
        } catch { await refreshCommitted(accountId, pantryId); }
    });
}

// Hosted grocery-list service: domain validation stays independent from transport.
import * as Crypto from 'expo-crypto';
import {readRemoteLists, commitRemoteLists} from './remoteGroceryService';
import {assertInventorySession} from './remoteInventoryService';
import {isTodayOrFutureDate, normalizeDateOnly} from '../domain/dateValidation';
import {normalizeCep} from '../domain/locationValidation';
import {getCategoryId, getDatabaseLocalMetadata, readDatabase, updateDatabase} from '../storage/localDatabase';
import {PRODUCT_CATEGORIES} from '../domain/productValidation';
import {estimateGroceryListPrices} from './groceryPriceEstimateService';
import {findOrCreateLocalMarket} from '../repositories/marketRepository';
import {syncRemoteInventory} from './remoteInventoryService';

const scopeKey = (accountId, pantryId) => {
    if (!accountId || !pantryId) throw new Error('Conta e despensa são obrigatórias.');
    return {accountId, pantryId};
};

const copy = (value) => JSON.parse(JSON.stringify(value));
const makeId = () => Crypto.randomUUID();

function normalizePlannedDate(value) {
    if (!value) return null;
    const normalized = normalizeDateOnly(value);
    if (!normalized || !isTodayOrFutureDate(normalized)) {
        throw new Error('A data planejada deve ser real, hoje ou futura.');
    }
    return normalized;
}

function normalizeMarketLocation(value) {
    try {
        return normalizeCep(value);
    } catch {
        throw new Error('Escolha um mercado válido da lista de sugestões.');
    }
}

function readScope(database, accountId, pantryId) {
    const member = database.users_pantries.some((row) => row.user_id === accountId && row.pantry_id === pantryId);
    if (!member) return [];
    const lists = database.grocery_lists.filter((list) => list.pantry_id === pantryId);
    const checkoutMetadata = getDatabaseLocalMetadata(database).listCheckout;
    const purchaseReferences = new Map();
    Object.values(checkoutMetadata).forEach(({purchaseId}) => {
        if (purchaseId) purchaseReferences.set(purchaseId, (purchaseReferences.get(purchaseId) ?? 0) + 1);
    });
    return lists.map((list) => {
        const market = database.markets.find((entry) => entry.id === list.market_id) ?? null;
        const checkout = checkoutMetadata[list.id];
        const matchedPurchase = !list.is_active && checkout?.purchaseId && purchaseReferences.get(checkout.purchaseId) === 1 ? database.purchases.find((purchase) => purchase.id === checkout.purchaseId && purchase.pantry_id === pantryId) ?? null : null;
        const view = {
            id: list.id,
            accountId,
            pantryId,
            name: list.name,
            plannedDate: list.date,
            location: market?.cep ?? list.location,
            marketId: list.market_id ?? null,
            market: market ? {
                id: market.id,
                cep: market.cep,
                latitude: market.latitude,
                longitude: market.longitude,
                localName: market.local_name
            } : null,
            estimatedPrice: list.estimated_price,
            status: list.is_active ? 'active' : 'finished',
            finishedAt: !list.is_active ? checkout?.finishedAt ?? null : null,
            purchaseTotal: !list.is_active && checkout ? (matchedPurchase?.total_price ?? (checkout.purchaseId === null ? 0 : null)) : null,
            items: database.grocery_list_products.filter((item) => item.grocery_list_id === list.id).map((item) => ({
                id: item.id,
                name: item.name,
                category: database.categories.find((category) => category.id === item.category_id)?.name ?? null,
                quantity: item.quantity ?? 1,
                weight: item.content_value,
                unit: ({1: 'g', 2: 'kg', 3: 'ml', 4: 'L'})[item.unit_of_measure] ?? null,
                checked: item.is_taken,
            })),
        };
        const estimate = view.status === 'active' ? estimateGroceryListPrices(database, view) : {
            estimatedPrice: view.estimatedPrice, matchedItems: 0, totalItems: view.items.length, missingItems: []
        };
        return {...view, ...estimate};
    });
}

function writeScope(database, pantryId, lists) {
    const previousListIds = new Set(database.grocery_lists
        .filter((list) => list.pantry_id === pantryId)
        .map((list) => list.id));
    const keptLists = database.grocery_lists.filter((list) => !previousListIds.has(list.id));
    const keptItems = database.grocery_list_products.filter((item) => !previousListIds.has(item.grocery_list_id));
    const listRows = [];
    const itemRows = [];
    let markets = database.markets;
    lists.forEach((list) => {
        const {items = [], ...values} = list;
        const marketInput = values.market ?? (values.marketId ? {id: values.marketId} : values.location ? {cep: values.location} : null);
        const resolvedMarket = findOrCreateLocalMarket(markets, marketInput);
        markets = resolvedMarket.markets;
        const estimate = values.status === 'finished' ? {estimatedPrice: values.estimatedPrice ?? null} : estimateGroceryListPrices({
            ...database, markets
        }, {...list, pantryId, marketId: resolvedMarket.marketId});
        listRows.push({
            id: values.id,
            name: values.name,
            date: values.plannedDate || null,
            location: values.location || null,
            market_id: resolvedMarket.marketId,
            suggestion: null,
            estimated_price: estimate.estimatedPrice,
            pantry_id: pantryId,
            is_active: values.status !== 'finished',
        });
        items.forEach((item) => itemRows.push({
            id: item.id,
            name: item.name,
            quantity: item.quantity ?? null,
            content_value: item.weight ?? null,
            unit_of_measure: ({g: 1, kg: 2, ml: 3, L: 4})[item.unit] ?? null,
            is_taken: Boolean(item.checked),
            grocery_list_id: list.id,
            category_id: getCategoryId(database, item.category),
        }));
    });
    return {
        ...database,
        markets,
        grocery_lists: [...keptLists, ...listRows],
        grocery_list_products: [...keptItems, ...itemRows]
    };
}

const remoteTails = new Map();
async function syncListProjection(accountId, pantryId) {
    const lists = await readRemoteLists(accountId, pantryId);
    await updateDatabase(async (database, metadata) => {
        await assertInventorySession(accountId);
        if (!database.users_pantries.some(row => row.user_id === accountId && row.pantry_id === pantryId)) throw new Error('PANTRY_UNAVAILABLE');
        for (const list of lists) {
            if (database.grocery_lists.some(row => row.id === list.id && row.pantry_id !== pantryId)
                || list.items.some(item => database.grocery_list_products.some(row => row.id === item.id && !database.grocery_lists.some(parent => parent.id === row.grocery_list_id && parent.pantry_id === pantryId)))) throw new Error('INVALID_API_RESPONSE');
            if (list.status === 'finished' && list.finishedAt) metadata.listCheckout[list.id] = {purchaseId: list.purchaseId, finishedAt: list.finishedAt};
        }
        return writeScope(database, pantryId, lists);
    });
    return lists;
}
function queueRemoteScope(accountId, pantryId, action) {
    scopeKey(accountId, pantryId);
    const key = JSON.stringify([accountId, pantryId]);
    const operation = (remoteTails.get(key) ?? Promise.resolve()).catch(() => {}).then(action);
    remoteTails.set(key, operation);
    operation.finally(() => { if (remoteTails.get(key) === operation) remoteTails.delete(key); }).catch(() => {});
    return operation;
}
async function mutateScope(accountId, pantryId, mutate) {
    return queueRemoteScope(accountId, pantryId, async () => {
        const remoteViews = await syncListProjection(accountId, pantryId);
        const database = await readDatabase();
        const previous = readScope(database, accountId, pantryId);
        previous.forEach(list => { list.remoteRevision = remoteViews.find(row => row.id === list.id)?.remoteRevision; });
        const mutation = mutate(copy(previous));
        let result;
        try { result = await commitRemoteLists(accountId, pantryId, previous, mutation.lists, mutation.result); }
        catch (cause) {
            if (cause?.status && cause.status < 500) throw cause;
            const error = new Error('O resultado da alteração é incerto. Atualize as listas antes de tentar novamente.');
            error.cause = cause; throw error;
        }
        try { await syncListProjection(accountId, pantryId); }
        catch (cause) { const error = new Error('A lista foi salva. Atualize para consultar o resultado, sem repetir o envio.'); error.remoteCommitted = true; error.cause = cause; throw error; }
        return result;
    });
}

export function listGroceryLists(accountId, pantryId, {refreshInventory = true} = {}) {
    return queueRemoteScope(accountId, pantryId, () => readGroceryLists(accountId, pantryId, {refreshInventory}));
}
async function readGroceryLists(accountId, pantryId, {refreshInventory}) {
    const scope = scopeKey(accountId, pantryId);
    if (refreshInventory) await syncRemoteInventory(accountId, pantryId);
    else await assertInventorySession(accountId);
    const remoteViews = await syncListProjection(accountId, pantryId);
    await updateDatabase((database) => {
        if (!database.users_pantries.some((row) => row.user_id === scope.accountId && row.pantry_id === scope.pantryId)) return database;
        const views = readScope(database, scope.accountId, scope.pantryId);
        const estimates = new Map(views
            .filter((list) => list.status === 'active')
            .map((list) => [list.id, list.estimatedPrice]));
        if ([...estimates].every(([id, price]) => database.grocery_lists.find((list) => list.id === id)?.estimated_price === price)) return database;
        return {
            ...database, grocery_lists: database.grocery_lists.map((list) => estimates.has(list.id) ? {
                ...list, estimated_price: estimates.get(list.id)
            } : list),
        };
    });
    const database = await readDatabase();
    return copy(readScope(database, scope.accountId, scope.pantryId).map(list => ({...list, remoteRevision: remoteViews.find(row => row.id === list.id)?.remoteRevision})));
}

export async function createGroceryList({accountId, pantryId, name, plannedDate, location, market}) {
    const cleanName = name?.trim();
    if (!cleanName || cleanName.length > 100) throw new Error('Informe um nome de lista com até 100 caracteres.');
    const normalizedLocation = market ? normalizeMarketLocation(market.cep) : location ? normalizeMarketLocation(location) : null;
    const list = {
        id: makeId(),
        accountId,
        pantryId,
        name: cleanName,
        plannedDate: normalizePlannedDate(plannedDate),
        location: normalizedLocation,
        marketId: market?.id ?? null,
        market: market ?? null,
        status: 'active',
        items: [],
        createdAt: new Date().toISOString()
    };
    return mutateScope(accountId, pantryId, (lists) => ({lists: [...lists, list], result: list}));
}

export async function updateGroceryList({accountId, pantryId, listId, name, plannedDate, location, market}) {
    const cleanName = name?.trim();
    if (!cleanName || cleanName.length > 100) throw new Error('Informe um nome de lista com até 100 caracteres.');
    const normalizedPlannedDate = normalizePlannedDate(plannedDate);
    return mutateScope(accountId, pantryId, (lists) => {
        let updated;
        const next = lists.map((list) => {
            if (list.id !== listId) return list;
            if (list.status !== 'active') throw new Error('Lista concluída não pode ser editada.');
            const nextLocation = market ? normalizeMarketLocation(market.cep) : location === undefined ? list.location ?? null : location ? normalizeMarketLocation(location) : null;
            updated = {
                ...list,
                name: cleanName,
                plannedDate: normalizedPlannedDate,
                location: nextLocation,
                market: market ?? null,
                marketId: market ? market.id ?? null : nextLocation === list.location ? list.marketId : null
            };
            return updated;
        });
        if (!updated) throw new Error('Lista não encontrada.');
        return {lists: next, result: updated};
    });
}

export async function addGroceryItem({accountId, pantryId, listId, name, category, quantity, weight, unit}) {
    const cleanName = name?.trim();
    const parsedQuantity = Number(quantity);
    if (!cleanName || cleanName.length > 100 || !Number.isInteger(parsedQuantity) || parsedQuantity < 1) throw new Error('Informe nome com até 100 caracteres e quantidade válida.');
    if (!PRODUCT_CATEGORIES.includes(category)) throw new Error('Escolha uma categoria válida para o produto.');
    const cleanWeight = String(weight ?? '').trim();
    const normalizedWeight = cleanWeight.replace(',', '.');
    if (cleanWeight && (!/^\d+(\.\d+)?$/.test(normalizedWeight) || Number(normalizedWeight) <= 0 || !['g', 'kg', 'ml', 'L'].includes(unit))) {
        throw new Error('Informe peso ou volume positivo e selecione a unidade.');
    }
    return mutateScope(accountId, pantryId, (lists) => {
        let added;
        const next = lists.map((list) => {
            if (list.id !== listId) return list;
            if (list.status !== 'active') throw new Error('Lista concluída não pode ser editada.');
            // Each occurrence has its own identifier, even when names are equal.
            added = {
                id: makeId(),
                name: cleanName,
                category,
                quantity: parsedQuantity,
                weight: cleanWeight ? Number(normalizedWeight) : null,
                unit: cleanWeight ? unit : null,
                checked: false
            };
            return {...list, items: [...list.items, added]};
        });
        if (!added) throw new Error('Lista não encontrada.');
        return {lists: next, result: added};
    });
}

export async function updateGroceryItem({accountId, pantryId, listId, itemId, name, category, quantity, weight, unit}) {
    const cleanName = name?.trim();
    const parsedQuantity = Number(quantity);
    if (!cleanName || cleanName.length > 100 || !Number.isInteger(parsedQuantity) || parsedQuantity < 1) throw new Error('Informe nome com até 100 caracteres e quantidade válida.');
    if (!PRODUCT_CATEGORIES.includes(category)) throw new Error('Escolha uma categoria válida para o produto.');
    const cleanWeight = String(weight ?? '').trim();
    const normalizedWeight = cleanWeight.replace(',', '.');
    if (cleanWeight && (!/^\d+(\.\d+)?$/.test(normalizedWeight) || Number(normalizedWeight) <= 0 || !['g', 'kg', 'ml', 'L'].includes(unit))) {
        throw new Error('Informe peso ou volume positivo e selecione a unidade.');
    }
    await mutateScope(accountId, pantryId, (lists) => {
        let changed = false;
        const next = lists.map((list) => {
            if (list.id !== listId) return list;
            if (list.status !== 'active') throw new Error('Lista concluída não pode ser editada.');
            return {
                ...list, items: list.items.map((item) => {
                    if (item.id !== itemId) return item;
                    changed = true;
                    return {
                        ...item,
                        name: cleanName,
                        category,
                        quantity: parsedQuantity,
                        weight: cleanWeight ? Number(normalizedWeight) : null,
                        unit: cleanWeight ? unit : null
                    };
                })
            };
        });
        if (!changed) throw new Error('Item não encontrado.');
        return {lists: next};
    });
}

export async function setGroceryItemChecked({accountId, pantryId, listId, itemId, checked}) {
    await mutateScope(accountId, pantryId, (lists) => {
        let changed = false;
        const next = lists.map((list) => {
            if (list.id !== listId) return list;
            if (list.status !== 'active') throw new Error('Lista concluída não pode ser editada.');
            return {
                ...list, items: list.items.map((item) => {
                    if (item.id !== itemId) return item;
                    changed = true;
                    return {...item, checked: Boolean(checked)};
                })
            };
        });
        if (!changed) throw new Error('Item não encontrado.');
        return {lists: next};
    });
}

export async function removeCheckedGroceryItems({accountId, pantryId, listId}) {
    await mutateScope(accountId, pantryId, (lists) => {
        let found = false;
        const next = lists.map((list) => {
            if (list.id !== listId) return list;
            found = true;
            if (list.status !== 'active') throw new Error('Lista concluída não pode ser editada.');
            return {...list, items: list.items.filter((item) => !item.checked)};
        });
        if (!found) throw new Error('Lista não encontrada.');
        return {lists: next};
    });
}

export async function removeGroceryItems({accountId, pantryId, listId, itemIds}) {
    const selected = new Set(itemIds);
    if (!selected.size) throw new Error('Selecione os produtos que deseja remover.');
    await mutateScope(accountId, pantryId, (lists) => {
        let found = false;
        const next = lists.map((list) => {
            if (list.id !== listId) return list;
            found = true;
            if (list.status !== 'active') throw new Error('Lista concluída não pode ser editada.');
            if (list.items.filter((item) => selected.has(item.id)).length !== selected.size) throw new Error('Um dos produtos selecionados não está nesta lista.');
            return {...list, items: list.items.filter((item) => !selected.has(item.id))};
        });
        if (!found) throw new Error('Lista não encontrada.');
        return {lists: next};
    });
}

export async function repeatGroceryList({accountId, pantryId, listId, name, plannedDate, location, market}) {
    const normalizedPlannedDate = normalizePlannedDate(plannedDate);
    return mutateScope(accountId, pantryId, (lists) => {
        const source = lists.find((list) => list.id === listId);
        if (!source) throw new Error('Lista não encontrada.');
        if (source.status !== 'finished') throw new Error('Conclua a lista antes de repeti-la.');
        const cleanName = name?.trim() || source.name;
        if (cleanName.length > 100) throw new Error('O nome da lista deve ter até 100 caracteres.');
        const repeated = {
            ...source,
            id: makeId(),
            name: cleanName,
            plannedDate: normalizedPlannedDate,
            location: market ? normalizeMarketLocation(market.cep) : location === undefined ? source.location ?? null : location ? normalizeMarketLocation(location) : null,
            marketId: market ? market.id ?? null : location === undefined ? source.marketId ?? null : null,
            market: market ?? null,
            status: 'active',
            createdAt: new Date().toISOString(),
            finishedAt: undefined,
            items: source.items.map((item) => ({...item, id: makeId(), checked: false}))
        };
        return {lists: [...lists, repeated], result: repeated};
    });
}

export async function deleteGroceryList({accountId, pantryId, listId}) {
    await mutateScope(accountId, pantryId, (lists) => {
        const target = lists.find((list) => list.id === listId);
        if (!target) throw new Error('Lista não encontrada.');
        if (target.status === 'finished') throw new Error('Listas concluídas permanecem no histórico.');
        return {lists: lists.filter((list) => list.id !== listId)};
    });
}

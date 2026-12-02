import {normalizeCep} from '../domain/locationValidation';
import {COLOR_OPTIONS} from '../constants/colorOptions';
import {clearPantryProductViewPreferences} from './pantryProductViewPreferenceService';
import {clearGroceryListViewPreferences} from './groceryListViewPreferenceService';
import {listProducts} from './productService';
import {readActiveGroceryListCount} from './groceryListCountService';
import * as pantryApi from './pantryApi';

import {
    deletePantryById, listPantriesByAccountId, syncRemotePantries, upsertRemotePantry,
} from '../repositories/pantryRepository';

let pendingPantryOperation = Promise.resolve();

function enqueuePantryOperation(operation) {
    const queued = pendingPantryOperation.then(operation);
    pendingPantryOperation = queued.catch(() => {
    });
    return queued;
}

function invalidApiResponse() {
    return new Error('INVALID_API_RESPONSE');
}

function validateColorCatalog(value) {
    if (!Array.isArray(value) || !value.length) throw invalidApiResponse();

    const colorsById = new Map();
    const idsByHex = new Map();
    for (const color of value) {
        if (!color || !Number.isInteger(color.id) || color.id <= 0 ||
            typeof color.hexCode !== 'string' || !/^#[0-9a-f]{6}$/i.test(color.hexCode.trim()) ||
            colorsById.has(color.id)) {
            throw invalidApiResponse();
        }
        const hexCode = color.hexCode.trim().toUpperCase();
        if (idsByHex.has(hexCode)) throw invalidApiResponse();
        const normalizedColor = {...color, hexCode};
        colorsById.set(color.id, normalizedColor);
        idsByHex.set(hexCode, color.id);
    }
    return {colorsById, idsByHex};
}

function remotePantry(value, accountId, colorsById, expectedId) {
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
        !Object.prototype.hasOwnProperty.call(value, 'id') ||
        !Object.prototype.hasOwnProperty.call(value, 'title') ||
        !Object.prototype.hasOwnProperty.call(value, 'cep') ||
        !Object.prototype.hasOwnProperty.call(value, 'color') ||
        typeof value.id !== 'string' || !value.id.trim() || value.id !== value.id.trim() ||
        typeof value.title !== 'string' || !value.title.trim() || value.title.trim().length > 150 ||
        !Number.isInteger(value.color) || !colorsById.has(value.color) ||
        !COLOR_OPTIONS.some((color) => color.toUpperCase() === colorsById.get(value.color).hexCode) ||
        (expectedId !== undefined && value.id !== expectedId)) {
        throw invalidApiResponse();
    }

    let location;
    try {
        location = normalizeCep(value.cep);
    } catch {
        throw invalidApiResponse();
    }

    return {
        id: value.id,
        accountId,
        name: value.title.trim(),
        location,
        color: colorsById.get(value.color).hexCode,
    };
}

function remotePantryList(value, accountId, colorsById) {
    if (!Array.isArray(value)) throw invalidApiResponse();
    const pantries = value.map((pantry) => remotePantry(pantry, accountId, colorsById));
    if (new Set(pantries.map((pantry) => pantry.id)).size !== pantries.length) throw invalidApiResponse();
    return pantries;
}

function normalizedPantryDraft({accountId, color, name, location, locationName, pantryId}, requirePantryId = false) {
    const normalizedName = name?.trim();
    if (!accountId || (requirePantryId && !pantryId)) {
        throw new Error(requirePantryId ? 'INVALID_PANTRY' : 'UNAUTHENTICATED');
    }
    if (!normalizedName || normalizedName.length > 150) throw new Error('INVALID_PANTRY_NAME');
    if (!COLOR_OPTIONS.some((option) => option.toLowerCase() === String(color).trim().toLowerCase())) {
        throw new Error('INVALID_PANTRY_COLOR');
    }

    let normalizedLocation;
    try {
        normalizedLocation = normalizeCep(location);
    } catch {
        const error = new Error('Escolha um endereço válido da lista do Google Maps.');
        error.fields = {location: error.message};
        throw error;
    }

    return {
        accountId,
        color: String(color).trim().toUpperCase(),
        location: normalizedLocation,
        locationName: normalizedLocation ? locationName?.trim() || null : null,
        name: normalizedName,
        ...(pantryId === undefined ? {} : {pantryId}),
    };
}

function selectedColorId(color, idsByHex) {
    const colorId = idsByHex.get(color.toUpperCase());
    if (!colorId) throw new Error('INVALID_PANTRY_COLOR');
    return colorId;
}

async function enrichedRemotePantries(accountId, pantries, {includeProductCounts = true, includeShoppingListCounts = false} = {}) {
    const cachedPantries = await listPantriesByAccountId(accountId);
    const cachedById = new Map(cachedPantries.map((pantry) => [pantry.id, pantry]));
    return Promise.all(pantries.map(async (pantry) => {
        const cached = cachedById.get(pantry.id);
        const [productCount, listCount] = await Promise.all([
            includeProductCounts ? listProducts(accountId, pantry.id).then(products => products.length) : null,
            includeShoppingListCounts ? readActiveGroceryListCount(accountId, pantry.id).catch(error => {
                if (['UNAUTHENTICATED', 'ACCOUNT_MISMATCH'].includes(error?.message) || error?.status === 401) throw error;
                return null;
            }) : null,
        ]);
        return {
            ...pantry,
            locationName: cached?.location === pantry.location ? cached.locationName ?? null : null,
            ...(includeProductCounts ? {productCount} : {}),
            shoppingListCount: includeShoppingListCounts ? listCount : cached?.shoppingListCount ?? 0,
            ...(includeShoppingListCounts && listCount === null ? {shoppingListCountUnavailable: true} : {}),
        };
    }));
}

function localSyncError(cause, remoteCommitted = false) {
    const error = new Error('PANTRY_LOCAL_SYNC_FAILED');
    error.cause = cause;
    error.remoteCommitted = remoteCommitted;
    return error;
}

function remoteOutcomeUnknown(cause) {
    const error = new Error('PANTRY_REMOTE_OUTCOME_UNKNOWN');
    error.cause = cause;
    return error;
}

async function mutateRemote(operation) {
    try {
        return await operation();
    } catch (error) {
        if (error?.message === 'INVALID_API_RESPONSE') throw localSyncError(error, true);
        if (error?.message === 'API_REQUEST_FAILED' && error.status >= 500) throw remoteOutcomeUnknown(error);
        if (['ACCOUNT_MISMATCH', 'API_NOT_CONFIGURED', 'API_REQUEST_FAILED', 'UNAUTHENTICATED'].includes(error?.message)) {
            throw error;
        }
        throw remoteOutcomeUnknown(error);
    }
}

async function cacheCommittedPantry(accountId, pantry) {
    try {
        await upsertRemotePantry({accountId, pantry});
        return (await enrichedRemotePantries(accountId, [pantry]))[0];
    } catch (error) {
        throw localSyncError(error, true);
    }
}

export function listPantries(accountId, {includeProductCounts = true, onPantriesReady} = {}) {
    return enqueuePantryOperation(async () => {
        if (!accountId) return [];

        const [rawPantries, rawColors] = await Promise.all([
            pantryApi.listPantries(accountId), pantryApi.listColors(accountId),
        ]);
        const {colorsById} = validateColorCatalog(rawColors);
        const pantries = remotePantryList(rawPantries, accountId, colorsById);
        try {
            await syncRemotePantries({accountId, pantries});
            if (includeProductCounts && onPantriesReady) {
                const initial = await enrichedRemotePantries(accountId, pantries, {includeProductCounts: false});
                onPantriesReady(initial.map(pantry => ({...pantry, productCount: null, shoppingListCount: null})));
            }
            return await enrichedRemotePantries(accountId, pantries, {includeProductCounts, includeShoppingListCounts: includeProductCounts});
        } catch (error) {
            throw localSyncError(error);
        }
    });
}

export function createPantry(input) {
    return enqueuePantryOperation(async () => {
        const draft = normalizedPantryDraft(input);
        const {colorsById, idsByHex} = validateColorCatalog(await pantryApi.listColors(draft.accountId));
        const colorId = selectedColorId(draft.color, idsByHex);
        const response = await mutateRemote(() => pantryApi.createPantry({
            accountId: draft.accountId,
            cep: draft.location,
            color: colorId,
            title: draft.name,
        }));
        let pantry;
        try {
            pantry = remotePantry(response, draft.accountId, colorsById);
        } catch (error) {
            throw localSyncError(error, true);
        }
        pantry.locationName = pantry.location === draft.location ? draft.locationName : null;
        return cacheCommittedPantry(draft.accountId, pantry);
    });
}

export function updatePantry(input) {
    return enqueuePantryOperation(async () => {
        const draft = normalizedPantryDraft(input, true);
        const {colorsById, idsByHex} = validateColorCatalog(await pantryApi.listColors(draft.accountId));
        const colorId = selectedColorId(draft.color, idsByHex);
        const response = await mutateRemote(() => pantryApi.updatePantry({
            accountId: draft.accountId,
            pantryId: draft.pantryId,
            cep: draft.location,
            color: colorId,
            title: draft.name,
        }));
        let pantry;
        try {
            pantry = remotePantry(response, draft.accountId, colorsById, draft.pantryId);
        } catch (error) {
            throw localSyncError(error, true);
        }
        pantry.locationName = pantry.location === draft.location ? draft.locationName : null;
        return cacheCommittedPantry(draft.accountId, pantry);
    });
}

export function deletePantry({accountId, pantryId}) {
    return enqueuePantryOperation(async () => {
        if (!accountId || !pantryId) throw new Error('INVALID_PANTRY');
        await mutateRemote(() => pantryApi.deletePantry({accountId, pantryId}));
        try {
            await deletePantryById({accountId, pantryId});
        } catch (error) {
            throw localSyncError(error, true);
        }
        await Promise.allSettled([
            clearPantryProductViewPreferences(accountId, pantryId),
            clearGroceryListViewPreferences(accountId, pantryId),
        ]);
    });
}

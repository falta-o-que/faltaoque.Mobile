import * as Crypto from 'expo-crypto';
import {normalizeProduct} from '../domain/productValidation';
import {normalizeCep} from '../domain/locationValidation';
import {
    assertFiscalNoteUnused as assertFiscalNoteUnusedInPantry,
    createProductWithPurchase,
    deleteProduct as removeProduct,
    listProductOccurrences as listRawProductOccurrences,
    listProductsByPantry,
    readInventoryByPantry,
    updateProduct as saveProduct,
    updateProductQuantity as saveProductQuantity,
} from '../repositories/remoteProductRepository';
import {
    PANTRY_BRAND_GROUPING, getPantryProductViewPreferences, savePantryProductBrandGrouping, savePromptedDuplicateCount,
} from './pantryProductViewPreferenceService';

export {PANTRY_BRAND_GROUPING};

export async function getProductInventory(accountId, pantryId, options = {}) {
    const preferences = options.brandGroupingByPresentation ?? (await getPantryProductViewPreferences(accountId, pantryId)).brandGroupingByPresentation;
    return readInventoryByPantry(accountId, pantryId, {...options, brandGroupingByPresentation: preferences});
}

export async function listProducts(accountId, pantryId, options = {}) {
    const preferences = options.brandGroupingByPresentation ?? (await getPantryProductViewPreferences(accountId, pantryId)).brandGroupingByPresentation;
    return listProductsByPantry(accountId, pantryId, {brandGroupingByPresentation: preferences});
}

export function listProductOccurrences(accountId, pantryId) {
    return listRawProductOccurrences(accountId, pantryId);
}

export function assertFiscalNoteUnused({accountId, pantryId, qrCodeId}) {
    return assertFiscalNoteUnusedInPantry({accountId, pantryId, qrCodeId});
}

export function getProductViewPreferences(accountId, pantryId) {
    return getPantryProductViewPreferences(accountId, pantryId);
}

export function setProductBrandGrouping(accountId, pantryId, presentationKey, value) {
    return savePantryProductBrandGrouping(accountId, pantryId, presentationKey, value);
}

export function saveProductDuplicatePromptCount(accountId, pantryId, duplicateKey, count) {
    return savePromptedDuplicateCount(accountId, pantryId, duplicateKey, count);
}

export async function addProduct({accountId, pantryId, location, market, ...draft}) {
    if (!accountId) throw new Error('Entre na sua conta para adicionar produtos.');
    const values = normalizeProduct(draft);
    let normalizedLocation;
    try {
        normalizedLocation = normalizeCep(location);
    } catch {
        const error = new Error('Escolha um mercado válido da lista de sugestões.');
        error.fields = {location: error.message};
        throw error;
    }
    const now = new Date();
    const createdAt = now.toISOString();
    const product = {...values, id: Crypto.randomUUID(), accountId, pantryId, createdAt};
    const purchase = {
        id: Crypto.randomUUID(),
        accountId,
        pantryId,
        source: 'manual',
        market,
        purchasedAt: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`,
        location: normalizedLocation,
        totalPrice: values.totalPrice,
        items: [{...values, productId: product.id}],
    };
    return createProductWithPurchase(product, purchase);
}

export async function updateProductQuantity({accountId, pantryId, productId, productIds, quantity, previousQuantity}) {
    const requestedIds = Array.isArray(productIds) && productIds.length ? productIds : [productId];
    if (!accountId || !pantryId || requestedIds.some((id) => !id) || !Number.isSafeInteger(quantity) || quantity < 0) {
        throw new Error('INVALID_PRODUCT_QUANTITY');
    }
    return saveProductQuantity({accountId, pantryId, productId, productIds: requestedIds, quantity, previousQuantity});
}

export async function updateProduct({accountId, pantryId, productId, ...draft}) {
    if (!accountId || !pantryId || !productId) throw new Error('INVALID_PRODUCT');
    const existing = (await listRawProductOccurrences(accountId, pantryId)).find((product) => product.id === productId);
    if (!existing) throw new Error('INVALID_PRODUCT');
    const values = normalizeProduct(draft, {allowZero: true, existingExpirationDate: existing.expirationDate});
    values.expectedExpirationDate = existing.expirationDate;
    values.expectedQuantity = draft.expectedQuantity ?? existing.quantity;
    return saveProduct({accountId, pantryId, productId, values});
}

export async function deleteProduct({accountId, pantryId, productId}) {
    if (!accountId || !pantryId || !productId) throw new Error('INVALID_PRODUCT');
    return removeProduct({accountId, pantryId, productId});
}

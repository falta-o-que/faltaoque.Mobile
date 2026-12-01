import * as local from './productRepository';
import {syncRemoteInventory, assertInventorySession, createRemotePurchase, editRemoteProduct, removeRemoteProduct, adjustRemoteStock} from '../services/remoteInventoryService';

export async function readInventoryByPantry(accountId, pantryId, {refresh = true, ...options} = {}) {
    // Reuse the projection only after a confirmed sync/mutation or a local display preference change.
    if (refresh) await syncRemoteInventory(accountId, pantryId);
    else await assertInventorySession(accountId);
    const inventory = await local.readInventoryByPantry(accountId, pantryId, options);
    await assertInventorySession(accountId);
    return inventory;
}

export async function listProductOccurrences(accountId, pantryId) {
    await syncRemoteInventory(accountId, pantryId);
    return local.listProductOccurrences(accountId, pantryId);
}
export async function listProductsByPantry(accountId, pantryId, options) {
    await syncRemoteInventory(accountId, pantryId);
    return local.listProductsByPantry(accountId, pantryId, options);
}
export async function assertFiscalNoteUnused(input) {
    await syncRemoteInventory(input.accountId, input.pantryId);
    return local.assertFiscalNoteUnused(input);
}
export async function createProductWithPurchase(product, purchase) {
    const response = await createRemotePurchase({...purchase, title: purchase.title ?? 'Compra manual', products: [product]});
    return (await local.listProductOccurrences(product.accountId, product.pantryId)).find(row => row.id === response.items[0].id);
}
export const updateProductQuantity = (input) => adjustRemoteStock({...input, productIds: input.productIds ?? [input.productId]});
export async function updateProduct(input) {
    await editRemoteProduct(input);
    return (await local.listProductOccurrences(input.accountId, input.pantryId)).find(row => row.id === input.productId);
}
export const deleteProduct = removeRemoteProduct;
export async function importFiscalPurchase({accountId, pantryId, products, purchase, qrCodeId}) {
    return createRemotePurchase({...purchase, accountId, pantryId, products, qrCodeId, fiscalTotal: purchase.totalPrice,
        title: purchase.title ?? 'Nota fiscal'});
}

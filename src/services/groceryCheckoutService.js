import {normalizeDateOnly} from '../domain/dateValidation';
import {PRODUCT_CATEGORIES, PRODUCT_UNITS} from '../domain/productValidation';
import {arePresentationsCompatible} from '../domain/groceryCheckoutReconciliation';
import {isDisposableBagFiscalItem} from '../domain/fiscalItems';
import {findOrCreateLocalMarket} from '../repositories/marketRepository';
import {updateDatabase} from '../storage/localDatabase';
import {listGroceryLists} from './groceryListService';
import {createRemotePurchase} from './remoteInventoryService';

const pendingCheckouts = new Set();
const decimal = (value) => {
    const text = String(value ?? '').trim().replace(',', '.');
    return /^\d+(?:\.\d+)?$/.test(text) ? Number(text) : NaN;
};
const localToday = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};
const parsePurchaseDate = (value) => {
    const date = normalizeDateOnly(String(value ?? '').slice(0, 10));
    if (!date || date > localToday()) throw new Error('CHECKOUT_DATE_INVALID');
    return date;
};

function normalizeCheckoutItem(item, listItemsById) {
    const name = String(item.name ?? '').trim();
    const brand = String(item.brand ?? '').trim() || null;
    const quantity = decimal(item.quantity);
    const contentText = String(item.contentValue ?? '').trim();
    const contentValue = contentText ? decimal(contentText) : null;
    const unit = contentValue == null ? null : item.unit;
    const enteredPrice = decimal(item.priceInput);
    const totalPrice = item.priceMode === 'unit' ? Math.round(enteredPrice * quantity * 100) / 100 : enteredPrice;
    if (!name || name.length > 100 || (brand && brand.length > 100)) throw new Error('CHECKOUT_ITEM_IDENTITY_INVALID');
    if (!Number.isSafeInteger(quantity) || quantity < 1) throw new Error('CHECKOUT_ITEM_QUANTITY_INVALID');
    if (contentValue != null && (!Number.isFinite(contentValue) || contentValue <= 0 || !PRODUCT_UNITS.includes(unit))) {
        throw new Error('CHECKOUT_ITEM_MEASURE_INVALID');
    }
    if (!Number.isFinite(totalPrice) || totalPrice <= 0) throw new Error('CHECKOUT_ITEM_PRICE_INVALID');
    if (!PRODUCT_CATEGORIES.includes(item.category)) throw new Error('CHECKOUT_ITEM_CATEGORY_INVALID');
    if (item.listItemId && !listItemsById.has(item.listItemId)) throw new Error('CHECKOUT_ITEM_LINK_INVALID');
    if (item.listItemId && !arePresentationsCompatible(listItemsById.get(item.listItemId), {
        weight: contentValue, unit
    })) {
        throw new Error('CHECKOUT_ITEM_PRESENTATION_INVALID');
    }
    if ((item.needsReview || item.requiresReview) && !item.reviewed) throw new Error('CHECKOUT_ITEM_REVIEW_REQUIRED');
    if (item.categoryConflict && !item.categoryResolved) throw new Error('CHECKOUT_CATEGORY_CONFLICT');
    if (item.categoryConflict && ![item.categoryConflict.listCategory, item.categoryConflict.pantryCategory].includes(item.category)) {
        throw new Error('CHECKOUT_CATEGORY_CONFLICT');
    }
    return {name, brand, quantity, contentValue, unit, totalPrice, category: item.category};
}

export async function finalizeGroceryCheckout(input) {
    const key = JSON.stringify([input.accountId, input.pantryId, input.listId]);
    if (pendingCheckouts.has(key)) throw new Error('CHECKOUT_LIST_INACTIVE');
    pendingCheckouts.add(key);
    try { return await finalize(input); } finally { pendingCheckouts.delete(key); }
}

async function finalize({
                                                  accountId,
                                                  pantryId,
                                                  listId,
                                                  mode,
                                                  dateValue,
                                                  purchase,
                                                  market,
                                                  marketQuery,
                                                  items
                                              }) {
    if (!accountId || !pantryId || !listId) throw new Error('CHECKOUT_LIST_UNAVAILABLE');
    const lists = await listGroceryLists(accountId, pantryId);
    const list = lists.find((entry) => entry.id === listId);
    if (!list || list.status !== 'active') throw new Error('CHECKOUT_LIST_INACTIVE');
    if (!list.items.length) throw new Error('EMPTY_GROCERY_LIST');
    if (marketQuery?.trim() && !market) throw new Error('CHECKOUT_MARKET_INVALID');
    if (mode === 'nfce' && (!purchase?.qrCodeId || String(purchase.qrCodeId).length > 44 || !purchase?.purchasedAt || !Number.isFinite(decimal(purchase?.totalAmount)) || decimal(purchase.totalAmount) <= 0)) {
        throw new Error('CHECKOUT_RECEIPT_INVALID');
    }
    const date = parsePurchaseDate(mode === 'nfce' ? purchase.purchasedAt : dateValue);
    if (mode === 'nfce' && parsePurchaseDate(dateValue) !== date) throw new Error('CHECKOUT_RECEIPT_DATE_CHANGED');
    const listItemsById = new Map(list.items.map((item) => [item.id, item]));
    const checkoutItems = (items ?? []).filter((item) => !(mode === 'nfce' && isDisposableBagFiscalItem(item.sourceDescription)));
    if (mode === 'nfce') {
        const linkedListItemIds = checkoutItems.filter((item) => item.sourceDescription && item.listItemId)
            .map((item) => item.listItemId);
        if (new Set(linkedListItemIds).size !== linkedListItemIds.length) {
            throw new Error('CHECKOUT_DUPLICATE_LINK');
        }
    }
    if (checkoutItems.some((item) => (item.needsReview || item.requiresReview) && !item.reviewed)) {
        throw new Error('CHECKOUT_REVIEW_REQUIRED');
    }
    const products = checkoutItems.filter((item) => item.included).map((item) => normalizeCheckoutItem(item, listItemsById));
    const response = products.length || mode === 'nfce' ? await createRemotePurchase({
        accountId, pantryId, title: list.name, purchasedAt: date, market,
        products, qrCodeId: mode === 'nfce' ? purchase.qrCodeId : null,
        fiscalTotal: mode === 'nfce' ? decimal(purchase.totalAmount) : null,
    }) : null;
    try { await updateDatabase((database, localMetadata) => {
        if (!database.users_pantries.some((row) => row.user_id === accountId && row.pantry_id === pantryId)) {
            throw new Error('PANTRY_UNAVAILABLE');
        }
        const storedList = database.grocery_lists.find((row) => row.id === listId && row.pantry_id === pantryId);
        if (!storedList || !storedList.is_active) throw new Error('CHECKOUT_LIST_ALREADY_FINISHED');
        if (!database.grocery_list_products.some((item) => item.grocery_list_id === listId)) {
            throw new Error('EMPTY_GROCERY_LIST');
        }
        const resolved = findOrCreateLocalMarket(database.markets, market ?? null);
        localMetadata.listCheckout[listId] = {purchaseId: response?.purchase.id ?? null, finishedAt: date};
        return {
            ...database,
            markets: resolved.markets,
            grocery_lists: database.grocery_lists.map((row) => row.id === listId ? {
                ...row, market_id: resolved.marketId, location: market?.cep ?? null, is_active: false,
            } : row),
        };
    }); } catch (cause) {
        if (!response) throw cause;
        const error = new Error('PRODUCT_REMOTE_COMMITTED');
        error.remoteCommitted = true;
        error.cause = cause;
        throw error;
    }
}

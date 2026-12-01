import {requestAuthenticated as request} from './pantryApi';

const id = encodeURIComponent;
export const listCategories = (accountId) => request('/categories', {accountId});
export const listPurchases = (accountId, pantryId) => request(`/purchases/pantry/${id(pantryId)}`, {accountId});
export const listPurchaseProducts = (accountId, purchaseId) => request(`/purchases/${id(purchaseId)}/products`, {accountId});
export const getLocation = (accountId, locationId) => request(`/locations/${id(locationId)}`, {accountId});
export const createLocation = (accountId, body) => request('/locations', {accountId, method: 'POST', body});
export const createPurchase = (accountId, pantryId, body) => request(`/pantries/${id(pantryId)}/purchases/with-items`, {accountId, method: 'POST', body});
export const updateProduct = (accountId, productId, body) => request(`/products/${id(productId)}`, {accountId, method: 'PUT', body});
export const deleteProduct = (accountId, productId) => request(`/products/${id(productId)}`, {accountId, method: 'DELETE'});
export const adjustStock = (accountId, pantryId, body) => request(`/pantries/${id(pantryId)}/products/stock`, {accountId, method: 'PATCH', body});

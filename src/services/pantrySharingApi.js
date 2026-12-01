import { requestAuthenticated as request } from './pantryApi';
const path = id => '/pantries/' + encodeURIComponent(id) + '/sharing';
export const read = (accountId, pantryId) => request(path(pantryId), {
  accountId
});
export const invite = (accountId, pantryId) => request(path(pantryId) + '/invite', {
  accountId,
  method: 'POST'
});
export const revoke = (accountId, pantryId) => request(path(pantryId) + '/invite', {
  accountId,
  method: 'DELETE'
});
export const remove = (accountId, pantryId, userId) => request(path(pantryId) + '/members/' + encodeURIComponent(userId), {
  accountId,
  method: 'DELETE'
});
export const join = (accountId, code) => request('/pantries-invites/join/' + encodeURIComponent(code), {
  accountId,
  method: 'POST'
});

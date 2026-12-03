import { requestAuthenticated as request } from './pantryApi';
const scope = p => '/pantries/' + encodeURIComponent(p) + '/grocery-documents';
export const read = (accountId, p) => request(scope(p), {
  accountId
});
export const save = (accountId, p, id, body) => request(scope(p) + (id ? '/' + encodeURIComponent(id) : ''), {
  accountId,
  method: id ? 'PUT' : 'POST',
  body
});
export const remove = (accountId, p, id, revision) => request(scope(p) + '/' + encodeURIComponent(id) + '?revision=' + encodeURIComponent(revision), {
  accountId,
  method: 'DELETE'
});
export const complete = (accountId, p, id, body) => request('/pantries/' + encodeURIComponent(p) + '/grocery-lists/' + encodeURIComponent(id) + '/complete', {
  accountId,
  method: 'POST',
  body
});

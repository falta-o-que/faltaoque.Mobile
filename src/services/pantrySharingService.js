import * as api from './pantrySharingApi';
import { getSession } from '../repositories/sessionRepository';
import { listPantries } from './pantryService';
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const invalid = () => new Error('INVALID_API_RESPONSE');
const validId = value => typeof value === 'string' && value.trim() === value && value.length > 0;
async function session(accountId) {
  const current = await getSession();
  if (!accountId || !current?.token) throw new Error('UNAUTHENTICATED');
  if (current.account?.id !== accountId) throw new Error('ACCOUNT_MISMATCH');
}
function invite(value) {
  if (value == null) return null;
  if (!validId(value.id) || !uuid.test(value.shareInvite) || value.isActive !== true || typeof value.expiresAt !== 'string' || !Number.isFinite(Date.parse(value.expiresAt))) throw invalid();
  return value;
}
async function write(accountId, operation) {
  await session(accountId);
  try {
    const result = await operation();
    await session(accountId);
    return result;
  } catch (cause) {
    if (cause.status && cause.status < 500) throw cause;
    if (['UNAUTHENTICATED', 'ACCOUNT_MISMATCH', 'API_NOT_CONFIGURED'].includes(cause.message)) throw cause;
    const error = new Error('SHARING_OUTCOME_UNKNOWN');
    error.cause = cause;
    throw error;
  }
}
export async function readSharing(accountId, pantryId) {
  await session(accountId);
  const result = await api.read(accountId, pantryId);
  if (!Array.isArray(result?.members) || !result.members.length) throw invalid();
  const ids = new Set();
  for (const member of result.members) {
    if (!validId(member?.id) || ids.has(member.id) || typeof member.name !== 'string' || !member.name.trim() || !/^#[a-f0-9]{6}$/i.test(member.avatarColor)) throw invalid();
    ids.add(member.id);
  }
  if (!ids.has(accountId)) throw invalid();
  const value = {
    members: result.members,
    invite: invite(result.invite)
  };
  await session(accountId);
  return value;
}
export async function createSharingInvite(accountId, pantryId) {
  const raw = await write(accountId, () => api.invite(accountId, pantryId));
  try {
    if (raw == null) throw invalid();
    return invite(raw);
  } catch (cause) {
    const error = new Error('SHARING_COMMITTED');
    error.remoteCommitted = true;
    error.cause = cause;
    throw error;
  }
}
export const revokeSharingInvite = (accountId, pantryId) => write(accountId, () => api.revoke(accountId, pantryId));
export async function removeSharingMember(accountId, pantryId, userId) {
  await write(accountId, () => api.remove(accountId, pantryId, userId));
  if (userId === accountId) {
    try {
      await listPantries(accountId, {
        includeProductCounts: false
      });
    } catch (cause) {
      const error = new Error('SHARING_COMMITTED');
      error.remoteCommitted = true;
      error.cause = cause;
      throw error;
    }
  }
}
export function parseInviteCode(text) {
  const value = String(text ?? '').trim();
  if (!uuid.test(value)) throw new Error('SHARING_INVALID_CODE');
  return value.toLowerCase();
}
export async function joinSharingInvite(accountId, text) {
  const code = parseInviteCode(text);
  const result = await write(accountId, () => api.join(accountId, code));
  if (!validId(result?.id)) {
    const error = new Error('SHARING_COMMITTED');
    error.remoteCommitted = true;
    throw error;
  }
  try {
    const pantries = await listPantries(accountId, {
      includeProductCounts: false
    });
    const pantry = pantries.find(p => p.id === result.id);
    if (!pantry) throw invalid();
    await session(accountId);
    return pantry;
  } catch (cause) {
    const error = new Error('SHARING_COMMITTED');
    error.remoteCommitted = true;
    error.cause = cause;
    throw error;
  }
}

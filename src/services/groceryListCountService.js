import {read} from './groceryApi';
import {assertInventorySession} from './remoteInventoryService';

export async function readActiveGroceryListCount(accountId, pantryId) {
    await assertInventorySession(accountId);
    const documents = await read(accountId, pantryId);
    if (!Array.isArray(documents)) throw new Error('INVALID_API_RESPONSE');
    const ids = new Set();
    let count = 0;
    for (const document of documents) {
        const list = document?.list;
        if (!list || typeof list.id !== 'string' || !list.id.trim() || list.id !== list.id.trim() ||
            ids.has(list.id) || list.pantry !== pantryId || typeof list.isActive !== 'boolean') throw new Error('INVALID_API_RESPONSE');
        ids.add(list.id);
        if (list.isActive) count++;
    }
    await assertInventorySession(accountId);
    return count;
}

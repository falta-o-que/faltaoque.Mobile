const assert = require('node:assert/strict');
const {createHarness, seed} = require('./local-test-harness.cjs');

async function main() {
    let inventoryReads = 0, listReads = 0, fail = false, account = 'a';
    const h = createHarness({mocks: {
        'src/services/remoteInventoryService': {
            syncRemoteInventory: async () => { inventoryReads++; },
            assertInventorySession: async id => { if (id !== account) throw new Error('ACCOUNT_MISMATCH'); },
        },
        'src/services/remoteGroceryService': {
            readRemoteLists: async (id, pantry) => {
                listReads++;
                if (fail) throw new Error('network');
                return [{id: 'l', accountId: id, pantryId: pantry, name: 'Lista', status: 'active', items: [], remoteRevision: 'v1'}];
            },
        },
    }});
    await seed(h);
    const service = h.load('src/services/groceryListService.js');
    assert.equal((await service.listGroceryLists('a', 'p'))[0].name, 'Lista');
    assert.equal(inventoryReads, 1);
    assert.equal((await service.listGroceryLists('a', 'p', {refreshInventory: false}))[0].id, 'l');
    assert.equal(inventoryReads, 1, 'pull refresh does not reload inventory history');
    assert.equal(listReads, 2, 'pull refresh queries lists again');
    const before = h.data.get('@faltaoque/database');
    fail = true;
    await assert.rejects(service.listGroceryLists('a', 'p', {refreshInventory: false}), /network/);
    assert.equal(h.data.get('@faltaoque/database'), before, 'failed refresh preserves cached data');
    account = 'b';
    await assert.rejects(service.listGroceryLists('a', 'p', {refreshInventory: false}), /ACCOUNT_MISMATCH/);
    console.log('grocery-list-refresh tests passed');
}
main().catch(error => { console.error(error); process.exitCode = 1; });

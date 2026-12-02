const assert = require('node:assert/strict');
const {createHarness} = require('./local-test-harness.cjs');

async function main() {
    let activeAccount = 'a';
    let documents = [];
    let onRead = () => {};
    const harness = createHarness({mocks: {
        'src/services/groceryApi': {read: async () => { onRead(); return documents; }},
        'src/services/remoteInventoryService': {assertInventorySession: async account => {
            if (account !== activeAccount) throw new Error('ACCOUNT_MISMATCH');
        }},
    }});
    const {readActiveGroceryListCount} = harness.load('src/services/groceryListCountService.js');
    const row = (id, isActive, pantry = 'p') => ({list: {id, isActive, pantry}});
    assert.equal(await readActiveGroceryListCount('a', 'p'), 0);
    documents = [row('one', true), row('two', false), row('three', true)];
    assert.equal(await readActiveGroceryListCount('a', 'p'), 2);
    for (const invalid of [[row('one', true), row('one', false)], [row('one', true, 'other')], [row('one', 'true')], null]) {
        documents = invalid;
        await assert.rejects(readActiveGroceryListCount('a', 'p'), /INVALID_API_RESPONSE/);
    }
    documents = [row('one', true)];
    activeAccount = 'b';
    await assert.rejects(readActiveGroceryListCount('a', 'p'), /ACCOUNT_MISMATCH/);
    activeAccount = 'a';
    onRead = () => { activeAccount = 'b'; };
    await assert.rejects(readActiveGroceryListCount('a', 'p'), /ACCOUNT_MISMATCH/, 'a response after account change must not be used');
    console.log('grocery-list-count tests passed');
}
main().catch(error => { console.error(error); process.exitCode = 1; });

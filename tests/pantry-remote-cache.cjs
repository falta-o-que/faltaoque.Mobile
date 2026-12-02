const assert = require('node:assert/strict');
const {createHarness} = require('./local-test-harness.cjs');

(async () => {
    const harness = createHarness();
    const repository = harness.load('src/repositories/pantryRepository.js');
    const databaseRepository = harness.load('src/storage/localDatabase.js');

    await repository.createPantry({
        id: 'remote-existing', accountId: 'account-a', name: 'Nome local', color: '#00F0FF',
        location: '01001000', locationName: 'Praça da Sé',
    });
    await repository.createPantry({
        id: 'absent-from-response', accountId: 'account-a', name: 'Somente local', color: '#75C1E0',
    });
    await repository.createPantry({
        id: 'other-account', accountId: 'account-b', name: 'Outra conta', color: '#1E2B5E',
    });
    await databaseRepository.updateDatabase((database) => ({
        ...database,
        users_pantries: [...database.users_pantries, {user_id: 'account-a', pantry_id: 'other-account'}],
        pantries_invites: [{id: 'invite-1', share_invite: 'code', created_at: '2026-01-01', expires_at: '2026-12-31'}],
        pantries: database.pantries.map((pantry) => pantry.id === 'remote-existing' ? {
            ...pantry, share_invite_id: 'invite-1',
        } : pantry),
        purchases: [{
            id: 'purchase-1', title: 'Compra', location: null, market_id: null, purchase_date: '2026-11-28',
            total_price: 10, total_products: 1, is_finished: true, finish_date: null, qr_code_id: null,
            pantry_id: 'remote-existing',
        }],
        pantry_products: [{
            id: 'product-1', name: 'Arroz', quantity: 1, current_quantity: 1, is_in_pantry: true,
            content_value: null, unit_of_measure: null, price: 10, brand: null, expiration_date: null,
            finish_date: null, is_deleted: false, purchase_id: 'purchase-1', category_id: 7,
        }],
        grocery_lists: [{
            id: 'list-1', name: 'Lista', date: '2026-11-28', location: null, market_id: null, suggestion: null,
            estimated_price: null, pantry_id: 'remote-existing', is_active: true,
        }],
        grocery_list_products: [{
            id: 'list-product-1', name: 'Feijão', quantity: 1, content_value: null, unit_of_measure: null,
            is_taken: false, grocery_list_id: 'list-1', category_id: 7,
        }],
    }));

    const beforeSync = await databaseRepository.readDatabase();
    const linkedData = {
        purchases: beforeSync.purchases,
        pantryProducts: beforeSync.pantry_products,
        groceryLists: beforeSync.grocery_lists,
        groceryListProducts: beforeSync.grocery_list_products,
    };

    await repository.syncRemotePantries({
        accountId: 'account-a',
        pantries: [{
            id: 'remote-existing', name: 'Nome remoto', color: '#FF0505', location: '01001000',
        }, {
            id: 'remote-new', name: 'Nova remota', color: '#FFB405', location: '01310100',
            locationName: 'Avenida Paulista',
        }],
    });
    await repository.syncRemotePantries({
        accountId: 'account-a',
        pantries: [{id: 'remote-existing', name: 'Nome remoto', color: '#FF0505', location: '01001000'}],
    });

    let database = await databaseRepository.readDatabase();
    const existing = database.pantries.find((pantry) => pantry.id === 'remote-existing');
    assert.equal(existing.title, 'Nome remoto', 'remote metadata should update the existing local row');
    assert.equal(existing.location_name, 'Praça da Sé', 'same CEP should retain the cached location name');
    assert.equal(existing.share_invite_id, 'invite-1', 'local fields on an existing remote ID should be preserved');
    assert.ok(database.pantries.some((pantry) => pantry.id === 'absent-from-response'), 'absence must not remove a local pantry');
    assert.ok(database.pantries.some((pantry) => pantry.id === 'other-account'), 'sync must not alter other accounts by absence');
    assert.deepEqual(database.purchases, linkedData.purchases, 'linked purchases must be preserved');
    assert.deepEqual(database.pantry_products, linkedData.pantryProducts, 'linked pantry products must be preserved');
    assert.deepEqual(database.grocery_lists, linkedData.groceryLists, 'linked grocery lists must be preserved');
    assert.deepEqual(database.grocery_list_products, linkedData.groceryListProducts, 'linked list products must be preserved');
    assert.equal(database.users_pantries.filter((row) => row.user_id === 'account-a' && row.pantry_id === 'remote-existing').length, 1, 'repeated sync must not duplicate membership');
    assert.ok(database.users_pantries.some((row) => row.user_id === 'account-a' && row.pantry_id === 'remote-new'), 'new remote pantry should be linked to the account');

    await repository.syncRemotePantries({
        accountId: 'account-a',
        pantries: [{id: 'remote-existing', name: 'Nome remoto', color: '#FF0505', location: '20040002'}],
    });
    database = await databaseRepository.readDatabase();
    assert.equal(database.pantries.find((pantry) => pantry.id === 'remote-existing').location_name, null, 'a changed CEP must not retain a stale location name');

    await repository.upsertRemotePantry({
        accountId: 'account-a',
        pantry: {
            id: 'remote-existing', name: 'Nome remoto', color: '#FF0505', location: '20040002',
            locationName: 'Centro',
        },
    });
    database = await databaseRepository.readDatabase();
    assert.equal(database.pantries.find((pantry) => pantry.id === 'remote-existing').location_name, 'Centro', 'an explicit location name should replace the cache');

    await repository.upsertRemotePantry({
        accountId: 'account-a',
        pantry: {
            id: 'remote-existing', name: 'Nome remoto', color: '#FF0505', location: '20040002',
            locationName: null,
        },
    });
    database = await databaseRepository.readDatabase();
    assert.equal(database.pantries.find((pantry) => pantry.id === 'remote-existing').location_name, null, 'an explicit null location name should clear the cache');

    await repository.upsertRemotePantry({
        accountId: 'account-a',
        pantry: {id: 'other-account', name: 'Compartilhada', color: '#1E2B5E', location: null},
    });
    database = await databaseRepository.readDatabase();
    assert.equal(database.pantries.find((pantry) => pantry.id === 'other-account').title, 'Compartilhada', 'an established shared membership should allow metadata refresh');
    assert.equal(database.users_pantries.filter((row) => row.pantry_id === 'other-account').length, 2, 'shared memberships should remain intact without duplication');

    await assert.rejects(repository.upsertRemotePantry({
        accountId: 'account-b',
        pantry: {
            id: 'remote-existing', name: 'Tentativa de compartilhamento', color: '#FF0505', location: null,
        },
    }), /PANTRY_LOCAL_OWNERSHIP_CONFLICT/, 'an existing pantry owned by another local account must not be exposed');
    database = await databaseRepository.readDatabase();
    assert.equal(database.pantries.find((pantry) => pantry.id === 'remote-existing').title, 'Nome remoto', 'ownership conflict must not partially update local metadata');
    assert.equal(database.users_pantries.some((row) => row.user_id === 'account-b' && row.pantry_id === 'remote-existing'), false, 'ownership conflict must not grant membership');

    console.log('pantry remote cache tests passed');
})().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});

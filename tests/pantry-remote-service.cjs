const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {transformSync} = require('@babel/core');

const accountId = 'account-1';
const colors = [
    {id: 1, name: 'Ciano', hexCode: '#00F0FF'},
    {id: 12, name: 'Verde', hexCode: '#00DD00'},
];
const calls = [];
const productsByPantry = new Map([['remote-1', [{id: 'one'}, {id: 'two'}]]]);
let inventoryReadCount = 0;
let inventoryGate = null;
let remoteListCount = 1;
let listCountFailure = null;
let cached = [
    {
        id: 'remote-1', accountId, name: 'Nome anterior', location: '01001000',
        locationName: 'Praça da Sé', color: '#00F0FF', shoppingListCount: 3,
    },
    {
        id: 'legacy-local', accountId, name: 'Somente local', location: null,
        locationName: null, color: '#00F0FF', shoppingListCount: 1,
    },
];
let failUpsert = false;
let listPantriesImpl = async () => [{id: 'remote-1', title: 'Casa', cep: '01001000', color: 12}];
let createPantryImpl = async ({title, cep, color}) => ({id: 'remote-created', title, cep, color});
let updatePantryImpl = async ({pantryId, title, cep, color}) => ({id: pantryId, title, cep, color});
let deletePantryImpl = async () => null;

function cachePantry(pantry) {
    const index = cached.findIndex((item) => item.id === pantry.id && item.accountId === pantry.accountId);
    const previous = index >= 0 ? cached[index] : null;
    const hasLocationName = Object.prototype.hasOwnProperty.call(pantry, 'locationName');
    const next = {
        ...previous,
        ...pantry,
        locationName: !pantry.location ? null : hasLocationName ? pantry.locationName :
            previous?.location === pantry.location ? previous.locationName : null,
        shoppingListCount: previous?.shoppingListCount ?? 0,
    };
    if (index >= 0) cached[index] = next; else cached.push(next);
}

const pantryApi = {
    listColors: async () => {
        calls.push('api:colors');
        return colors;
    },
    listPantries: async () => {
        calls.push('api:list');
        return listPantriesImpl();
    },
    createPantry: async (input) => {
        calls.push('api:create');
        return createPantryImpl(input);
    },
    updatePantry: async (input) => {
        calls.push('api:update');
        return updatePantryImpl(input);
    },
    deletePantry: async (input) => {
        calls.push('api:delete');
        return deletePantryImpl(input);
    },
};

const pantryRepository = {
    listPantriesByAccountId: async (requestedAccountId) => cached
        .filter((pantry) => pantry.accountId === requestedAccountId)
        .map((pantry) => ({...pantry})),
    syncRemotePantries: async ({accountId: requestedAccountId, pantries}) => {
        calls.push('cache:sync');
        for (const pantry of pantries) cachePantry({...pantry, accountId: requestedAccountId});
    },
    upsertRemotePantry: async ({accountId: requestedAccountId, pantry}) => {
        calls.push('cache:upsert');
        if (failUpsert) throw new Error('cache unavailable');
        cachePantry({...pantry, accountId: requestedAccountId});
    },
    deletePantryById: async ({accountId: requestedAccountId, pantryId}) => {
        calls.push('cache:delete');
        cached = cached.filter((pantry) => pantry.accountId !== requestedAccountId || pantry.id !== pantryId);
    },
};

function normalizeCep(value) {
    const digits = String(value ?? '').replace(/\D/g, '');
    if (!digits) return null;
    if (digits.length !== 8) throw new Error('INVALID_CEP');
    return digits;
}

function loadService() {
    const source = fs.readFileSync(path.resolve(__dirname, '../src/services/pantryService.js'), 'utf8');
    const {code} = transformSync(source, {
        babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-modules-commonjs'],
    });
    const moduleObject = {exports: {}};
    const mocks = {
        '../domain/locationValidation': {normalizeCep},
        '../constants/colorOptions': {COLOR_OPTIONS: colors.map((color) => color.hexCode)},
        './pantryProductViewPreferenceService': {
            clearPantryProductViewPreferences: async () => calls.push('preferences:products'),
        },
        './groceryListViewPreferenceService': {
            clearGroceryListViewPreferences: async () => calls.push('preferences:lists'),
        },
        './productService': {
            listProducts: async (_accountId, pantryId) => {
                inventoryReadCount++;
                if (inventoryGate) await inventoryGate;
                return productsByPantry.get(pantryId) ?? [];
            },
        },
        './groceryListCountService': {readActiveGroceryListCount: async () => {
            if (listCountFailure) throw listCountFailure;
            return remoteListCount;
        }},
        './pantryApi': pantryApi,
        '../repositories/pantryRepository': pantryRepository,
    };
    new Function('require', 'module', 'exports', code)((name) => {
        if (mocks[name]) return mocks[name];
        throw new Error(`Unexpected import ${name}`);
    }, moduleObject, moduleObject.exports);
    return moduleObject.exports;
}

function resetCalls() {
    calls.length = 0;
}

function deferred() {
    let resolve;
    let reject;
    const promise = new Promise((resolvePromise, rejectPromise) => {
        resolve = resolvePromise;
        reject = rejectPromise;
    });
    return {promise, reject, resolve};
}

async function main() {
    const service = loadService();

    const listed = await service.listPantries(accountId);
    assert.deepEqual(listed, [{
        id: 'remote-1', accountId, name: 'Casa', location: '01001000', color: '#00DD00',
        locationName: 'Praça da Sé', productCount: 2, shoppingListCount: 1,
    }]);
    assert.equal(listed.some((pantry) => pantry.id === 'legacy-local'), false,
        'the service must return only pantries received from the API');
    assert.deepEqual(calls.slice(0, 2).sort(), ['api:colors', 'api:list']);
    assert.equal(calls.at(-1), 'cache:sync', 'remote cache synchronization must finish before returning');

    const countReads = inventoryReadCount;
    const metadataOnly = await service.listPantries(accountId, {includeProductCounts: false});
    assert.equal(metadataOnly[0].name, 'Casa');
    assert.equal(Object.hasOwn(metadataOnly[0], 'productCount'), false, 'metadata callers do not receive an unconfirmed count');
    assert.equal(inventoryReadCount, countReads, 'loading pantry metadata must not fetch every pantry inventory');

    const gate = deferred();
    inventoryGate = gate.promise;
    let initial;
    const progressive = service.listPantries(accountId, {onPantriesReady: (value) => { initial = value; }});
    for (let i = 0; i < 20 && !initial; i++) await new Promise(resolve => setImmediate(resolve));
    assert.equal(initial?.[0].name, 'Casa');
    assert.equal(initial?.[0].productCount, null, 'an unconfirmed count must not appear as zero');
    assert.equal(initial?.[0].shoppingListCount, null, 'the cached count must not be presented as current');
    gate.resolve();
    assert.equal((await progressive)[0].productCount, 2);
    inventoryGate = null;

    remoteListCount = 2;
    assert.equal((await service.listPantries(accountId))[0].shoppingListCount, 2, 'remote list changes appear without opening the list screen');
    listCountFailure = new Error('offline');
    const unavailable = (await service.listPantries(accountId))[0];
    assert.equal(unavailable.shoppingListCount, null);
    assert.equal(unavailable.shoppingListCountUnavailable, true, 'failed counts are not presented as zero');
    listCountFailure = null;

    const syncCount = calls.filter((call) => call === 'cache:sync').length;
    listPantriesImpl = async () => {
        throw new TypeError('network unavailable');
    };
    await assert.rejects(service.listPantries(accountId), /network unavailable/);
    assert.equal(calls.filter((call) => call === 'cache:sync').length, syncCount,
        'a network failure must not replace the cache with an empty list');
    assert.equal(cached.some((pantry) => pantry.id === 'remote-1'), true);

    listPantriesImpl = async () => [{id: 'incomplete', title: 'Sem CEP', color: 1}];
    await assert.rejects(service.listPantries(accountId), /INVALID_API_RESPONSE/);
    assert.equal(calls.filter((call) => call === 'cache:sync').length, syncCount,
        'an incomplete response must not be synchronized');

    resetCalls();
    const created = await service.createPantry({
        accountId, name: ' Nova casa ', color: '#00F0FF', location: '01310-100',
        locationName: ' Avenida Paulista ',
    });
    assert.equal(created.id, 'remote-created');
    assert.equal(created.locationName, 'Avenida Paulista');
    assert.deepEqual(cached.find((pantry) => pantry.id === 'remote-created').locationName, 'Avenida Paulista');
    assert.deepEqual(calls, ['api:colors', 'api:create', 'cache:upsert']);
    assert.equal(calls.includes('api:list'), false, 'POST must not be followed by an extra GET');

    resetCalls();
    const updated = await service.updatePantry({
        accountId, pantryId: 'remote-created', name: 'Casa atualizada', color: '#00DD00',
        location: '01310100', locationName: 'Paulista, 1000',
    });
    assert.equal(updated.name, 'Casa atualizada');
    assert.equal(updated.locationName, 'Paulista, 1000');
    assert.deepEqual(calls, ['api:colors', 'api:update', 'cache:upsert']);
    assert.equal(calls.includes('api:list'), false, 'PUT must not be followed by an extra GET');

    createPantryImpl = async () => ({id: 'committed-but-invalid'});
    await assert.rejects(service.createPantry({
        accountId, name: 'Inválida', color: '#00F0FF', location: null,
    }), (error) => {
        assert.equal(error.message, 'PANTRY_LOCAL_SYNC_FAILED');
        assert.equal(error.remoteCommitted, true);
        return true;
    });

    createPantryImpl = async () => {
        throw new TypeError('socket closed');
    };
    await assert.rejects(service.createPantry({
        accountId, name: 'Incerta', color: '#00F0FF', location: null,
    }), (error) => {
        assert.equal(error.message, 'PANTRY_REMOTE_OUTCOME_UNKNOWN');
        return true;
    });

    createPantryImpl = async ({title, cep, color}) => ({id: 'cache-failure', title, cep, color});
    failUpsert = true;
    await assert.rejects(service.createPantry({
        accountId, name: 'Remota', color: '#00F0FF', location: null,
    }), (error) => {
        assert.equal(error.message, 'PANTRY_LOCAL_SYNC_FAILED');
        assert.equal(error.remoteCommitted, true);
        return true;
    });
    failUpsert = false;

    resetCalls();
    await service.deletePantry({accountId, pantryId: 'remote-created'});
    assert.deepEqual(calls, [
        'api:delete', 'cache:delete', 'preferences:products', 'preferences:lists',
    ]);

    cached.push({
        id: 'must-remain', accountId, name: 'Não apagar', location: null, locationName: null,
        color: '#00F0FF', shoppingListCount: 0,
    });
    deletePantryImpl = async () => {
        const error = new Error('API_REQUEST_FAILED');
        error.status = 503;
        throw error;
    };
    await assert.rejects(service.deletePantry({accountId, pantryId: 'must-remain'}), (error) => {
        assert.equal(error.message, 'PANTRY_REMOTE_OUTCOME_UNKNOWN');
        assert.equal(error.cause.status, 503);
        return true;
    });
    assert.equal(cached.some((pantry) => pantry.id === 'must-remain'), true,
        'local deletion must not run when DELETE has an uncertain server outcome');
    deletePantryImpl = async () => {
        const error = new Error('API_REQUEST_FAILED');
        error.status = 404;
        throw error;
    };
    await assert.rejects(service.deletePantry({accountId, pantryId: 'must-remain'}), (error) => {
        assert.equal(error.message, 'API_REQUEST_FAILED');
        assert.equal(error.status, 404);
        return true;
    });
    deletePantryImpl = async () => null;

    resetCalls();
    const staleList = deferred();
    listPantriesImpl = () => staleList.promise;
    const listingPromise = service.listPantries(accountId);
    const creationPromise = service.createPantry({
        accountId, name: 'Depois da lista', color: '#00F0FF', location: null,
    });
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(calls.includes('api:create'), false,
        'a mutation must wait for an older listing and its cache synchronization');
    staleList.resolve([{id: 'remote-1', title: 'Lista antiga', cep: '01001000', color: 1}]);
    await listingPromise;
    await creationPromise;
    assert.ok(calls.indexOf('cache:sync') < calls.indexOf('api:create'));
    assert.ok(calls.indexOf('api:create') < calls.indexOf('cache:upsert'));

    console.log('pantry remote service tests passed');
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});

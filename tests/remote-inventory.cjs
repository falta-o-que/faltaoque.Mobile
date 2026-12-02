const assert = require('node:assert/strict');
const {createHarness, seed} = require('./local-test-harness.cjs');

async function main() {
    let session = {token: 'test-token', account: {id: 'a'}};
    let purchaseRows = [];
    let productRows = [];
    let calls = [];
    const readCalls = [];
    let malformed = false;
    let malformedStockResponse = false;
    let createFailure = null;
    let afterCreate = null;
    let locationGate = null;
    const locations = new Map();
    const categories = [{id: 42, name: 'Bebidas'}, {id: 93, name: 'Outros'}];
    const api = {
        listCategories: async () => { readCalls.push('categories'); return categories; },
        listPurchases: async (_, pantryId) => { readCalls.push('purchases'); return purchaseRows.filter(row => row.pantryId === pantryId); },
        listPurchaseProducts: async (_, purchaseId) => {
            readCalls.push('products');
            return malformed ? [{id: 'malformed'}] : productRows.filter(row => row.purchase === purchaseId);
        },
        createPurchase: async (accountId, pantryId, body) => {
            calls.push({type: 'create', accountId, pantryId, body});
            if (createFailure) throw createFailure;
            const purchase = {id: `purchase-${calls.length}`, pantryId, title: body.title, location: body.location,
                purchaseDate: body.purchaseDate, totalPrice: body.fiscalTotal ?? body.items.reduce((sum, item) => sum + item.totalPrice, 0),
                totalProducts: body.items.reduce((sum, item) => sum + item.quantity, 0), isFinished: false, finishDate: null, qrCodeId: body.qrCodeId};
            const items = body.items.map((item, index) => ({...item, id: `product-${calls.length}-${index}`,
                purchase: purchase.id, currentQuantity: item.quantity, isInPantry: true, isDeleted: false,
                price: item.totalPrice, finishDate: null}));
            purchaseRows.push(purchase);
            productRows.push(...items);
            afterCreate?.();
            return {purchase, items};
        },
        createLocation: async (_, body) => {
            const row = {...body, id: `location-${locations.size + 1}`};
            locations.set(row.id, row);
            return row;
        },
        getLocation: async (_, id) => { if (locationGate) await locationGate; return locations.get(id); },
        updateProduct: async (_, id, body) => {
            calls.push({type: 'edit', body});
            const row = productRows.find(row => row.id === id);
            if (row.currentQuantity !== body.expectedCurrentQuantity) throw Object.assign(new Error('conflict'), {status: 409});
            Object.assign(row, body);
        },
        adjustStock: async (_, pantryId, body) => {
            calls.push({type: 'stock', pantryId, body});
            const row = productRows.find(row => row.id === body.productIds[0]);
            row.currentQuantity += body.delta;
            return malformedStockResponse ? {currentQuantity: row.currentQuantity, items: []} : {currentQuantity: row.currentQuantity, items: [{...row}]};
        },
        deleteProduct: async (_, id) => { calls.push({type: 'delete'}); productRows.find(row => row.id === id).isDeleted = true; return {isDeleted: true}; },
    };
    const h = createHarness({remoteInventory: true, mocks: {
        'src/services/inventoryApi.js': api,
        'src/repositories/sessionRepository.js': {getSession: async () => session},
    }});
    await seed(h);
    const local = h.load('src/repositories/productRepository.js');
    const inventory = h.load('src/services/remoteInventoryService.js');
    const products = h.load('src/services/productService.js');
    const storage = h.load('src/storage/localDatabase.js');
    const pantryRepository = h.load('src/repositories/pantryRepository.js');
    await pantryRepository.createPantry({id: 'other', accountId: 'b', name: 'Outra', color: '#00F0FF'});
    await local.createProductWithPurchase({id: 'old', accountId: 'a', pantryId: 'p', name: 'Teste', quantity: 1, totalPrice: 4, category: 'bebidas'},
        {id: 'old-buy', accountId: 'a', pantryId: 'p', totalPrice: 4});
    await local.createProductWithPurchase({id: 'other-product', accountId: 'b', pantryId: 'other', name: 'Outra', quantity: 1, totalPrice: 4, category: 'bebidas'},
        {id: 'other-buy', accountId: 'b', pantryId: 'other', totalPrice: 4});
    await inventory.syncRemoteInventory('a', 'p');
    assert.equal((await storage.readDatabase()).purchases.some(row => row.id === 'old-buy'), false);
    assert.equal((await storage.readDatabase()).purchases.some(row => row.id === 'other-buy'), true);

    const draft = {accountId: 'a', pantryId: 'p', name: 'Leite', quantity: '3', price: '10', priceType: 'total', category: 'bebidas'};
    const beforeCreateRead = readCalls.length;
    const created = await products.addProduct(draft);
    assert.deepEqual(readCalls.slice(beforeCreateRead), ['categories'], 'confirmed creation does not reload purchase history');
    assert.equal(created.id, 'product-1-0');
    assert.equal(created.purchasedQuantity, 3);
    assert.equal(created.totalPrice, 10);
    assert.equal(created.unitPrice, 10 / 3);
    assert.equal(calls[0].body.items[0].category, 42);
    assert.equal(calls[0].body.items[0].totalPrice, 10);
    assert.equal(calls[0].body.location, null);
    const beforeProjection = readCalls.length;
    const projection = await products.getProductInventory('a', 'p', {refresh: false});
    assert.equal(projection.products[0].quantity, 3);
    assert.equal(projection.occurrences[0].id, created.id);
    assert.equal(readCalls.length, beforeProjection, 'projecting an already-confirmed mutation sends no extra inventory requests');
    const beforeFreshRead = readCalls.length;
    await Promise.all([products.getProductInventory('a', 'p'), products.getProductInventory('a', 'p')]);
    assert.equal(readCalls.length - beforeFreshRead, 3, 'concurrent fresh snapshots share one remote sync for one purchase');
    locations.set('market', {id: 'market', localName: 'Mercado', cep: '04046400', latitude: -23.6, longitude: -46.6});
    purchaseRows[0].location = 'market';
    let releaseLocation;
    locationGate = new Promise(resolve => { releaseLocation = resolve; });
    const beforeParallel = readCalls.length;
    const pendingSync = inventory.syncRemoteInventory('a', 'p');
    for (let i = 0; i < 20 && !readCalls.slice(beforeParallel).includes('products'); i++) await new Promise(resolve => setImmediate(resolve));
    const productStarted = readCalls.slice(beforeParallel).includes('products');
    releaseLocation();
    await pendingSync;
    locationGate = null;
    assert.equal(productStarted, true, 'product requests start while the market request is pending');
    purchaseRows[0].location = null;
    locations.delete('market');
    const beforeStockWrite = readCalls.length;
    await products.updateProductQuantity({accountId: 'a', pantryId: 'p', productIds: [created.id], quantity: 2, previousQuantity: 3});
    assert.equal(readCalls.length, beforeStockWrite, 'confirmed stock response needs no inventory reload');
    assert.deepEqual(calls.find(call => call.type === 'stock').body, {productIds: [created.id], delta: -1});
    malformedStockResponse = true;
    const beforeFallback = readCalls.length;
    await products.updateProductQuantity({accountId: 'a', pantryId: 'p', productIds: [created.id], quantity: 1, previousQuantity: 2});
    assert.ok(readCalls.length > beforeFallback, 'invalid stock response requires a full refresh');
    malformedStockResponse = false;
    await products.updateProductQuantity({accountId: 'a', pantryId: 'p', productIds: [created.id], quantity: 2, previousQuantity: 1});
    assert.equal((await products.listProductOccurrences('a', 'p'))[0].quantity, 2);
    assert.equal((await storage.readDatabase()).purchases.find(row => row.id === 'purchase-1').total_price, 10);
    const afterStockRead = readCalls.length;
    assert.equal((await products.getProductInventory('a', 'p', {refresh: false})).products[0].quantity, 2);
    assert.equal(readCalls.length, afterStockRead, 'post-stock rendering reuses the confirmed balance');

    await products.updateProduct({...draft, productId: created.id, quantity: '2', price: '4', priceType: 'unit', expectedQuantity: 2});
    const edit = calls.find(call => call.type === 'edit').body;
    assert.equal(edit.quantity, 3);
    assert.equal(edit.currentQuantity, 2);
    assert.equal(edit.expectedCurrentQuantity, 2);
    assert.equal(edit.price, 12, 'unit price must use original purchased quantity');
    await assert.rejects(products.updateProduct({...draft, productId: created.id, expectedQuantity: 3}), /PRODUCT_REMOTE_CONFLICT/);

    const beforeInvalid = h.data.get('@faltaoque/database');
    malformed = true;
    await assert.rejects(inventory.syncRemoteInventory('a', 'p'), /INVALID_API_RESPONSE/);
    assert.equal(h.data.get('@faltaoque/database'), beforeInvalid);
    malformed = false;
    session = {token: 'other-token', account: {id: 'b'}};
    await assert.rejects(inventory.syncRemoteInventory('a', 'p'), /ACCOUNT_MISMATCH/);
    await assert.rejects(products.getProductInventory('a', 'p', {refresh: false}), /ACCOUNT_MISMATCH/);
    assert.equal(h.data.get('@faltaoque/database'), beforeInvalid);
    session = null;
    await assert.rejects(products.getProductInventory('a', 'p', {refresh: false}), /UNAUTHENTICATED/);
    session = {token: 'test-token', account: {id: 'a'}};
    await assert.rejects(products.getProductInventory('a', 'other', {refresh: false}), /disponível/);

    const beforeCategory = calls.length;
    await assert.rejects(products.addProduct({...draft, category: 'hortifruti'}), /CATEGORY_API_UNAVAILABLE/);
    assert.equal(calls.length, beforeCategory, 'unmapped category must not write');
    createFailure = new Error('API_REQUEST_TIMEOUT');
    const beforeFailure = calls.length;
    await assert.rejects(products.addProduct(draft), /PRODUCT_REMOTE_OUTCOME_UNKNOWN/);
    assert.equal(calls.length, beforeFailure + 1, 'writes are never retried');
    createFailure = null;

    h.failWrites(true);
    await assert.rejects(products.addProduct(draft), /PRODUCT_REMOTE_COMMITTED/);
    h.failWrites(false);
    const createsBeforeRead = calls.filter(call => call.type === 'create').length;
    await inventory.syncRemoteInventory('a', 'p');
    assert.equal(calls.filter(call => call.type === 'create').length, createsBeforeRead);
    assert.equal((await products.listProductOccurrences('a', 'p')).length, 2);
    const beforeDeleteRead = readCalls.length;
    await products.deleteProduct({accountId: 'a', pantryId: 'p', productId: created.id});
    assert.equal(readCalls.length, beforeDeleteRead, 'confirmed deletion needs no inventory reload');
    assert.equal((await products.listProductOccurrences('a', 'p')).some(row => row.id === created.id), false);
    assert.equal((await storage.readDatabase()).purchases.some(row => row.id === 'purchase-1'), true);
    const categoryDomain = h.load('src/domain/categories.js');
    const allCategories = Object.entries(categoryDomain.CATEGORY_API_NAMES).map(([key, name], index) => ({id: 100 + index * 3, name, key}));
    const resolved = categoryDomain.mapApiCategories(allCategories);
    assert.equal(categoryDomain.CATEGORY_KEYS.length, 11);
    assert.deepEqual(resolved.missing, []);
    for (const row of allCategories) assert.equal(resolved.ids[row.key], row.id);

    const receipt = await inventory.createRemotePurchase({accountId: 'a', pantryId: 'p', title: 'Nota fiscal',
        purchasedAt: '2026-01-01', products: [], qrCodeId: '1'.repeat(44), fiscalTotal: 50,
        market: {localName: 'Mercado', cep: '01001000', latitude: -23.55, longitude: -46.63}});
    assert.equal(calls.at(-1).body.fiscalTotal, 50);
    assert.equal(calls.at(-1).body.location, 'location-1');
    assert.equal(receipt.items.length, 0);
    const cachedReceipt = (await storage.readDatabase()).purchases.find(row => row.id === receipt.purchase.id);
    assert.equal(cachedReceipt.total_price, 50);
    assert.equal(cachedReceipt.location, '01001000');
    createFailure = Object.assign(new Error('duplicate'), {status: 409});
    await assert.rejects(inventory.createRemotePurchase({accountId: 'a', pantryId: 'p', title: 'Nota fiscal',
        purchasedAt: '2026-01-01', products: [], qrCodeId: '1'.repeat(44), fiscalTotal: 50}), /DUPLICATE_FISCAL_NOTE/);
    createFailure = null;

    const beforeLogout = h.data.get('@faltaoque/database');
    afterCreate = () => { session = null; };
    await assert.rejects(products.addProduct(draft), /PRODUCT_REMOTE_COMMITTED/);
    assert.equal(h.data.get('@faltaoque/database'), beforeLogout, 'late responses after logout must not change the cache');
    session = {token: 'new-login', account: {id: 'a'}};
    afterCreate = null;
    await inventory.syncRemoteInventory('a', 'p');

    const lists = h.load('src/services/groceryListService.js');
    const list = await lists.createGroceryList({accountId: 'a', pantryId: 'p', name: 'Lista remota'});
    await lists.addGroceryItem({accountId: 'a', pantryId: 'p', listId: list.id, name: 'Leite', category: 'bebidas', quantity: '2'});
    const beforeCheckout = calls.filter(call => call.type === 'create').length;
    await h.load('src/services/groceryCheckoutService.js').finalizeGroceryCheckout({accountId: 'a', pantryId: 'p', listId: list.id,
        mode: 'manual', dateValue: '2026-01-01', items: [{included: true, name: 'Leite', quantity: '2', priceInput: '5', priceMode: 'unit', category: 'bebidas'}]});
    assert.equal(calls.filter(call => call.type === 'create').length, beforeCheckout + 1);
    const finished = (await lists.listGroceryLists('a', 'p')).find(row => row.id === list.id);
    assert.equal(finished.status, 'finished');
    assert.equal(finished.purchaseTotal, 10);
    assert.ok((await h.load('src/services/dashboardService.js').loadDashboard('a', 'p')).records.some(row => row.total === 50));
    console.log('remote-inventory tests passed: total price, projection, isolation, stock delta, stale edits, partial responses and uncertain writes');
}
main().catch(error => { console.error(error); process.exitCode = 1; });

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {transformSync} = require('@babel/core');

let items = [];
let storedItems = [];
let writes = 0;
let result;
let projectedPurchases = [];
let projectedProducts = [];
let remoteFailure = null;
const remoteCalls = [];
const database = () => ({
    users_pantries: [{user_id: 'a', pantry_id: 'p'}],
    grocery_lists: [{id: 'l', pantry_id: 'p', is_active: true}],
    grocery_list_products: storedItems,
    markets: [],
    purchases: projectedPurchases,
    pantry_products: projectedProducts,
});
const modules = {
    'expo-crypto': {randomUUID: () => 'id'},
    '../domain/dateValidation': {normalizeDateOnly: (value) => value},
    '../domain/productValidation': {PRODUCT_CATEGORIES: ['bebidas'], PRODUCT_UNITS: []},
    '../domain/groceryCheckoutReconciliation': {arePresentationsCompatible: () => true},
    '../domain/fiscalItems': {isDisposableBagFiscalItem: () => false},
    '../repositories/marketRepository': {findOrCreateLocalMarket: (markets) => ({markets, marketId: null})},
    '../storage/localDatabase': {
        updateDatabase: async (update) => {
            result = update(database(), {listCheckout: {}});
            writes += 1;
        }, getCategoryId: () => 1
    },
    './groceryListService': {listGroceryLists: async () => [{id: 'l', status: 'active', items}]},
    './remoteInventoryService': {createRemotePurchase: async (input) => {
        remoteCalls.push(input);
        if (remoteFailure) throw remoteFailure;
        projectedPurchases = [{id: 'remote-purchase', total_price: input.fiscalTotal ?? input.products.reduce((sum, product) => sum + product.totalPrice, 0), qr_code_id: input.qrCodeId}];
        projectedProducts = input.products.map(product => ({price: product.totalPrice, quantity: product.quantity}));
        return {purchase: {id: 'remote-purchase'}, items: []};
    }},
};
const filename = path.resolve(__dirname, '../src/services/groceryCheckoutService.js');
const {code} = transformSync(fs.readFileSync(filename, 'utf8'), {
    babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-modules-commonjs'],
});
const service = {exports: {}};
new Function('require', 'module', 'exports', code)((name) => {
    if (!(name in modules)) throw new Error(`Unexpected import: ${name}`);
    return modules[name];
}, service, service.exports);

async function main() {
    const input = {accountId: 'a', pantryId: 'p', listId: 'l', mode: 'manual', dateValue: '2020-01-01', items: []};
    items = [{id: 'item'}];
    storedItems = [{grocery_list_id: 'l'}];
    await service.exports.finalizeGroceryCheckout(input);
    assert.equal(remoteCalls.length, 1);
    assert.equal(remoteCalls[0].listId, 'l');
    assert.equal(remoteCalls[0].products.length, 0);
    assert.equal(writes, 0, 'checkout never writes local completion independently');
    const product = {
        included: true,
        name: 'Leite',
        quantity: '2',
        priceInput: '5',
        priceMode: 'unit',
        category: 'bebidas',
        listItemId: 'item'
    };
    await service.exports.finalizeGroceryCheckout({...input, items: [product]});
    assert.equal(projectedPurchases[0].total_price, 10);
    assert.equal(projectedProducts[0].price, 10);
    assert.equal(projectedProducts[0].quantity, 2);
    assert.equal(remoteCalls[1].products[0].totalPrice, 10);
    await assert.rejects(service.exports.finalizeGroceryCheckout({
        ...input, items: [{...product, needsReview: true, requiresReview: true, reviewed: false}]
    }), /CHECKOUT_REVIEW_REQUIRED/);
    await service.exports.finalizeGroceryCheckout({
        ...input, items: [{...product, needsReview: true, requiresReview: true, reviewed: true}]
    });
    await service.exports.finalizeGroceryCheckout({
        ...input, mode: 'nfce', purchase: {qrCodeId: '123', purchasedAt: '2020-01-01', totalAmount: 25}
    });
    assert.equal(projectedPurchases[0].total_price, 25);
    assert.equal(projectedPurchases[0].qr_code_id, '123');
    assert.equal(projectedProducts.length, 0);
    assert.equal(writes, 0);
    remoteFailure = new Error('PRODUCT_REMOTE_OUTCOME_UNKNOWN');
    await assert.rejects(service.exports.finalizeGroceryCheckout({...input, items: [product]}), /PRODUCT_REMOTE_OUTCOME_UNKNOWN/);
    assert.equal(writes, 0, 'failed remote operation must not complete a local list');
    console.log('grocery-checkout tests passed');
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});

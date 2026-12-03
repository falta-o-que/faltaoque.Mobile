const fs = require('node:fs');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const {transformSync} = require('@babel/core');

function createHarness({mocks = {}, remoteInventory = false, remoteGrocery = false} = {}) {
    const data = new Map();
    let failWrites = false;
    const storage = {
        getItem: async (key) => data.has(key) ? data.get(key) : null, setItem: async (key, value) => {
            if (failWrites) throw new Error('Storage unavailable');
            data.set(key, value);
        }, removeItem: async (key) => {
            data.delete(key);
        },
    };
    const cache = new Map();
    const remoteViews = new Map();
    const mockModules = new Map(Object.entries(mocks).map(([file, module]) => [
        path.resolve(__dirname, '..', file.endsWith('.js') ? file : `${file}.js`), module,
    ]));

    function load(file) {
        const absolute = path.resolve(__dirname, '..', file);
        if (cache.has(absolute)) return cache.get(absolute).exports;
        const moduleObject = {exports: {}};
        cache.set(absolute, moduleObject);
        const {code} = transformSync(fs.readFileSync(absolute, 'utf8'), {
            babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-modules-commonjs'],
        });
        new Function('require', 'module', 'exports', code)((name) => {
            if (name === '@react-native-async-storage/async-storage') return storage;
            if (name === 'expo-crypto') return {randomUUID};
            if (name.startsWith('.')) {
                const dependency = path.resolve(path.dirname(absolute), `${name}.js`);
                if (mockModules.has(dependency)) return mockModules.get(dependency);
                // The domain suite uses a hosted-list simulator; remote-grocery.cjs tests the actual transport adapter.
                if (!remoteGrocery && dependency.endsWith(path.sep + 'remoteGroceryService.js')) return {
                    readRemoteLists: async (accountId, pantryId) => {
                        if (remoteViews.has(pantryId)) return structuredClone(remoteViews.get(pantryId));
                        const store=load('src/storage/localDatabase.js'), db=await store.readDatabase();
                        const metadata=store.getDatabaseLocalMetadata(db);
                        const views=db.grocery_lists.filter(l=>l.pantry_id===pantryId).map(l=>({id:l.id,accountId,pantryId,name:l.name,plannedDate:l.date,
                            location:l.location,marketId:l.market_id,market:db.markets.find(m=>m.id===l.market_id),status:l.is_active?'active':'finished',estimatedPrice:l.estimated_price,
                            purchaseId:metadata.listCheckout[l.id]?.purchaseId??null,finishedAt:metadata.listCheckout[l.id]?.finishedAt??null,remoteRevision:'test-revision',
                            items:db.grocery_list_products.filter(i=>i.grocery_list_id===l.id).map(i=>({id:i.id,name:i.name,quantity:i.quantity,weight:i.content_value,
                                unit:({1:'g',2:'kg',3:'ml',4:'L'})[i.unit_of_measure]??null,category:db.categories.find(c=>c.id===i.category_id)?.name,checked:i.is_taken}))}));
                        remoteViews.set(pantryId,views);return structuredClone(views);
                    },
                    commitRemoteLists: async (a,p,before,next,result) => {remoteViews.set(p,structuredClone(next.map(list=>({...remoteViews.get(p)?.find(old=>old.id===list.id),...list}))));return result;},
                };
                if (!remoteGrocery && dependency.endsWith(path.sep + 'groceryApi.js')) return {
                    complete:async (a,p,listId,body)=>{
                        const purchase=body.purchase ? await (mockModules.get(path.resolve(__dirname,'../src/services/inventoryApi.js')) ?? load('src/services/inventoryApi.js')).createPurchase(a,p,body.purchase) : null;
                        const list=remoteViews.get(p)?.find(l=>l.id===listId);
                        Object.assign(list,{status:'finished',purchaseId:purchase?.purchase?.id??null,finishedAt:body.purchase?.purchaseDate??'2026-12-01'});
                        return {id:listId,pantry:p,isActive:false,purchaseId:list.purchaseId};
                    },
                };
                // These harnesses exercise the legacy local domain adapter. Remote
                // transport/projection is covered with remoteInventory: true.
                if (!remoteInventory && dependency.endsWith(`${path.sep}remoteProductRepository.js`)) {
                    return load('src/repositories/productRepository.js');
                }
                if (!remoteInventory && dependency.endsWith(`${path.sep}remoteInventoryService.js`)) {
                    return {
                        syncRemoteInventory: async () => {},
                        assertInventorySession: async () => {},
                        createRemotePurchase: async (input) => {
                            const products = input.products.map(product => ({...product, id: randomUUID(),
                                weight: product.weight ?? product.contentValue ?? null}));
                            const purchase = {...input, id: randomUUID(), items: products,
                                totalPrice: input.fiscalTotal ?? products.reduce((sum, product) => sum + product.totalPrice, 0)};
                            if (products.length || input.qrCodeId) await load('src/repositories/productRepository.js').importFiscalPurchase({
                                ...input, products, purchase,
                            });
                            if(input.listId){
                                const list=remoteViews.get(input.pantryId)?.find(l=>l.id===input.listId);
                                Object.assign(list,{status:'finished',purchaseId:products.length||input.qrCodeId?purchase.id:null,finishedAt:input.purchasedAt,estimatedPrice:input.estimatedPrice});
                            }
                            return {purchase, items: products};
                        },
                    };
                }
                return load(path.relative(path.resolve(__dirname, '..'), dependency));
            }
            return require(name);
        }, moduleObject, moduleObject.exports);
        return moduleObject.exports;
    }

    return {
        data, load, failWrites: (value) => {
            failWrites = value;
        }
    };
}

async function seed(harness) {
    const {createPantry} = harness.load('src/repositories/pantryRepository.js');
    await createPantry({id: 'p', accountId: 'a', name: 'Casa', color: '#00F0FF'});
}

module.exports = {createHarness, seed};

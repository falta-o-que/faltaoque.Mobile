const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const {transformSync} = require('@babel/core');

const databaseKey = '@faltaoque/database';
const versionKey = '@faltaoque/database-schema-version';
const pendingWriteKey = '@faltaoque/database-pending-write';

const transform = (file) => transformSync(fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8'), {
  babelrc: false,
  configFile: false,
  plugins: ['@babel/plugin-transform-modules-commonjs'],
}).code;
const databaseCode = transform('src/storage/localDatabase.js');
const categoriesCode = transform('src/domain/categories.js');

function createStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  const writes = [];
  return {
    data,
    writes,
    storage: {
      getItem: async (key) => data.has(key) ? data.get(key) : null,
      setItem: async (key, value) => {
        writes.push(key);
        data.set(key, value);
      },
      removeItem: async (key) => {
        data.delete(key);
      },
    },
  };
}

function loadModule(code, storage) {
  const moduleObject = {exports: {}};
  new Function('require', 'module', 'exports', code)(
    (name) => name === 'expo-crypto' ? {randomUUID} : storage,
    moduleObject,
    moduleObject.exports,
  );
  return moduleObject.exports;
}

const LEGACY_CATEGORIES = ['bebidas', 'organicos', 'limpezaHigiene', 'integraisCereais', 'frescos', 'carnes', 'outros']
  .map((name, index) => ({id: index + 1, name}));

function product(id, categoryId) {
  return {
    id, name: `Produto ${id}`, quantity: 1, current_quantity: 1, is_in_pantry: true, content_value: null,
    unit_of_measure: null, price: 10, brand: null, expiration_date: null, finish_date: null, is_deleted: false,
    purchase_id: 'purchase-1', category_id: categoryId,
  };
}

async function v13Tables() {
  const seed = createStorage();
  const tables = JSON.parse(JSON.stringify(await loadModule(databaseCode, seed.storage).readDatabase()));
  tables.categories = LEGACY_CATEGORIES;
  tables.pantries.push({
    id: 'pantry-1', title: 'Casa', location: null, location_name: null, color_id: 1, share_invite_id: null,
  });
  tables.users_pantries.push({user_id: 'user-1', pantry_id: 'pantry-1'});
  tables.purchases.push({
    id: 'purchase-1', title: 'Compra', location: null, market_id: null, purchase_date: '2026-11-01',
    total_price: 70, total_products: 7, is_finished: false, finish_date: null, qr_code_id: null, pantry_id: 'pantry-1',
  });
  LEGACY_CATEGORIES.forEach((category) => tables.pantry_products.push(product(`p-${category.name}`, category.id)));
  tables.grocery_lists.push({
    id: 'list-1', name: 'Lista', date: null, location: null, market_id: null, suggestion: null,
    estimated_price: 0, pantry_id: 'pantry-1', is_active: true,
  });
  tables.grocery_list_products.push({
    id: 'item-1', name: 'Shampoo', quantity: 1, content_value: null, unit_of_measure: null, is_taken: false,
    grocery_list_id: 'list-1', category_id: 3,
  });
  return tables;
}

async function main() {
  const categories = loadModule(categoriesCode, null);
  const legacyTables = await v13Tables();
  const localMetadata = {listCheckout: {'list-1': {purchaseId: 'purchase-1', finishedAt: '2026-11-02T10:00:00.000Z'}}};

  const harness = createStorage({
    [databaseKey]: JSON.stringify({version: 13, operationId: 'v13-write', tables: legacyTables, localMetadata}),
  });
  const database = loadModule(databaseCode, harness.storage);
  assert.deepEqual(database.CATEGORY_NAMES, categories.CATEGORY_KEYS, 'local table follows the shared category list');

  const migrated = await database.readDatabase();
  const stored = JSON.parse(harness.data.get(databaseKey));
  assert.equal(stored.version, 14);
  assert.equal(harness.data.has(pendingWriteKey), false);
  assert.deepEqual(migrated.categories, categories.CATEGORY_KEYS.map((name, index) => ({id: index + 1, name})));

  const nameOf = (id) => migrated.categories.find((row) => row.id === id)?.name;
  const productCategory = Object.fromEntries(migrated.pantry_products.map((row) => [row.id, nameOf(row.category_id)]));
  assert.deepEqual(productCategory, {
    'p-bebidas': 'bebidas',
    'p-organicos': 'hortifruti',
    'p-limpezaHigiene': 'limpeza',
    'p-integraisCereais': 'graosCereais',
    'p-frescos': 'hortifruti',
    'p-carnes': 'carnesAves',
    'p-outros': 'outros',
  });
  assert.equal(nameOf(migrated.grocery_list_products[0].category_id), 'limpeza');
  assert.equal(migrated.pantry_products.length, 7, 'products are preserved');
  assert.equal(migrated.pantries.length, 1);
  assert.equal(migrated.grocery_lists.length, 1);
  assert.deepEqual(stored.localMetadata, localMetadata, 'local checkout metadata is preserved');
  assert.deepEqual(database.getDatabaseLocalMetadata(migrated), localMetadata);

  const reread = await loadModule(databaseCode, harness.storage).readDatabase();
  assert.deepEqual(reread, migrated, 'migrated database reads back as the current schema');

  // Legacy installations that stored the version in a separate key.
  const separated = createStorage({[databaseKey]: JSON.stringify(legacyTables), [versionKey]: '13'});
  const separatedMigrated = await loadModule(databaseCode, separated.storage).readDatabase();
  assert.equal(JSON.parse(separated.data.get(databaseKey)).version, 14);
  assert.equal(separatedMigrated.pantry_products.length, 7);

  // An invalid v13 database is preserved untouched.
  const broken = JSON.parse(JSON.stringify(legacyTables));
  broken.pantry_products[0].category_id = 99;
  const brokenPayload = JSON.stringify({version: 13, tables: broken});
  const brokenHarness = createStorage({[databaseKey]: brokenPayload});
  await assert.rejects(loadModule(databaseCode, brokenHarness.storage).readDatabase());
  assert.equal(brokenHarness.data.get(databaseKey), brokenPayload);
  assert.equal(brokenHarness.writes.length, 0);

  // API catalog mapping by name.
  const api = categories.CATEGORY_KEYS.map((key, index) => ({id: index + 1, name: categories.CATEGORY_API_NAMES[key]}));
  const mapped = categories.mapApiCategories(api);
  assert.deepEqual(mapped.missing, []);
  assert.equal(mapped.ids.carnesAves, 6);
  assert.equal(categories.categoryKeyFromApiName(' graos e cereais '), 'graosCereais');
  assert.deepEqual(categories.mapApiCategories(api.slice(0, 10)).missing, ['outros']);
  assert.equal(categories.categoryKeyFromApiName('Orgânicos'), null);

  console.log('local-database-v14-categories tests passed');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

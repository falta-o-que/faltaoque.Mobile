const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const {transformSync} = require('@babel/core');

const databaseKey = '@faltaoque/database';
const versionKey = '@faltaoque/database-schema-version';
const pendingWriteKey = '@faltaoque/database-pending-write';
const sessionKey = 'faltaoque.session.api.v1';
const legacySessionKey = 'faltaoque.session.accountId';

const file = path.resolve(__dirname, '../src/storage/localDatabase.js');
const {code} = transformSync(fs.readFileSync(file, 'utf8'), {
  babelrc: false,
  configFile: false,
  plugins: ['@babel/plugin-transform-modules-commonjs'],
});

function createStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  const writes = [];
  const removals = [];
  const storage = {
    getItem: async (key) => data.has(key) ? data.get(key) : null,
    setItem: async (key, value) => {
      writes.push([key, value]);
      data.set(key, value);
    },
    removeItem: async (key) => {
      removals.push(key);
      data.delete(key);
    },
  };
  return {data, writes, removals, storage};
}

function loadDatabase(storage) {
  const moduleObject = {exports: {}};
  new Function('require', 'module', 'exports', code)(
    (name) => name === 'expo-crypto' ? {randomUUID} : storage,
    moduleObject,
    moduleObject.exports,
  );
  return moduleObject.exports;
}

function withDomainData(empty) {
  const tables = JSON.parse(JSON.stringify(empty));
  tables.pantries.push({
    id: 'pantry-v12', title: 'Despensa local antiga', location: null,
    location_name: 'Endereço em cache', color_id: 1, share_invite_id: null,
  });
  tables.users_pantries.push({user_id: 'api-user', pantry_id: 'pantry-v12'});
  tables.grocery_lists.push({
    id: 'list-v12', name: 'Lista antiga', date: null, location: null,
    market_id: null, suggestion: null, estimated_price: 0,
    pantry_id: 'pantry-v12', is_active: true,
  });
  return tables;
}

async function assertPreservedOnFailure({payload, version, expectedError}) {
  const harness = createStorage({
    [databaseKey]: payload,
    ...(version === undefined ? {} : {[versionKey]: version}),
    [sessionKey]: 'secure-session-placeholder',
  });
  await assert.rejects(loadDatabase(harness.storage).readDatabase(), expectedError);
  assert.equal(harness.data.get(databaseKey), payload);
  assert.equal(harness.data.get(sessionKey), 'secure-session-placeholder');
  assert.equal(harness.writes.length, 0);
  assert.deepEqual(harness.removals, []);
}

async function main() {
  const seedHarness = createStorage();
  const empty = await loadDatabase(seedHarness.storage).readDatabase();
  const v12Tables = withDomainData(empty);
  const v12Payload = JSON.stringify({
    version: 12,
    operationId: 'completed-v12-write',
    tables: v12Tables,
    localMetadata: {listCheckout: {}},
  });

  const sessionValue = JSON.stringify({token: 'must-not-be-touched'});
  const transitionHarness = createStorage({
    [databaseKey]: v12Payload,
    [sessionKey]: sessionValue,
    [legacySessionKey]: 'api-user',
  });
  const transitioned = await loadDatabase(transitionHarness.storage).readDatabase();
  assert.equal(JSON.parse(transitionHarness.data.get(databaseKey)).version, 14);
  assert.equal(transitioned.pantries.length, 0);
  assert.equal(transitioned.users_pantries.length, 0);
  assert.equal(transitioned.grocery_lists.length, 0);
  assert.equal(transitioned.colors.length, 12);
  assert.equal(transitioned.categories.length, 11);
  assert.equal(transitionHarness.data.get(sessionKey), sessionValue);
  assert.equal(transitionHarness.data.get(legacySessionKey), 'api-user');
  assert.equal(transitionHarness.removals.includes(sessionKey), false);
  assert.equal(transitionHarness.removals.includes(legacySessionKey), false);

  const legacyHarness = createStorage({
    [databaseKey]: JSON.stringify(v12Tables),
    [versionKey]: '12',
  });
  await loadDatabase(legacyHarness.storage).readDatabase();
  assert.equal(JSON.parse(legacyHarness.data.get(databaseKey)).version, 14);

  const invalidTables = JSON.parse(JSON.stringify(v12Tables));
  delete invalidTables.markets;
  await assertPreservedOnFailure({
    payload: JSON.stringify({version: 12, tables: invalidTables}),
    expectedError: /tabelas do modelo/,
  });
  await assertPreservedOnFailure({
    payload: JSON.stringify({
      version: 12,
      operationId: 'completed-v12-write',
      tables: v12Tables,
      localMetadata: {listCheckout: {broken: {purchaseId: 1, finishedAt: null}}},
    }),
    expectedError: /metadados locais/,
  });
  await assertPreservedOnFailure({payload: '{', expectedError: /Não foi possível ler/});
  await assertPreservedOnFailure({
    payload: JSON.stringify({version: 15, tables: {}}),
    expectedError: /versão mais recente/,
  });
  await assertPreservedOnFailure({
    payload: JSON.stringify(v12Tables),
    version: 'unknown',
    expectedError: /identificar a versão/,
  });
  await assertPreservedOnFailure({
    payload: JSON.stringify({oldData: ['preserved']}),
    version: '7',
    expectedError: /versão do banco local é desconhecida/,
  });

  const readFailureHarness = createStorage({[databaseKey]: v12Payload});
  readFailureHarness.storage.getItem = async (key) => {
    if (key === databaseKey) throw new Error('read failed');
    return readFailureHarness.data.has(key) ? readFailureHarness.data.get(key) : null;
  };
  await assert.rejects(loadDatabase(readFailureHarness.storage).readDatabase(), /read failed/);
  assert.equal(readFailureHarness.data.get(databaseKey), v12Payload);
  assert.equal(readFailureHarness.writes.length, 0);

  const markerHarness = createStorage({
    [databaseKey]: v12Payload,
    [pendingWriteKey]: 'unresolved-write',
    [sessionKey]: sessionValue,
  });
  await assert.rejects(loadDatabase(markerHarness.storage).readDatabase(), /DATABASE_WRITE_UNCERTAIN/);
  assert.equal(markerHarness.data.get(databaseKey), v12Payload);
  assert.equal(markerHarness.data.get(pendingWriteKey), 'unresolved-write');
  assert.equal(markerHarness.data.get(sessionKey), sessionValue);
  assert.equal(markerHarness.writes.length, 0);

  const concurrentHarness = createStorage({
    [databaseKey]: JSON.stringify(v12Tables),
    [versionKey]: '12',
    [sessionKey]: sessionValue,
  });
  let databaseReads = 0;
  let versionReads = 0;
  let releaseDatabaseReads;
  let releaseSecondVersionRead;
  const bothDatabaseReadsStarted = new Promise((resolve) => { releaseDatabaseReads = resolve; });
  const allowSecondVersionRead = new Promise((resolve) => { releaseSecondVersionRead = resolve; });
  concurrentHarness.storage.getItem = async (key) => {
    if (key === databaseKey && databaseReads < 2) {
      const captured = concurrentHarness.data.get(key);
      databaseReads += 1;
      if (databaseReads === 2) releaseDatabaseReads();
      await bothDatabaseReadsStarted;
      return captured;
    }
    if (key === versionKey) {
      versionReads += 1;
      if (versionReads === 2) {
        const captured = concurrentHarness.data.get(key);
        await allowSecondVersionRead;
        return captured;
      }
    }
    return concurrentHarness.data.has(key) ? concurrentHarness.data.get(key) : null;
  };
  const concurrentDatabase = loadDatabase(concurrentHarness.storage);
  const firstRead = concurrentDatabase.readDatabase();
  const staleRead = concurrentDatabase.readDatabase();
  await firstRead;
  await concurrentDatabase.updateDatabase((database) => ({
    ...database,
    pantries: [...database.pantries, {
      id: 'new-api-pantry', title: 'Despensa da API', location: null,
      location_name: null, color_id: 1, share_invite_id: null,
    }],
    users_pantries: [
      ...database.users_pantries,
      {user_id: 'api-user', pantry_id: 'new-api-pantry'},
    ],
  }));
  releaseSecondVersionRead();
  assert.equal((await staleRead).pantries[0].id, 'new-api-pantry');
  assert.equal((await concurrentDatabase.readDatabase()).pantries[0].id, 'new-api-pantry');
  assert.equal(concurrentHarness.writes.filter(([key]) => key === databaseKey).length, 2);
  assert.equal(concurrentHarness.data.get(sessionKey), sessionValue);

  console.log('local-database-v13-transition tests passed');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

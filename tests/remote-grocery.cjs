const assert = require('node:assert/strict');
const {
  createHarness,
  seed
} = require('./local-test-harness.cjs');
(async () => {
  let account = 'a',
    documents = [],
    serial = 0,
    writes = 0,
    malformed = false,
    afterRead = null;
  let afterSave = null;
  const api = {
    read: async () => {
      afterRead?.();
      return malformed ? [{
        list: {
          id: 'bad'
        }
      }] : structuredClone(documents);
    },
    save: async (_, pantry, id, body) => {
      writes++;
      let old = documents.find(d => d.list.id === id);
      if (id && (!old || old.revision !== body.expectedRevision)) throw Object.assign(new Error('conflict'), {
        status: 409
      });
      const list = {
        id: id ?? 'list-' + ++serial,
        pantry,
        name: body.name,
        date: body.date,
        location: body.location,
        isActive: true,
        purchaseId: null,
        completedAt: null,
        purchaseTotal: null,
        estimatedPrice: null
      };
      const items = body.items.map(i => ({
        ...i,
        id: i.id ?? 'item-' + ++serial,
        groceryList: list.id
      }));
      const saved = {
        list,
        items,
        revision: 'revision-' + ++serial
      };
      documents = documents.filter(d => d.list.id !== list.id).concat(saved);
      afterSave?.();
      return structuredClone(saved);
    },
    remove: async (_, p, id, revision) => {
      const old = documents.find(d => d.list.id === id);
      assert.equal(old.revision, revision);
      documents = documents.filter(d => d !== old);
    }
  };
  const h = createHarness({
    remoteGrocery: true,
    mocks: {
      'src/services/groceryApi.js': api,
      'src/services/inventoryApi.js': {
        listCategories: async () => [{
          id: 42,
          name: 'Bebidas'
        }]
      },
      'src/services/remoteInventoryService.js': {
        syncRemoteInventory: async () => {},
        assertInventorySession: async a => {
          if (a !== account) throw new Error('ACCOUNT_MISMATCH');
        },
        createRemotePurchase: async input => {
          const doc = documents.find(d => d.list.id === input.listId);
          assert.equal(input.expectedRevision, doc.revision);
          assert.equal(input.products.length, 0);
          doc.list.isActive = false;
          doc.list.completedAt = '2026-12-01T14:00:00';
          doc.revision = 'done';
          return {
            purchase: null,
            list: doc.list
          };
        }
      }
    }
  });
  await seed(h);
  const lists = h.load('src/services/groceryListService.js'),
    storage = h.load('src/storage/localDatabase.js');
  const created = await lists.createGroceryList({
    accountId: 'a',
    pantryId: 'p',
    name: 'Teste'
  });
  assert.match(created.id, /^list-/);
  assert.equal((await lists.listGroceryLists('a', 'p')).length, 1);
  const item = await lists.addGroceryItem({
    accountId: 'a',
    pantryId: 'p',
    listId: created.id,
    name: 'Leite',
    category: 'bebidas',
    quantity: 3
  });
  assert.match(item.id, /^item-/);
  assert.equal(documents[0].items[0].category, 42);
  await lists.setGroceryItemChecked({
    accountId: 'a',
    pantryId: 'p',
    listId: created.id,
    itemId: item.id,
    checked: true
  });
  assert.equal(documents[0].items[0].isTaken, true);
  let current = await lists.listGroceryLists('a', 'p');
  assert.equal(current[0].items[0].quantity, 3);
  const snapshot = JSON.stringify(await storage.readDatabase());
  malformed = true;
  await assert.rejects(lists.listGroceryLists('a', 'p'));
  assert.equal(JSON.stringify(await storage.readDatabase()), snapshot);
  malformed = false;
  afterRead = () => {
    account = 'b';
  };
  await assert.rejects(lists.listGroceryLists('a', 'p'), /ACCOUNT_MISMATCH/);
  assert.equal(JSON.stringify(await storage.readDatabase()), snapshot);
  account = 'a';
  afterRead = null;
  const remote = h.load('src/services/remoteGroceryService.js');
  const before = await remote.readRemoteLists('a', 'p');
  assert.equal(await remote.haveRemoteListsChanged('a', 'p'), false);
  documents[0].revision = 'other-device';
  documents[0].items[0].isTaken = false;
  assert.equal(await remote.haveRemoteListsChanged('a', 'p'), true, 'another participant changes the revision');
  assert.equal(JSON.stringify(await storage.readDatabase()), snapshot, 'change detection must not alter the cached projection');
  afterRead = () => { account = 'b'; };
  await assert.rejects(remote.haveRemoteListsChanged('a', 'p'), /ACCOUNT_MISMATCH/);
  account = 'a'; afterRead = null;
  await assert.rejects(remote.commitRemoteLists('a', 'p', before, [{
    ...before[0],
    name: 'Stale'
  }]), /conflict/);
  const writesBeforeTimeout = writes;
  afterSave = () => { throw new Error('timeout'); };
  await assert.rejects(lists.updateGroceryList({accountId:'a',pantryId:'p',listId:created.id,name:'Timeout'}), /incerto/);
  assert.equal(writes,writesBeforeTimeout+1,'uncertain writes are never automatically retried');
  afterSave=null;
  assert.equal((await lists.listGroceryLists('a','p'))[0].name,'Timeout');
  const writesBeforeCacheFailure=writes;
  afterSave=()=>h.failWrites(true);
  await assert.rejects(lists.updateGroceryList({accountId:'a',pantryId:'p',listId:created.id,name:'Confirmed'}), e=>e.remoteCommitted===true);
  assert.equal(writes,writesBeforeCacheFailure+1);
  afterSave=null;h.failWrites(false);
  assert.equal((await lists.listGroceryLists('a','p'))[0].name,'Confirmed');
  const checkout = h.load('src/services/groceryCheckoutService.js');
  const now = new Date();
  const today = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
  await checkout.finalizeGroceryCheckout({
    accountId: 'a',
    pantryId: 'p',
    listId: created.id,
    mode: 'manual',
    dateValue: today,
    items: []
  });
  current = await lists.listGroceryLists('a', 'p');
  assert.equal(current[0].status, 'finished');
  assert.equal(current[0].purchaseTotal, 0);
  assert.equal(current[0].finishedAt, '2026-12-01');
  const repeated = await lists.repeatGroceryList({
    accountId: 'a',
    pantryId: 'p',
    listId: created.id
  });
  assert.notEqual(repeated.id, created.id);
  assert.equal(documents.find(d => d.list.id === created.id).list.isActive, false);
  assert.equal(documents.find(d => d.list.id === repeated.id).items[0].isTaken, false);
  await lists.deleteGroceryList({
    accountId: 'a',
    pantryId: 'p',
    listId: repeated.id
  });
  assert.equal(documents.length, 1);
  assert.ok(writes >= 4);
  console.log('remote-grocery passed: hosted CRUD, category IDs, history, repeat, stale writes, invalid reads and logout isolation');
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});

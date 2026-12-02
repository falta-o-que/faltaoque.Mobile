import * as api from './groceryApi';
import * as inventoryApi from './inventoryApi';
import { assertInventorySession } from './remoteInventoryService';
import { categoryKeyFromApiName, mapApiCategories } from '../domain/categories';
import { normalizeDateOnly } from '../domain/dateValidation';
const units = {
  GRAM: 'g',
  KILOGRAM: 'kg',
  MILLILITER: 'ml',
  LITER: 'L'
};
const apiUnits = {
  g: 'GRAM',
  kg: 'KILOGRAM',
  ml: 'MILLILITER',
  L: 'LITER'
};
const snapshots = new Map();
const key = (a, p) => JSON.stringify([a, p]);
const invalid = () => new Error('Resposta inválida das listas. Os dados foram preservados.');
const id = v => typeof v === 'string' && v.trim() === v && v.length > 0;
const date = v => v == null ? null : normalizeDateOnly(v);
export async function haveRemoteListsChanged(accountId, pantryId) {
  await assertInventorySession(accountId);
  const documents = await api.read(accountId, pantryId);
  if (!Array.isArray(documents)) throw invalid();
  const revisions = new Map();
  for (const document of documents) {
    const list = document?.list;
    if (!list || !id(list.id) || list.pantry !== pantryId || typeof list.isActive !== 'boolean' || !id(document.revision) || revisions.has(list.id)) throw invalid();
    revisions.set(list.id, document.revision);
  }
  await assertInventorySession(accountId);
  const previous = snapshots.get(key(accountId, pantryId));
  if (!previous || previous.documents.length !== documents.length) return true;
  return previous.documents.some(document => revisions.get(document.list.id) !== document.revision);
}
export async function readRemoteLists(accountId, pantryId) {
  await assertInventorySession(accountId);
  const [documents, categories] = await Promise.all([api.read(accountId, pantryId), inventoryApi.listCategories(accountId)]);
  if (!Array.isArray(documents) || !Array.isArray(categories) || new Set(categories.map(c => c?.id)).size !== categories.length || categories.some(c => !Number.isInteger(c?.id) || c.id < 1 || !c.name?.trim())) throw invalid();
  const names = new Map(categories.map(c => [c.id, categoryKeyFromApiName(c.name)])),
    seen = new Set(),
    itemIds = new Set();
  const views = await Promise.all(documents.map(async ({
    list,
    items,
    revision
  }) => {
    if (!list || !id(list.id) || seen.has(list.id) || list.pantry !== pantryId || typeof list.isActive !== 'boolean' || !list.name?.trim() || !id(revision) || !Array.isArray(items) || list.date != null && !date(list.date)) throw invalid();
    seen.add(list.id);
    if (list.purchaseId != null && !id(list.purchaseId)) throw invalid();
    if (list.purchaseDate != null && !date(list.purchaseDate)) throw invalid();
    if (list.completedAt != null && !date(list.completedAt.slice(0, 10))) throw invalid();
    if (list.completedAt != null && !/^\d{4}-\d{2}-\d{2}T/.test(list.completedAt)) throw invalid();
    if (list.purchaseTotal != null && (typeof list.purchaseTotal !== 'number' || !Number.isFinite(list.purchaseTotal) || list.purchaseTotal < 0)) throw invalid();
    const market = list.location == null ? null : await inventoryApi.getLocation(accountId, list.location);
    if (list.location != null && (!market || market.id !== list.location || !market.cep)) throw invalid();
    return {
      remoteRevision: revision,
      id: list.id,
      accountId,
      pantryId,
      name: list.name,
      plannedDate: date(list.date),
      location: market?.cep ?? null,
      marketId: market?.id ?? null,
      market,
      status: list.isActive ? 'active' : 'finished',
      estimatedPrice: list.estimatedPrice,
      finishedAt: date(list.purchaseDate) ?? list.completedAt?.slice(0, 10) ?? null,
      purchaseId: list.purchaseId ?? null,
      purchaseTotal: list.purchaseTotal,
      items: items.map(item => {
        if (!id(item.id) || itemIds.has(item.id) || item.groceryList !== list.id || !item.name?.trim() || !Number.isInteger(item.quantity) || item.quantity < 1 || typeof item.isTaken !== 'boolean' || !Number.isInteger(item.category) || item.category < 1 || item.contentValue != null && (!(item.contentValue > 0) || !units[item.unitOfMeasure])) throw invalid();
        itemIds.add(item.id);
        return {
          id: item.id,
          name: item.name,
          category: names.get(item.category) ?? 'outros',
          quantity: item.quantity,
          weight: item.contentValue ?? null,
          unit: units[item.unitOfMeasure] ?? null,
          checked: item.isTaken
        };
      })
    };
  }));
  await assertInventorySession(accountId);
  snapshots.set(key(accountId, pantryId), {
    documents,
    categories
  });
  return views;
}
export async function commitRemoteLists(accountId, pantryId, previous, next, result) {
  await assertInventorySession(accountId);
  const snapshot = snapshots.get(key(accountId, pantryId));
  if (!snapshot) throw invalid();
  const changed = next.filter(l => JSON.stringify(l) !== JSON.stringify(previous.find(o => o.id === l.id)));
  const removed = previous.filter(l => !next.some(n => n.id === l.id));
  if (!changed.length && !removed.length) return result;
  if (changed.length + removed.length !== 1) throw new Error('Atualize uma lista por vez.');
  const list = changed[0] ?? removed[0],
    before = snapshot.documents.find(d => d.list.id === list.id);
  if (before && before.revision !== previous.find(row => row.id === list.id)?.remoteRevision) throw Object.assign(new Error('A lista mudou. Atualize antes de continuar.'), {
    status: 409
  });
  if (removed.length) {
    await api.remove(accountId, pantryId, list.id, before?.revision);
    return result;
  }
  const categoryIds = mapApiCategories(snapshot.categories).ids;
  let location = before?.list.location ?? null;
  if (!list.location) location = null;else if (!before || list.location !== previous.find(o => o.id === list.id)?.location) {
    if (!list.market) throw new Error('Selecione novamente o mercado.');
    const created = await inventoryApi.createLocation(accountId, {
      localName: list.market.localName,
      customName: null,
      cep: list.market.cep,
      latitude: list.market.latitude,
      longitude: list.market.longitude
    });
    if (!id(created?.id)) throw invalid();
    location = created.id;
  }
  const body = {
    expectedRevision: before?.revision ?? null,
    name: list.name,
    date: list.plannedDate,
    location,
    items: list.items.map(item => {
      const old = before?.items.find(r => r.id === item.id);
      const oldKey = old ? categoryKeyFromApiName(snapshot.categories.find(c => c.id === old.category)?.name) ?? 'outros' : null;
      const category = old && oldKey === item.category ? old.category : categoryIds[item.category];
      if (!category) throw new Error('Categoria indisponível no servidor.');
      return {
        id: old?.id ?? null,
        name: item.name,
        quantity: item.quantity,
        contentValue: item.weight,
        unitOfMeasure: apiUnits[item.unit] ?? null,
        isTaken: item.checked,
        category
      };
    })
  };
  const saved = await api.save(accountId, pantryId, before ? list.id : null, body);
  if (!id(saved?.list?.id) || !Array.isArray(saved.items) || saved.items.length !== list.items.length) throw invalid();
  if (result?.id === list.id) return {
    ...result,
    id: saved.list.id
  };
  const index = list.items.findIndex(item => item.id === result?.id);
  return index < 0 ? result : {
    ...result,
    id: saved.items[index].id
  };
}
export function groceryRevision(a, p, id) {
  return snapshots.get(key(a, p))?.documents.find(d => d.list.id === id)?.revision;
}

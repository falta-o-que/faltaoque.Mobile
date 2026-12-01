import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';

const DATABASE_KEY = '@faltaoque/database';
const VERSION_KEY = '@faltaoque/database-schema-version';
const PENDING_WRITE_KEY = '@faltaoque/database-pending-write';
const CURRENT_SCHEMA_VERSION = 14;
const RESETTABLE_SCHEMA_VERSIONS = new Set([1, 8, 9, 10, 11, 12]);

// Same order as the backend `categories` migration (IDs 1..11). Keep in sync with src/domain/categories.js.
export const CATEGORY_NAMES = ['laticinios', 'graosCereais', 'limpeza', 'bebidas', 'hortifruti', 'carnesAves', 'padaria', 'enlatados', 'docesSnacks', 'higienePessoal', 'outros'];
// Schema 13 used the original local categories. Products are remapped instead of discarded.
const V13_CATEGORY_MAP = {
    bebidas: 'bebidas',
    organicos: 'hortifruti',
    limpezaHigiene: 'limpeza',
    integraisCereais: 'graosCereais',
    frescos: 'hortifruti',
    carnes: 'carnesAves',
    outros: 'outros',
};
const colorRows = [{id: 1, name: 'Ciano', hex_code: '#00F0FF'}, {
    id: 2, name: 'Azul claro', hex_code: '#75C1E0'
}, {id: 3, name: 'Azul escuro', hex_code: '#1E2B5E'}, {id: 4, name: 'Azul', hex_code: '#0031F5'}, {
    id: 5, name: 'Vinho', hex_code: '#470419'
}, {id: 6, name: 'Roxo', hex_code: '#7115C2'}, {id: 7, name: 'Lilás', hex_code: '#B666B2'}, {
    id: 8, name: 'Verde', hex_code: '#36B83F'
}, {id: 9, name: 'Verde claro', hex_code: '#97F7CD'}, {id: 10, name: 'Vermelho', hex_code: '#FF0505'}, {
    id: 11, name: 'Laranja', hex_code: '#FFB405'
}, {id: 12, name: 'Verde limão', hex_code: '#00DD00'},];

const emptyTables = () => ({
    colors: colorRows.map((row) => ({...row})),
    pantries: [],
    users_pantries: [],
    pantries_invites: [],
    markets: [],
    purchases: [],
    pantry_products: [],
    categories: CATEGORY_NAMES.map((name, index) => ({id: index + 1, name})),
    grocery_lists: [],
    grocery_list_products: [],
});

const TABLE_FIELDS = {
    colors: ['id', 'name', 'hex_code'],
    pantries: ['id', 'title', 'location', 'location_name', 'color_id', 'share_invite_id'],
    users_pantries: ['user_id', 'pantry_id'],
    pantries_invites: ['id', 'share_invite', 'created_at', 'expires_at'],
    markets: ['id', 'cep', 'latitude', 'longitude', 'local_name'],
    purchases: ['id', 'title', 'location', 'market_id', 'purchase_date', 'total_price', 'total_products', 'is_finished', 'finish_date', 'qr_code_id', 'pantry_id'],
    pantry_products: ['id', 'name', 'quantity', 'current_quantity', 'is_in_pantry', 'content_value', 'unit_of_measure', 'price', 'brand', 'expiration_date', 'finish_date', 'is_deleted', 'purchase_id', 'category_id'],
    categories: ['id', 'name'],
    grocery_lists: ['id', 'name', 'date', 'location', 'market_id', 'suggestion', 'estimated_price', 'pantry_id', 'is_active'],
    grocery_list_products: ['id', 'name', 'quantity', 'content_value', 'unit_of_measure', 'is_taken', 'grocery_list_id', 'category_id'],
};

const byId = (rows, id) => rows.find((row) => row.id === id);
const categoryId = (name, categories) => categories.find((row) => row.name === name)?.id ?? categories[categories.length - 1]?.id ?? 1;
const displayColor = (value) => String(value ?? '').toLowerCase() === '#168a62' ? '#00DD00' : value;
const colorId = (value, colors) => colors.find((row) => String(displayColor(row.hex_code)).toLowerCase() === String(displayColor(value)).toLowerCase())?.id ?? colors[0]?.id ?? 1;

function normalizeDatabase(value) {
    const tableNames = Object.keys(TABLE_FIELDS);
    if (!value || typeof value !== 'object' || Object.keys(value).sort().join('|') !== [...tableNames].sort().join('|') || tableNames.some((name) => !Array.isArray(value[name]))) {
        throw new Error('O banco local não corresponde às tabelas do modelo recebido.');
    }
    for (const tableName of tableNames) {
        const expected = [...TABLE_FIELDS[tableName]].sort().join('|');
        if (value[tableName].some((row) => !row || Object.keys(row).sort().join('|') !== expected)) {
            throw new Error(`Os campos locais da tabela ${tableName} não correspondem ao modelo recebido.`);
        }
    }
    const ids = (tableName) => new Set(value[tableName].map((row) => row.id));
    const colorIds = ids('colors');
    const pantryIds = ids('pantries');
    const inviteIds = ids('pantries_invites');
    const purchaseIds = ids('purchases');
    const categoryIds = ids('categories');
    const groceryListIds = ids('grocery_lists');
    const marketIds = ids('markets');
    const duplicatePrimaryKey = tableNames.some((tableName) => {
        if (tableName === 'users_pantries') return false;
        const keys = value[tableName].map((row) => row.id);
        return new Set(keys).size !== keys.length;
    });
    const memberships = value.users_pantries.map((row) => `${row.user_id}:${row.pantry_id}`);
    if (duplicatePrimaryKey || new Set(memberships).size !== memberships.length || value.pantries.some((row) => !colorIds.has(row.color_id) || (row.share_invite_id != null && !inviteIds.has(row.share_invite_id)) || (row.location_name != null && typeof row.location_name !== 'string')) || value.markets.some((row) => !/^\d{8}$/.test(String(row.cep ?? '')) || ((row.latitude == null) !== (row.longitude == null)) || (row.latitude != null && (!Number.isFinite(row.latitude) || row.latitude < -90 || row.latitude > 90)) || (row.longitude != null && (!Number.isFinite(row.longitude) || row.longitude < -180 || row.longitude > 180))) || value.users_pantries.some((row) => !pantryIds.has(row.pantry_id)) || value.purchases.some((row) => !pantryIds.has(row.pantry_id) || (row.market_id != null && !marketIds.has(row.market_id))) || value.pantry_products.some((row) => !purchaseIds.has(row.purchase_id) || !categoryIds.has(row.category_id)) || value.grocery_lists.some((row) => !pantryIds.has(row.pantry_id) || (row.market_id != null && !marketIds.has(row.market_id))) || value.grocery_list_products.some((row) => !groceryListIds.has(row.grocery_list_id) || !categoryIds.has(row.category_id))) {
        throw new Error('Os vínculos locais não correspondem às relações do modelo recebido.');
    }
    return value;
}

let uncertainWrite = null;
let pendingInitialization = null;
const localMetadataByDatabase = new WeakMap();

function normalizeLocalMetadata(value) {
    if (value == null) return {listCheckout: {}};
    if (typeof value !== 'object' || Array.isArray(value) || Object.keys(value).join('|') !== 'listCheckout' || !value.listCheckout || typeof value.listCheckout !== 'object' || Array.isArray(value.listCheckout)) {
        throw new Error('Os metadados locais são inválidos. Os dados foram preservados.');
    }
    for (const entry of Object.values(value.listCheckout)) {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry) || Object.keys(entry).sort().join('|') !== 'finishedAt|purchaseId' || !(entry.purchaseId === null || typeof entry.purchaseId === 'string') || typeof entry.finishedAt !== 'string') throw new Error('Os metadados locais são inválidos. Os dados foram preservados.');
    }
    return value;
}

export function getDatabaseLocalMetadata(database) {
    return localMetadataByDatabase.get(database) ?? {listCheckout: {}};
}

async function persistDatabase(database, localMetadata = getDatabaseLocalMetadata(database)) {
    if (uncertainWrite) throw new Error('DATABASE_WRITE_UNCERTAIN');
    try {
        if (await AsyncStorage.getItem(PENDING_WRITE_KEY)) throw new Error('DATABASE_WRITE_UNCERTAIN');
    } catch {
        throw new Error('DATABASE_WRITE_UNCERTAIN');
    }
    const normalized = normalizeDatabase(database);
    const operationId = Crypto.randomUUID();
    const metadata = normalizeLocalMetadata(localMetadata);
    const payload = JSON.stringify({
        version: CURRENT_SCHEMA_VERSION, operationId, tables: normalized, localMetadata: metadata
    });
    await AsyncStorage.setItem(PENDING_WRITE_KEY, operationId);
    try {
        await AsyncStorage.setItem(DATABASE_KEY, payload);
    } catch (error) {
        let stored;
        try {
            stored = await AsyncStorage.getItem(DATABASE_KEY);
        } catch {
            uncertainWrite = {operationId};
            throw new Error('DATABASE_WRITE_UNCERTAIN');
        }
        if (stored === payload) {
            await AsyncStorage.removeItem(PENDING_WRITE_KEY).catch(() => {
            });
            return normalized;
        }
        await AsyncStorage.removeItem(PENDING_WRITE_KEY).catch(() => {
        });
        throw error;
    }
    await AsyncStorage.removeItem(PENDING_WRITE_KEY).catch(() => {
    });
    return normalized;
}

function migrateV13Tables(tables) {
    const categories = emptyTables().categories;
    const nextIdByLegacyId = new Map(tables.categories.map((row) => [row.id, categoryId(V13_CATEGORY_MAP[row.name] ?? 'outros', categories)]));
    const remap = (row) => ({...row, category_id: nextIdByLegacyId.get(row.category_id)});
    return {
        ...tables,
        categories,
        pantry_products: tables.pantry_products.map(remap),
        grocery_list_products: tables.grocery_list_products.map(remap),
    };
}

async function initializeDatabase(expectedSerializedDatabase, migration = null) {
    if (!pendingInitialization) {
        const initialization = (async () => {
            if (uncertainWrite || await AsyncStorage.getItem(PENDING_WRITE_KEY)) throw new Error('DATABASE_WRITE_UNCERTAIN');
            // AsyncStorage has no compare-and-swap. Recheck the value immediately before
            // initializing so an already-committed database is never replaced by a stale read.
            if (await AsyncStorage.getItem(DATABASE_KEY) !== expectedSerializedDatabase) return null;
            if (!migration) return persistDatabase(emptyTables());
            const migrated = await persistDatabase(migration.tables, migration.localMetadata);
            localMetadataByDatabase.set(migrated, migration.localMetadata);
            return migrated;
        })();
        const trackedInitialization = initialization.finally(() => {
            if (pendingInitialization === trackedInitialization) pendingInitialization = null;
        });
        pendingInitialization = trackedInitialization;
    }
    const initialized = await pendingInitialization;
    return initialized ?? readDatabase();
}

function validateEnvelope(parsed, hasEnvelope) {
    if (!hasEnvelope) return;
    const envelopeKeys = Object.keys(parsed).sort().join('|');
    if ((!['tables|version', 'operationId|tables|version', 'localMetadata|operationId|tables|version'].includes(envelopeKeys)) || typeof parsed.version !== 'number' || (Object.hasOwn(parsed, 'operationId') && (typeof parsed.operationId !== 'string' || !parsed.operationId))) {
        throw new Error('O banco local não corresponde ao formato esperado. Os dados foram preservados.');
    }
}

export async function readDatabase() {
    const serializedDatabase = await AsyncStorage.getItem(DATABASE_KEY);
    if (serializedDatabase === null) return initializeDatabase(null);

    let parsed;
    try {
        parsed = JSON.parse(serializedDatabase);
    } catch (error) {
        if (error instanceof SyntaxError) throw new Error('Não foi possível ler os dados locais. Os dados foram preservados.');
        throw error;
    }
    const hasEnvelope = parsed && typeof parsed === 'object' && (Object.hasOwn(parsed, 'version') || Object.hasOwn(parsed, 'tables'));
    // Current-schema installations may still store the version in a separate key.
    const serializedVersion = hasEnvelope ? parsed.version : await AsyncStorage.getItem(VERSION_KEY);
    const storedVersion = Number(serializedVersion);
    if (serializedVersion === null || serializedVersion === '' || !Number.isInteger(storedVersion) || storedVersion < 1) {
        throw new Error('Não foi possível identificar a versão do banco local. Os dados foram preservados.');
    }
    if (storedVersion > CURRENT_SCHEMA_VERSION) {
        throw new Error('O banco local foi criado por uma versão mais recente do aplicativo. Os dados foram preservados.');
    }
    if (storedVersion === 13) {
        validateEnvelope(parsed, hasEnvelope);
        const legacyTables = normalizeDatabase(hasEnvelope ? parsed.tables : parsed);
        const localMetadata = normalizeLocalMetadata(hasEnvelope ? parsed.localMetadata : null);
        return initializeDatabase(serializedDatabase, {tables: migrateV13Tables(legacyTables), localMetadata});
    }
    if (storedVersion < CURRENT_SCHEMA_VERSION) {
        if (!RESETTABLE_SCHEMA_VERSIONS.has(storedVersion)) {
            throw new Error('A versão do banco local é desconhecida. Os dados foram preservados.');
        }
        if (storedVersion === 12) {
            validateEnvelope(parsed, hasEnvelope);
            normalizeDatabase(hasEnvelope ? parsed.tables : parsed);
            normalizeLocalMetadata(hasEnvelope ? parsed.localMetadata : null);
        }
        return initializeDatabase(serializedDatabase);
    }
    validateEnvelope(parsed, hasEnvelope);
    const database = normalizeDatabase(hasEnvelope ? parsed.tables : parsed);
    localMetadataByDatabase.set(database, normalizeLocalMetadata(hasEnvelope ? parsed.localMetadata : null));
    return database;
}

export async function writeDatabase(database) {
    if (pendingInitialization) await pendingInitialization;
    await persistDatabase(database);
}

let pendingUpdate = Promise.resolve();

function enqueueUpdate(operation) {
    const queued = pendingUpdate.then(operation);
    pendingUpdate = queued.catch(() => {
    });
    return queued;
}

export function updateDatabase(update) {
    return enqueueUpdate(async () => {
        let pendingOperation;
        try {
            pendingOperation = uncertainWrite?.operationId ?? await AsyncStorage.getItem(PENDING_WRITE_KEY);
        } catch {
            throw new Error('DATABASE_WRITE_UNCERTAIN');
        }
        if (pendingOperation) {
            let stored;
            try {
                stored = JSON.parse(await AsyncStorage.getItem(DATABASE_KEY));
            } catch {
                throw new Error('DATABASE_WRITE_UNCERTAIN');
            }
            if (stored !== null && typeof stored !== 'object') {
                throw new Error('DATABASE_WRITE_UNCERTAIN');
            }
            try {
                if (stored === null) {
                    // No database was written by the pending initialization.
                } else if (Object.hasOwn(stored, 'tables')) {
                    if (stored.version !== CURRENT_SCHEMA_VERSION) throw new Error('Invalid version');
                    normalizeDatabase(stored.tables);
                } else {
                    if (await AsyncStorage.getItem(VERSION_KEY) !== String(CURRENT_SCHEMA_VERSION)) throw new Error('Invalid version');
                    normalizeDatabase(stored);
                }
            } catch {
                throw new Error('DATABASE_WRITE_UNCERTAIN');
            }
            const committed = stored?.operationId === pendingOperation;
            try {
                await AsyncStorage.removeItem(PENDING_WRITE_KEY);
            } catch {
                throw new Error('DATABASE_WRITE_UNCERTAIN');
            }
            uncertainWrite = null;
            throw new Error(committed ? 'DATABASE_PREVIOUS_WRITE_COMMITTED' : 'DATABASE_PREVIOUS_WRITE_NOT_COMMITTED');
        }
        const database = await readDatabase();
        const localMetadata = JSON.parse(JSON.stringify(getDatabaseLocalMetadata(database)));
        const nextDatabase = await update(database, localMetadata);
        const listIds = new Set(nextDatabase.grocery_lists.map((list) => list.id));
        for (const listId of Object.keys(localMetadata.listCheckout)) {
            if (!listIds.has(listId)) delete localMetadata.listCheckout[listId];
        }
        await persistDatabase(nextDatabase, localMetadata);
    });
}

export function resolveColor(database, id) {
    const color = byId(database.colors, id);
    return color ? {...color, hex_code: displayColor(color.hex_code)} : color;
}

export function resolveCategory(database, id) {
    return byId(database.categories, id);
}

export function getColorId(database, hex) {
    return colorId(hex, database.colors);
}

export function getCategoryId(database, name) {
    return categoryId(name, database.categories);
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const SESSION_KEY = 'faltaoque.session.api.v1';
const LEGACY_SESSION_KEY = 'faltaoque.session.accountId';
const OPTIONS = {keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY};
const invalidationListeners = new Set();
let mutationQueue = Promise.resolve();

function mutate(operation) {
    const pending = mutationQueue.then(operation);
    mutationQueue = pending.catch(() => {});
    return pending;
}

export function subscribeSessionInvalidation(listener) {
    invalidationListeners.add(listener);
    return () => invalidationListeners.delete(listener);
}

function parseSession(value) {
    const session = JSON.parse(value);
    if (!session || typeof session.token !== 'string' || !session.token ||
        typeof session.account?.id !== 'string' || !session.account.id ||
        typeof session.expiration !== 'string' || !Number.isFinite(Date.parse(session.expiration))) {
        throw new Error('INVALID_SESSION');
    }
    return session;
}

async function readSession() {
    const secured = await SecureStore.getItemAsync(SESSION_KEY, OPTIONS);
    const legacy = await AsyncStorage.getItem(SESSION_KEY);
    if (secured) {
        const session = parseSession(secured);
        if (legacy !== null) await AsyncStorage.removeItem(SESSION_KEY);
        return session;
    }
    if (!legacy) return null;
    const session = parseSession(legacy);
    await SecureStore.setItemAsync(SESSION_KEY, legacy, OPTIONS);
    await AsyncStorage.removeItem(SESSION_KEY);
    return session;
}

export function getSession() {
    // Reading can migrate the legacy value, so it shares the mutation queue.
    return mutate(readSession);
}

export function saveSession(session) {
    return mutate(async () => {
        // Remove the old unencrypted copy before committing the new secure session.
        await AsyncStorage.removeItem(SESSION_KEY);
        await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session), OPTIONS);
    });
}

export function replaceSession(token, session, {preserveAccount = false} = {}) {
    return mutate(async () => {
        const current = await readSession();
        if (!current || current.token !== token || current.account.id !== session.account.id) return null;
        if (preserveAccount) session = {...session, account: current.account};
        await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session), OPTIONS);
        return session;
    });
}

async function removeSession() {
    await AsyncStorage.removeItem(SESSION_KEY);
    await SecureStore.deleteItemAsync(SESSION_KEY, OPTIONS);
    await SecureStore.deleteItemAsync(LEGACY_SESSION_KEY, OPTIONS);
}

export function clearSession() {
    return mutate(removeSession);
}

export function invalidateSession(token) {
    return mutate(async () => {
        const current = await readSession();
        // A delayed response from an old login must never end the new session.
        if (!current || current.token !== token) return false;
        await removeSession();
        invalidationListeners.forEach((listener) => listener(current.account.id));
        return true;
    });
}

export async function checkSessionExpiration() {
    const session = await getSession();
    if (session && Date.parse(session.expiration) <= Date.now()) {
        await invalidateSession(session.token);
    }
}

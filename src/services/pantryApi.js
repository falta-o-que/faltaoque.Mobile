import {fetchWithConnectivity, reportConnectionFailure} from './connectivityService';
import {getSession, invalidateSession} from '../repositories/sessionRepository';
import {refreshSession} from './authService';

const API_REQUEST_TIMEOUT_MS = 15000;

function apiUrl() {
    const url = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
    if (!url || !/^https?:\/\//i.test(url)) throw new Error('API_NOT_CONFIGURED');
    return url;
}

async function authenticatedToken(accountId) {
    if (typeof accountId !== 'string' || !accountId) throw new Error('UNAUTHENTICATED');
    const session = await getSession();
    if (!session || typeof session.token !== 'string' || !session.token ||
        typeof session.account?.id !== 'string' || !session.account.id) {
        throw new Error('UNAUTHENTICATED');
    }
    if (session.account.id !== accountId) throw new Error('ACCOUNT_MISMATCH');
    if (Date.parse(session.expiration) <= Date.now()) {
        await invalidateSession(session.token);
        throw new Error('UNAUTHENTICATED');
    }
    const refreshed = await refreshSession(accountId);
    if (!refreshed) throw new Error('UNAUTHENTICATED');
    return refreshed.token;
}

async function request(path, {accountId, body, method = 'GET'} = {}) {
    const token = await authenticatedToken(accountId);
    const controller = new AbortController();
    let timeoutId;
    const timeout = new Promise((_, reject) => {
        timeoutId = setTimeout(() => {
            reportConnectionFailure();
            reject(new Error('API_REQUEST_TIMEOUT'));
            controller.abort();
        }, API_REQUEST_TIMEOUT_MS);
    });

    try {
        const response = await Promise.race([
            fetchWithConnectivity(`${apiUrl()}${path}`, {
                method,
                headers: {
                    Accept: 'application/json',
                    ...(body ? {'Content-Type': 'application/json'} : {}),
                    Authorization: `Bearer ${token}`,
                },
                ...(body ? {body: JSON.stringify(body)} : {}),
                signal: controller.signal,
            }),
            timeout,
        ]);
        if (!response.ok) {
            if (response.status === 401) await invalidateSession(token);
            const error = new Error('API_REQUEST_FAILED');
            error.status = response.status;
            throw error;
        }
        if (response.status === 204) return null;
        const rawBody = await Promise.race([response.text(), timeout]);
        if (!rawBody.trim()) return null;
        try {
            return JSON.parse(rawBody);
        } catch {
            throw new Error('INVALID_API_RESPONSE');
        }
    } finally {
        clearTimeout(timeoutId);
    }
}

export {request as requestAuthenticated};

function pantryBody({cep, color, title}) {
    return {title, cep, color};
}

export function listColors(accountId) {
    return request('/colors', {accountId});
}

export function listPantries(accountId) {
    return request('/users/pantries', {accountId});
}

export function getPantry({accountId, pantryId}) {
    return request(`/pantries/${encodeURIComponent(pantryId)}`, {accountId});
}

export function createPantry({accountId, cep, color, title}) {
    return request('/pantries', {accountId, method: 'POST', body: pantryBody({cep, color, title})});
}

export function updatePantry({accountId, pantryId, cep, color, title}) {
    return request(`/pantries/${encodeURIComponent(pantryId)}`, {
        accountId, method: 'PUT', body: pantryBody({cep, color, title}),
    });
}

export function deletePantry({accountId, pantryId}) {
    return request(`/pantries/${encodeURIComponent(pantryId)}`, {accountId, method: 'DELETE'});
}

import {fetchWithConnectivity, reportConnectionFailure} from './connectivityService';
import {clearSession, getSession, invalidateSession, replaceSession, saveSession} from '../repositories/sessionRepository';

const refreshes = new Map();
const REFRESH_WINDOW_MS = 5 * 60 * 1000;

function normalizeAvatarColor(value) {
    return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function apiUrl() {
    const url = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
    if (!url || !/^https?:\/\//i.test(url)) throw new Error('API_NOT_CONFIGURED');
    return url;
}

async function performRequest(path, {method = 'GET', body, token, signal} = {}) {
    const response = await fetchWithConnectivity(`${apiUrl()}${path}`, {
        method, signal,
        headers: {'Accept': 'application/json', ...(body ? {'Content-Type': 'application/json'} : {}),
            ...(token ? {Authorization: `Bearer ${token}`} : {})},
        ...(body ? {body: JSON.stringify(body)} : {}),
    });
    if (!response.ok) {
        const error = new Error('API_REQUEST_FAILED');
        error.status = response.status;
        throw error;
    }
    return response.json();
}

async function request(path, options) {
    const controller = new AbortController();
    let timer;
    try {
        return await Promise.race([
            performRequest(path, {...options, signal: controller.signal}),
            new Promise((_, reject) => {
                timer = setTimeout(() => {
                    reportConnectionFailure();
                    controller.abort();
                    reject(new Error('API_REQUEST_TIMEOUT'));
                }, 15000);
            }),
        ]);
    } finally { clearTimeout(timer); }
}

function validUser(user) {
    return user && typeof user.id === 'string' && user.id && typeof user.name === 'string' &&
        typeof user.email === 'string' && user.isActive !== false;
}

function normalizeExpiration(value) {
    if (typeof value !== 'string') return null;
    const match = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2}):(\d{2})$/.exec(value);
    if (match) {
        const [, day, month, year, hour, minute, second] = match;
        const utc = Date.UTC(+year, +month - 1, +day, +hour + 3, +minute, +second);
        const local = new Date(utc - 3 * 60 * 60 * 1000);
        if (local.getUTCFullYear() !== +year || local.getUTCMonth() !== +month - 1 ||
            local.getUTCDate() !== +day || local.getUTCHours() !== +hour ||
            local.getUTCMinutes() !== +minute || local.getUTCSeconds() !== +second) return null;
        return new Date(utc).toISOString();
    }
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return null;
    const utc = Date.parse(value);
    return Number.isFinite(utc) ? new Date(utc).toISOString() : null;
}

async function publicAccount(user) {
    if (!validUser(user)) throw new Error('INVALID_API_RESPONSE');
    const colors = await request('/colors');
    if (!Array.isArray(colors)) throw new Error('COLOR_CATALOG_UNAVAILABLE');
    const matches = colors.filter((color) => color?.id === user.avatar && /^#[0-9a-f]{6}$/i.test(color.hexCode));
    if (matches.length !== 1) throw new Error('AVATAR_COLOR_UNAVAILABLE');
    return {id: user.id, name: user.name, email: user.email, avatarColor: matches[0].hexCode.toUpperCase()};
}

export async function login({email, password}) {
    let result;
    try {
        result = await request('/auth/login', {method: 'POST', body: {email: email.trim().toLowerCase(), password}});
    } catch (error) {
        if (error.status === 401) throw new Error('INVALID_CREDENTIALS');
        if (error.status === 404) throw new Error('LOGIN_ENDPOINT_UNAVAILABLE');
        throw error;
    }
    const expiration = normalizeExpiration(result?.expiration);
    if (typeof result?.token !== 'string' || !result.token || !validUser(result.user) ||
        !expiration || Date.parse(expiration) <= Date.now()) throw new Error('INVALID_API_RESPONSE');
    const account = await publicAccount(result.user);
    await saveSession({token: result.token, account, expiration, supportsEmailChange: result.subject === result.user.id});
    return account;
}

export async function register({name, email, avatarColor, password}) {
    const colors = await request('/colors');
    if (!Array.isArray(colors)) throw new Error('COLOR_CATALOG_UNAVAILABLE');
    const matches = colors.filter((color) => Number.isInteger(color?.id) && color.id > 0 &&
        normalizeAvatarColor(color.hexCode) && normalizeAvatarColor(color.hexCode) === normalizeAvatarColor(avatarColor));
    if (matches.length !== 1) throw new Error('AVATAR_COLOR_UNAVAILABLE');
    let user;
    try {
        user = await request('/auth/sign-up', {method: 'POST', body: {
            name: name.trim(), email: email.trim().toLowerCase(), password, avatar: matches[0].id,
        }});
    } catch (error) {
        if (error.status === 409) throw new Error('EMAIL_ALREADY_EXISTS');
        throw error;
    }
    if (!validUser(user)) throw new Error('ACCOUNT_CREATED_SESSION_FAILED');
    try {
        return await login({email, password});
    } catch {
        throw new Error('ACCOUNT_CREATED_SESSION_FAILED');
    }
}

export async function refreshSession(accountId) {
    const session = await getSession();
    if (!session) return null;
    if (accountId && session.account.id !== accountId) throw new Error('ACCOUNT_MISMATCH');
    if (Date.parse(session.expiration) <= Date.now()) {
        await invalidateSession(session.token);
        return null;
    }
    if (Date.parse(session.expiration) - Date.now() > REFRESH_WINDOW_MS) return session;
    if (refreshes.has(session.token)) return refreshes.get(session.token);
    const pending = (async () => {
        let result;
        try {
            result = await request('/auth/refresh', {token: session.token});
        } catch (error) {
            if (error.status === 401) await invalidateSession(session.token);
            throw error;
        }
        const expiration = normalizeExpiration(result?.expiration);
        if (typeof result?.token !== 'string' || !result.token || !expiration ||
            Date.parse(expiration) <= Date.now() || !validUser(result.user) ||
            result.user.id !== session.account.id) throw new Error('INVALID_API_RESPONSE');
        // Commit only if logout or a new login has not replaced this session.
        return replaceSession(session.token, {...session, token: result.token, expiration, supportsEmailChange: result.subject === result.user.id}, {preserveAccount: true});
    })();
    refreshes.set(session.token, pending);
    try { return await pending; }
    finally { refreshes.delete(session.token); }
}

export async function restoreSession(onSessionInvalid) {
    if (!await getSession()) return null;
    let session;
    try {
        session = await refreshSession();
    } catch (error) {
        if (error.status !== 401) throw error;
        if (!await getSession()) onSessionInvalid?.();
        return null;
    }
    if (!session) {
        if (!await getSession()) onSessionInvalid?.();
        return null;
    }
    let user;
    try {
        user = await request('/users/me', {token: session.token});
    } catch (error) {
        if (error.status === 401) {
            if (await invalidateSession(session.token)) onSessionInvalid?.();
            return null;
        }
        throw error;
    }
    if (!validUser(user) || user.id !== session.account.id) throw new Error('INVALID_API_RESPONSE');
    const account = await publicAccount(user);
    const saved = await replaceSession(session.token, {...session, account});
    return saved ? account : null;
}

export async function updateProfile({accountId, name, email, avatarColor, password = ''} = {}) {
    const session = await refreshSession(accountId);
    if (!session || session.account.id !== accountId) throw new Error('UNAUTHENTICATED');
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (normalizedEmail !== session.account.email?.trim().toLowerCase() && !session.supportsEmailChange) {
        throw new Error('PROFILE_EMAIL_CHANGE_UNAVAILABLE');
    }
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 50 ||
        typeof password !== 'string' || (password && (password.length < 8 || password.length > 20))) {
        throw new Error('INVALID_PROFILE');
    }
    const colors = await request('/colors');
    if (!Array.isArray(colors)) throw new Error('COLOR_CATALOG_UNAVAILABLE');
    const matches = colors.filter(color => Number.isInteger(color?.id) && color.id > 0 &&
        normalizeAvatarColor(color.hexCode) === normalizeAvatarColor(avatarColor));
    if (!/^#[0-9a-f]{6}$/i.test(avatarColor) || matches.length !== 1) throw new Error('AVATAR_COLOR_UNAVAILABLE');
    let user;
    try {
        user = await request('/users', {method: 'PUT', token: session.token, body: {
            name: name.trim(), email: normalizedEmail, avatar: matches[0].id,
            ...(password ? {password} : {}),
        }});
    } catch (error) {
        if (error.status === 401) await invalidateSession(session.token);
        if (error.status === 409) throw new Error('EMAIL_ALREADY_EXISTS');
        if (error.status && error.status < 500) throw error;
        const uncertain = new Error('PROFILE_REMOTE_OUTCOME_UNKNOWN');
        uncertain.cause = error;
        throw uncertain;
    }
    if (!validUser(user) || user.id !== accountId || user.email?.toLowerCase() !== normalizedEmail) {
        throw new Error('PROFILE_REMOTE_OUTCOME_UNKNOWN');
    }
    const returnedColors = colors.filter(color => color?.id === user.avatar && /^#[0-9a-f]{6}$/i.test(color.hexCode));
    if (returnedColors.length !== 1) throw new Error('PROFILE_REMOTE_OUTCOME_UNKNOWN');
    const account = {id: user.id, name: user.name, email: user.email, avatarColor: returnedColors[0].hexCode.toUpperCase()};
    let saved;
    try { saved = await replaceSession(session.token, {...session, account}); }
    catch (cause) { const error = new Error('PROFILE_REMOTE_OUTCOME_UNKNOWN'); error.cause = cause; throw error; }
    if (!saved) {
        const current = await getSession();
        throw new Error(current?.account?.id === accountId ? 'PROFILE_REMOTE_OUTCOME_UNKNOWN' : 'UNAUTHENTICATED');
    }
    return account;
}

export async function logout() {
    await clearSession();
}

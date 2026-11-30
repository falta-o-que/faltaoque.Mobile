const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {transformSync} = require('@babel/core');

let session = {token: 'token-1', account: {id: 'account-1'}};
let response = {status: 200, body: '{}'};
let calls = [];
let fetchImplementation;

class TimerHarness {
    constructor() {
        this.nextId = 1;
        this.timers = new Map();
    }

    setTimeout(callback, delay) {
        const id = this.nextId++;
        this.timers.set(id, {callback, delay});
        return id;
    }

    clearTimeout(id) {
        this.timers.delete(id);
    }

    fireNext() {
        const entry = this.timers.entries().next().value;
        assert.ok(entry, 'a timeout must be scheduled');
        const [id, timer] = entry;
        this.timers.delete(id);
        timer.callback();
        return timer.delay;
    }
}

function loadPantryApi() {
    const source = fs.readFileSync(path.resolve(__dirname, '../src/services/pantryApi.js'), 'utf8');
    const {code} = transformSync(source, {
        babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-modules-commonjs'],
    });
    const module = {exports: {}};
    new Function('require', 'module', 'exports', code)((name) => {
        if (name === './authService') return {refreshSession: async () => session};
        if (name === './connectivityService') return {fetchWithConnectivity: (...args) => fetch(...args), reportConnectionFailure() {}};
        if (name === '../repositories/sessionRepository') return {
            getSession: async () => session,
            invalidateSession: async token => { if (session?.token === token) session = null; },
        };
        throw new Error(`Unexpected import ${name}`);
    }, module, module.exports);
    return module.exports;
}

process.env.EXPO_PUBLIC_API_URL = 'http://localhost:8080///';
global.fetch = async (url, options) => {
    calls.push({url, options});
    if (fetchImplementation) return fetchImplementation(url, options);
    return {
        ok: response.status >= 200 && response.status < 300,
        status: response.status,
        text: async () => response.body,
    };
};

const api = loadPantryApi();

function nextResponse(body, status = 200) {
    response = {status, body: body === undefined ? '' : JSON.stringify(body)};
}

function lastCall() {
    return calls.at(-1);
}

function assertAuthenticated(call, method = 'GET') {
    assert.equal(call.options.method, method);
    assert.equal(call.options.headers.Accept, 'application/json');
    assert.equal(call.options.headers.Authorization, 'Bearer token-1');
}

async function flushPromises() {
    await Promise.resolve();
    await Promise.resolve();
}

(async () => {
    const colors = [{id: 2, name: 'Verde', hexCode: '#00DD00'}];
    nextResponse(colors);
    assert.deepEqual(await api.listColors('account-1'), colors);
    assert.equal(lastCall().url, 'http://localhost:8080/colors');
    assertAuthenticated(lastCall());

    const pantries = [{id: 'pantry-1', title: 'Casa', cep: '01001000', color: 2}];
    nextResponse(pantries);
    assert.deepEqual(await api.listPantries('account-1'), pantries);
    assert.equal(lastCall().url, 'http://localhost:8080/users/pantries');
    assertAuthenticated(lastCall());

    nextResponse(pantries[0]);
    assert.deepEqual(await api.getPantry({accountId: 'account-1', pantryId: 'pantry / 1'}), pantries[0]);
    assert.equal(lastCall().url, 'http://localhost:8080/pantries/pantry%20%2F%201');
    assertAuthenticated(lastCall());

    nextResponse(pantries[0]);
    await api.createPantry({
        accountId: 'account-1', title: 'Casa', cep: '01001000', color: 2,
    });
    assert.equal(lastCall().url, 'http://localhost:8080/pantries');
    assertAuthenticated(lastCall(), 'POST');
    assert.equal(lastCall().options.headers['Content-Type'], 'application/json');
    assert.deepEqual(JSON.parse(lastCall().options.body), {title: 'Casa', cep: '01001000', color: 2});

    nextResponse({...pantries[0], title: 'Apartamento'});
    await api.updatePantry({
        accountId: 'account-1', pantryId: 'pantry-1', title: 'Apartamento', cep: null, color: 4,
    });
    assert.equal(lastCall().url, 'http://localhost:8080/pantries/pantry-1');
    assertAuthenticated(lastCall(), 'PUT');
    assert.deepEqual(JSON.parse(lastCall().options.body), {title: 'Apartamento', cep: null, color: 4});

    nextResponse(undefined);
    assert.equal(await api.deletePantry({accountId: 'account-1', pantryId: 'pantry-1'}), null);
    assert.equal(lastCall().url, 'http://localhost:8080/pantries/pantry-1');
    assertAuthenticated(lastCall(), 'DELETE');
    assert.equal(lastCall().options.body, undefined);

    const callCount = calls.length;
    await assert.rejects(api.listPantries('account-2'), /ACCOUNT_MISMATCH/);
    assert.equal(calls.length, callCount, 'account mismatch must fail before the network request');

    session = null;
    await assert.rejects(api.listColors('account-1'), /UNAUTHENTICATED/);
    assert.equal(calls.length, callCount, 'missing session must fail before the network request');
    session = {token: 'token-1', account: {id: 'account-1'}};

    const activeSession = session;
    nextResponse({}, 403);
    await assert.rejects(api.listPantries('account-1'), error => error.status === 403);
    assert.equal(session, activeSession, 'permission denial preserves session');
    nextResponse({}, 401);
    await assert.rejects(api.listPantries('account-1'), error => error.status === 401);
    assert.equal(session, null, '401 invalidates session');
    session = {...activeSession, expiration: '2000-01-01T00:00:00Z'};
    const beforeExpiry = calls.length;
    await assert.rejects(api.listPantries('account-1'), /UNAUTHENTICATED/);
    assert.equal(calls.length, beforeExpiry, 'expired session never reaches network');
    assert.equal(session, null);
    session = activeSession;

    nextResponse({message: 'not found'}, 404);
    await assert.rejects(api.getPantry({accountId: 'account-1', pantryId: 'missing'}), (error) => {
        assert.equal(error.message, 'API_REQUEST_FAILED');
        assert.equal(error.status, 404);
        return true;
    });

    response = {status: 200, body: 'not-json'};
    await assert.rejects(api.listPantries('account-1'), /INVALID_API_RESPONSE/);

    const configuredUrl = process.env.EXPO_PUBLIC_API_URL;
    delete process.env.EXPO_PUBLIC_API_URL;
    await assert.rejects(api.listPantries('account-1'), /API_NOT_CONFIGURED/);
    process.env.EXPO_PUBLIC_API_URL = configuredUrl;

    const originalSetTimeout = global.setTimeout;
    const originalClearTimeout = global.clearTimeout;
    const timers = new TimerHarness();
    global.setTimeout = timers.setTimeout.bind(timers);
    global.clearTimeout = timers.clearTimeout.bind(timers);
    try {
        let fetchSignal;
        fetchImplementation = (_url, options) => {
            fetchSignal = options.signal;
            return new Promise(() => {});
        };
        const pendingFetch = api.listPantries('account-1');
        await flushPromises();
        assert.equal(timers.fireNext(), 15000);
        await assert.rejects(pendingFetch, /API_REQUEST_TIMEOUT/);
        assert.equal(fetchSignal.aborted, true, 'timeout must abort a pending fetch');
        assert.equal(timers.timers.size, 0, 'fetch timeout must be cleared');

        fetchImplementation = null;
        nextResponse(pantries);
        assert.deepEqual(await api.listPantries('account-1'), pantries,
            'a request after a timeout must still succeed');
        assert.equal(timers.timers.size, 0, 'successful request must clear its timeout');

        let bodySignal;
        fetchImplementation = (_url, options) => {
            bodySignal = options.signal;
            return Promise.resolve({
                ok: true,
                status: 200,
                text: () => new Promise(() => {}),
            });
        };
        const pendingBody = api.listPantries('account-1');
        await flushPromises();
        assert.equal(timers.fireNext(), 15000);
        await assert.rejects(pendingBody, /API_REQUEST_TIMEOUT/);
        assert.equal(bodySignal.aborted, true, 'timeout must abort while the body is pending');
        assert.equal(timers.timers.size, 0, 'body timeout must be cleared');
    } finally {
        fetchImplementation = null;
        global.setTimeout = originalSetTimeout;
        global.clearTimeout = originalClearTimeout;
    }

    console.log('pantry-api tests passed');
})().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});

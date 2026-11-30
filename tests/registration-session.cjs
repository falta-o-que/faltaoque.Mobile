const assert = require('node:assert/strict');
const fs = require('node:fs');
const {transformSync} = require('@babel/core');
let session = null;
let status = 200;
let colorStatus = 200;
let calls = [];
let failSave = false;
let failNetwork = false;
let catalog = [{id: 17, hexCode: '#ABCDEF'}, {id: 8, hexCode: '#aabbcc'}];
const user = {id: 'user-1', name: 'Pessoa', email: 'a@example.test', avatar: 17, isActive: true};
const expiryDate = new Date(Date.now() + 3600000);
const backendDate = new Date(expiryDate.getTime() - 3 * 60 * 60 * 1000);
const pad = n => String(n).padStart(2, '0');
let expiry = `${pad(backendDate.getUTCDate())}/${pad(backendDate.getUTCMonth() + 1)}/${backendDate.getUTCFullYear()} ${pad(backendDate.getUTCHours())}:${pad(backendDate.getUTCMinutes())}:${pad(backendDate.getUTCSeconds())}`;
const deps = {
    './connectivityService': {fetchWithConnectivity: (...args) => fetch(...args), reportConnectionFailure() {}},
    '../repositories/sessionRepository': {
        getSession: async () => session,
        invalidateSession: async token => {
            if (session?.token !== token) return false;
            session = null;
            return true;
        },
        replaceSession: async (token, next) => {
            if (session?.token !== token) return null;
            session = next;
            return next;
        }, saveSession: async s => {
            if (failSave) throw Error('write');
            session = s;
        }, clearSession: async () => {
            session = null;
        }
    },
};
process.env.EXPO_PUBLIC_API_URL = 'http://localhost:8080';
global.fetch = async (url, options) => {
    calls.push({url, options});
    if (failNetwork) throw Error('network');
    const responseStatus = url.endsWith('/colors') ? colorStatus : status;
    if (url.endsWith('/auth/sign-up') && status === 200) user.avatar = JSON.parse(options.body).avatar;
    return {
        ok: responseStatus === 200,
        status: responseStatus,
        json: async () => url.endsWith('/colors') ? catalog : url.endsWith('/auth/login') ? {
            token: 'token', expiration: expiry, user
        } : user
    };
};
const source = fs.readFileSync(require('node:path').resolve(__dirname, '../src/services/authService.js'), 'utf8');
const code = transformSync(source, {
    babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-modules-commonjs']
}).code;
const mod = {exports: {}};
new Function('require', 'module', 'exports', code)(name => deps[name], mod, mod.exports);
const auth = mod.exports;
(async () => {
    let account = await auth.register({
        name: ' Pessoa ', email: 'A@example.test', password: 'password', avatarColor: '#abcdef'
    });
    assert.equal(account.avatarColor, '#ABCDEF');
    assert.equal(calls[0].url, 'http://localhost:8080/colors');
    assert.deepEqual(JSON.parse(calls[1].options.body), {
        name: 'Pessoa', email: 'a@example.test', password: 'password', avatar: 17
    });
    assert.equal(session.token, 'token');
    assert.equal(Date.parse(session.expiration), Math.floor(expiryDate.getTime() / 1000) * 1000);
    const validExpiry = expiry;
    expiry = '31/02/2099 12:00:00';
    await assert.rejects(auth.login({email: 'a@example.test', password: 'password'}), /INVALID_API_RESPONSE/);
    expiry = '01/01/2000 00:00:00';
    await assert.rejects(auth.login({email: 'a@example.test', password: 'password'}), /INVALID_API_RESPONSE/);
    expiry = validExpiry;
    catalog = [{id: 2, hexCode: '#00DD00'}];
    calls = [];
    account = await auth.register({
        name: 'Pessoa', email: 'a@example.test', password: 'password', avatarColor: '#00DD00'
    });
    assert.equal(JSON.parse(calls[1].options.body).avatar, 2);
    assert.equal(account.avatarColor, '#00DD00');
    catalog = [{id: 17, hexCode: '#abcdef'}];
    user.avatar = 17;
    catalog.push({id: 8, hexCode: '#AABBCC'});
    user.avatar = 8;
    assert.equal((await auth.login({email: 'a@example.test', password: 'password'})).avatarColor, '#AABBCC');
    user.avatar = 999;
    await assert.rejects(auth.login({email: 'a@example.test', password: 'password'}), /AVATAR_COLOR_UNAVAILABLE/);
    user.avatar = 17;
    calls = [];
    account = await auth.restoreSession();
    assert.equal(account.id, 'user-1');
    assert.equal(calls[0].url, 'http://localhost:8080/users/me');
    assert.equal(calls[0].options.headers.Authorization, 'Bearer token');
    colorStatus = 401;
    await assert.rejects(auth.restoreSession(), error => error.status === 401);
    assert.equal(session.token, 'token');
    colorStatus = 403;
    await assert.rejects(auth.restoreSession(), error => error.status === 403);
    assert.equal(session.token, 'token');
    colorStatus = 200;
    failNetwork = true;
    await assert.rejects(auth.restoreSession(), /network/);
    assert.equal(session.token, 'token');
    failNetwork = false;
    calls = [];
    await assert.rejects(auth.register({
        name: 'Pessoa', email: 'a@example.test', password: 'password', avatarColor: '#000000'
    }), /AVATAR_COLOR_UNAVAILABLE/);
    assert.equal(calls.length, 1);
    catalog = [{id: 17, hexCode: '#abcdef'}, {id: 18, hexCode: '#abcdef'}];
    await assert.rejects(auth.register({
        name: 'Pessoa', email: 'a@example.test', password: 'password', avatarColor: '#abcdef'
    }), /AVATAR_COLOR_UNAVAILABLE/);
    catalog = [{id: 17, hexCode: '#abcdef'}];
    status = 403;
    await assert.rejects(auth.restoreSession(), error => error.status === 403);
    assert.equal(session.token, 'token', '403 preserves valid session');
    status = 401;
    let invalidSessionNotices = 0;
    assert.equal(await auth.restoreSession(() => invalidSessionNotices++), null);
    assert.equal(invalidSessionNotices, 1);
    await assert.rejects(auth.login({email: 'a@example.test', password: 'wrongpass'}), /INVALID_CREDENTIALS/);
    status = 404;
    await assert.rejects(auth.login({email: 'a@example.test', password: 'password'}), /LOGIN_ENDPOINT_UNAVAILABLE/);
    status = 409;
    await assert.rejects(auth.register({
        name: 'Pessoa', email: 'a@example.test', password: 'password', avatarColor: '#abcdef'
    }), /EMAIL_ALREADY_EXISTS/);
    status = 200;
    failSave = true;
    await assert.rejects(auth.register({
        name: 'Pessoa', email: 'a@example.test', password: 'password', avatarColor: '#abcdef'
    }), /ACCOUNT_CREATED_SESSION_FAILED/);
    failSave = false;
    session = {token: 'old', account: user, expiration: new Date(0).toISOString()};
    assert.equal(await auth.restoreSession(() => invalidSessionNotices++), null);
    assert.equal(invalidSessionNotices, 2);
    await assert.rejects(auth.updateProfile({}), /PROFILE_API_UNAVAILABLE/);
    console.log('registration-session tests passed');
})().catch(error => {
    console.error(error);
    process.exitCode = 1;
});

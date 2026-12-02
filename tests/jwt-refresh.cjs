const assert = require('node:assert/strict');
const fs = require('node:fs');
const {transformSync} = require('@babel/core');
function compile(file, deps) {
    const {code} = transformSync(fs.readFileSync(file, 'utf8'), {babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-modules-commonjs']});
    const mod = {exports: {}};
    new Function('require', 'module', 'exports', code)(name => { if (!(name in deps)) throw Error(name); return deps[name]; }, mod, mod.exports);
    return mod.exports;
}
const key = 'faltaoque.session.api.v1', values = new Map();
let failWrite = false;
const repo = compile('src/repositories/sessionRepository.js', {
    '@react-native-async-storage/async-storage': {getItem: async () => null, removeItem: async () => {}},
    'expo-secure-store': {WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1, getItemAsync: async k => values.get(k) ?? null,
        setItemAsync: async (k,v) => { if (failWrite) throw Error('storage'); values.set(k,v); }, deleteItemAsync: async k => values.delete(k)},
});
const user = {id: 'a', name: 'Pessoa', email: 'a@example.test', avatar: 1};
const original = () => ({token: 'old', account: {id: 'a'}, expiration: new Date(Date.now()+60000).toISOString()});
const result = () => ({token: 'new', subject: user.id, user, expiration: new Date(Date.now()+7200000).toISOString()});
let calls = [], respond;
const auth = compile('src/services/authService.js', {
    '../repositories/sessionRepository': repo,
    './connectivityService': {reportConnectionFailure() {}, fetchWithConnectivity: async (url, options) => {
        calls.push({url, options});
        return respond(url, options);
    }},
});
process.env.EXPO_PUBLIC_API_URL = 'http://local.test';
const ok = body => ({ok: true, json: async () => body});
const denied = status => ({ok: false, status});
(async () => {
    let invalidNotices = 0;
    respond = () => { throw Error('empty session must not call the API'); };
    assert.equal(await auth.restoreSession(() => invalidNotices++), null);
    assert.equal(invalidNotices, 0, 'clean install opens login without an expired-session notice');
    assert.equal(calls.length, 0);
    let release;
    await repo.saveSession(original());
    respond = () => new Promise(resolve => {release = resolve;});
    const pending = [auth.refreshSession('a'), auth.refreshSession('a')];
    await new Promise(setImmediate);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'http://local.test/auth/refresh');
    assert.equal(calls[0].options.method, 'GET');
    assert.equal(calls[0].options.headers.Authorization, 'Bearer old');
    release(ok(result()));
    assert.deepEqual((await Promise.all(pending)).map(s => s.token), ['new', 'new']);
    assert.equal((await repo.getSession()).token, 'new');
    calls=[];
    await auth.refreshSession('a');
    assert.equal(calls.length, 0, 'fresh token needs no renewal');
    await assert.rejects(auth.refreshSession('b'), /ACCOUNT_MISMATCH/);
    for (const status of [403, 500]) {
        await repo.saveSession(original()); respond = () => denied(status);
        await assert.rejects(auth.refreshSession(), e => e.status === status);
        assert.equal((await repo.getSession()).token, 'old');
    }
    respond = () => {throw Error('network');};
    await assert.rejects(auth.refreshSession(), /network/);
    assert.equal((await repo.getSession()).token, 'old');
    respond = () => ok({...result(), user: {...user, id: 'b'}});
    await assert.rejects(auth.refreshSession(), /INVALID_API_RESPONSE/);
    assert.equal((await repo.getSession()).token, 'old');
    respond = () => ok(result()); failWrite=true;
    await assert.rejects(auth.refreshSession(), /storage/); failWrite=false;
    assert.equal((await repo.getSession()).token, 'old');
    for (const action of ['logout', 'login']) {
        await repo.saveSession(original());
        respond = () => new Promise(resolve => {release=resolve;});
        const refresh = auth.refreshSession(); await new Promise(setImmediate);
        if (action === 'logout') await repo.clearSession();
        else await repo.saveSession({...original(), token: 'other-login', account: {id: 'b'}});
        release(ok(result()));
        assert.equal(await refresh, null);
        assert.equal((await repo.getSession())?.token, action === 'logout' ? undefined : 'other-login');
    }
    await repo.saveSession(original()); respond=()=>denied(401);
    await assert.rejects(auth.refreshSession(), e=>e.status===401);
    assert.equal(await repo.getSession(), null);
    await repo.saveSession({...original(), expiration: new Date(0).toISOString()});
    calls=[]; assert.equal(await auth.refreshSession(), null); assert.equal(calls.length,0);
    await repo.saveSession({...original(), expiration: result().expiration});
    calls=[];
    respond=url=>ok(url.endsWith('/colors') ? [{id:1,hexCode:'#00DD00'}] : user);
    assert.equal((await auth.restoreSession()).name,'Pessoa');
    assert.equal(calls[0].url,'http://local.test/users/me');
    assert.equal((await repo.getSession()).account.avatarColor,'#00DD00');
    await repo.saveSession({...await repo.getSession(), supportsEmailChange: true});
    const beforeProfile = await repo.getSession();
    const profile = {accountId:'a', name:' Novo nome ', email:user.email, avatarColor:'#00DD00'};
    let updateBody;
    respond=(url,options)=> {
        if(url.endsWith('/colors')) return ok([{id:1,hexCode:'#00DD00'}]);
        assert.equal(url,'http://local.test/users'); assert.equal(options.method,'PUT');
        updateBody=JSON.parse(options.body); return ok({...user,name:updateBody.name,email:updateBody.email});
    };
    const updated=await auth.updateProfile(profile);
    assert.equal(updated.name,'Novo nome');
    assert.equal(Object.hasOwn(updateBody,'password'),false,'blank password must be omitted');
    assert.equal(updateBody.avatar,1);
    assert.equal((await repo.getSession()).account.name,'Novo nome');
    await auth.updateProfile({...profile,password:'NewPass123!'});
    assert.equal(updateBody.password,'NewPass123!');
    assert.equal(JSON.stringify(await repo.getSession()).includes('NewPass123!'),false);
    const changed = await auth.updateProfile({...profile,email:' Changed@example.test '});
    assert.equal(changed.email,'changed@example.test');
    assert.equal((await repo.getSession()).account.email,'changed@example.test');
    await repo.saveSession(beforeProfile);
    respond=(url)=>url.endsWith('/colors')?ok([{id:1,hexCode:'#00DD00'}]):denied(409);
    await assert.rejects(auth.updateProfile({...profile,email:'taken@example.test'}),/EMAIL_ALREADY_EXISTS/);
    assert.equal((await repo.getSession()).account.email,user.email);
    respond=(url)=>{ if(url.endsWith('/colors')) return ok([{id:1,hexCode:'#00DD00'}]); throw Error('network'); };
    await assert.rejects(auth.updateProfile({...profile,email:'changed@example.test'}),/PROFILE_REMOTE_OUTCOME_UNKNOWN/);
    assert.equal((await repo.getSession()).account.email,user.email);
    respond=(url)=>url.endsWith('/colors')?ok([{id:1,hexCode:'#00DD00'}]):ok({...user,email:'other@example.test'});
    await assert.rejects(auth.updateProfile({...profile,email:'changed@example.test'}),/PROFILE_REMOTE_OUTCOME_UNKNOWN/);
    assert.equal((await repo.getSession()).account.email,user.email);
    calls=[];
    await assert.rejects(auth.updateProfile({...profile,accountId:'b'}),/ACCOUNT_MISMATCH/);
    assert.equal(calls.length,0,'wrong account never reaches API');
    await repo.saveSession({...beforeProfile, supportsEmailChange: false});
    await assert.rejects(auth.updateProfile({...profile,email:'changed@example.test'}),/PROFILE_EMAIL_CHANGE_UNAVAILABLE/);
    await repo.saveSession(beforeProfile);
    respond=()=>ok([{id:1,hexCode:'#00DD00'},{id:2,hexCode:'#00DD00'}]);
    await assert.rejects(auth.updateProfile(profile),/AVATAR_COLOR_UNAVAILABLE/);
    respond=(url)=>url.endsWith('/colors')?ok([{id:1,hexCode:'#00DD00'}]):denied(403);
    await assert.rejects(auth.updateProfile(profile),e=>e.status===403);
    assert.equal((await repo.getSession()).token,beforeProfile.token);
    respond=(url)=>url.endsWith('/colors')?ok([{id:1,hexCode:'#00DD00'}]):denied(401);
    await assert.rejects(auth.updateProfile(profile),e=>e.status===401);
    assert.equal(await repo.getSession(),null);
    await repo.saveSession(beforeProfile);
    respond=(url)=>url.endsWith('/colors')?ok([{id:1,hexCode:'#00DD00'}]):new Promise(resolve=>{release=resolve;});
    const lateProfile=auth.updateProfile(profile); await new Promise(setImmediate);
    await repo.clearSession(); release(ok({...user,name:'Resposta antiga'}));
    await assert.rejects(lateProfile,/UNAUTHENTICATED/);
    assert.equal(await repo.getSession(),null,'late profile update cannot restore logged-out session');
    console.log('jwt-refresh and profile API tests passed');
})().catch(error=>{console.error(error);process.exitCode=1;});

const assert = require('node:assert/strict');
const fs = require('node:fs');
const {transformSync} = require('@babel/core');
const tick = () => new Promise(resolve => setImmediate(resolve));
const defer = () => { let resolve, reject; const promise = new Promise((yes,no) => {resolve=yes; reject=no;}); return {promise,resolve,reject}; };
function compile(file, mocks) {
    const {code} = transformSync(fs.readFileSync(file,'utf8'), {babelrc:false,configFile:false,
        plugins:[['@babel/plugin-transform-react-jsx',{runtime:'automatic'}], '@babel/plugin-transform-modules-commonjs']});
    const module={exports:{}};
    new Function('require','module','exports',code)(name => {
        if (!(name in mocks)) throw Error('Unexpected import '+name);
        return mocks[name];
    }, module, module.exports);
    return module.exports;
}
async function serviceTests() {
    const api=compile('src/services/connectivityService.js', {});
    process.env.EXPO_PUBLIC_API_URL='https://api.example.test';
    let calls=[];
    global.fetch=async (url, options) => {calls.push({url,options});return {status:403};};
    await api.fetchWithConnectivity('/private');
    assert.equal(api.getConnectionState().blocked,false,'403 is not a connection failure');
    global.fetch=async () => {throw Error('offline');};
    await assert.rejects(api.fetchWithConnectivity('/write',{method:'POST'}),/offline/);
    assert.equal(api.getConnectionState().blocked,true);
    const old=defer(); calls=[];
    global.fetch=(url,options) => {calls.push({url,options});return old.promise;};
    const first=api.checkConnection();
    assert.equal(api.checkConnection(),first,'simultaneous retries share one probe');
    api.reportConnectionFailure();
    old.resolve({status:200}); await first;
    assert.equal(api.getConnectionState().blocked,true,'late success cannot override newer disconnection');
    global.fetch=async (url,options) => {calls.push({url,options});return {status:200};};
    await api.checkConnection();
    assert.equal(api.getConnectionState().blocked,false);
    assert.ok(calls.every(call=>call.url==='https://api.example.test/colors'));
    assert.ok(calls.every(call=>!call.options.method && !call.options.body),'recovery never replays a write');
    global.fetch=async ()=>({status:503});
    await api.fetchWithConnectivity('/private');
    assert.equal(api.getConnectionState().blocked,true,'server unavailable uses gate');
    const originalSet=global.setTimeout, originalClear=global.clearTimeout;
    let fire, signal;
    global.setTimeout=(callback,delay)=>{assert.equal(delay,10000);fire=callback;return 1;};
    global.clearTimeout=()=>{};
    global.fetch=(_url,options)=>{signal=options.signal;return new Promise(()=>{});};
    try { const checking=api.checkConnection();fire();await checking;
        assert.equal(signal.aborted,true);assert.equal(api.getConnectionState().checking,false);
        assert.equal(api.getConnectionState().blocked,true);
    } finally {global.setTimeout=originalSet;global.clearTimeout=originalClear;}
}
async function gateTests() {
    let state={blocked:false,checking:false}, subscriber, onNetwork, onResume, cleanups=[];
    let initial=defer(), probes=0, removed=0, slots=[], cursor=0;
    const effects=[];
    const node=(type,props)=>({type,props:props||{}});
    const styles=new Proxy({}, {get:(_,key)=>key==='__esModule'?false:key});
    const gate=compile('src/components/ConnectionGate/index.js', {
        react:{
            useState(value){const i=cursor++;if(!(i in slots))slots[i]=typeof value==='function'?value():value;
                return [slots[i],next=>{slots[i]=next;}];},
            useRef(value){const i=cursor++;if(!(i in slots))slots[i]={current:value};return slots[i];},
            useEffect(effect){if(!cleanups.length)effects.push(effect);},
        },
        'react/jsx-runtime':{jsx:node,jsxs:node,Fragment:'Fragment'},
        'react-native':{Modal:'Modal',ActivityIndicator:'ActivityIndicator',AppState:{addEventListener:(_event,fn)=>{onResume=fn;return {remove(){removed++;}};}}},
        'expo-network':{getNetworkStateAsync:()=>initial.promise,addNetworkStateListener:fn=>{onNetwork=fn;return {remove(){removed++;}};}},
        '../../contexts/AppPreferencesContext':{useAppPreferences:()=>({language:'pt-BR',t:key=>key})},
        '../../services/connectivityService':{
            getConnectionState:()=>state,subscribeConnection:fn=>{subscriber=fn;return ()=>{subscriber=null;};},
            checkConnection:async()=>{probes++;},reportConnectionFailure:()=>{state={...state,blocked:true};subscriber?.(state);},
        }, './styles':styles,'../PantryLoadError/styles':styles,
    }).default;
    function render(){cursor=0;return gate({children:'APP'});}
    function modal(tree){return tree.props.children.find(child=>child.type==='Modal');}
    render();effects.forEach(fn=>cleanups.push(fn()));
    onNetwork({isConnected:false});
    initial.resolve({isConnected:true,isInternetReachable:true});await tick();
    let tree=render();
    assert.equal(modal(tree).props.visible,true,'disconnect blocks entire app');
    assert.equal(probes,0,'stale initial state cannot unblock newer disconnection');
    assert.equal(tree.props.children[0].props.children,'APP','gate preserves mounted app and drafts');
    assert.equal(tree.props.children[0].props.importantForAccessibility,'no-hide-descendants');
    modal(tree).props.onRequestClose();assert.equal(modal(render()).props.visible,true,'back cannot bypass gate');
    onNetwork({isConnected:true,isInternetReachable:true});assert.equal(probes,1,'reconnection probes API');
    initial=defer();onResume('active');initial.resolve({isConnected:true});await tick();assert.equal(probes,2);
    cleanups.forEach(fn=>fn());assert.equal(removed,2);assert.equal(subscriber,null);
}
(async()=>{await serviceTests();await gateTests();console.log('connectivity tests passed');})().catch(error=>{console.error(error);process.exitCode=1;});

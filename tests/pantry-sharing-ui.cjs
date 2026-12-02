const assert=require('node:assert/strict');
const fs=require('node:fs');
const {transformSync}=require('@babel/core');
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {resolve,reject,promise};};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function harness(exportName){
 let account='a',cursor=0,slots=[],effects=[],callbacks=[],read=[],joins=[],creates=[],joined=0;
 const node=(type,props)=>({type,props:props??{}});
 const components=new Proxy({},{get:(_,k)=>k==='__esModule'?false:String(k)});
 const component=name=>({__esModule:true,default:name});
 const mocks={react:{
 useState(initial){let i=cursor++;if(!(i in slots))slots[i]=initial;return [slots[i],value=>{slots[i]=typeof value==='function'?value(slots[i]):value;}];},
 useRef(initial){let i=cursor++;if(!(i in slots))slots[i]={current:initial};return slots[i];},
 useEffect(callback,deps){let i=cursor++;if(!effects[i]||deps.some((v,k)=>v!==effects[i].deps[k])){effects[i]?.cleanup?.();effects[i]={deps};callbacks.push(()=>{effects[i].cleanup=callback();});}}
 },'react/jsx-runtime':{jsx:node,jsxs:node,Fragment:'Fragment'},'react-native':{Modal:'Modal',Alert:{alert(){}},Share:{share:async()=>{}}},
 '../../contexts/AuthContext':{useAuth:()=>({account:{id:account}})},'../../contexts/AppPreferencesContext':{useAppPreferences:()=>({t:k=>k,language:'pt-BR'})},
 '../../assets/icons/export':components,'../FormField':component('FormField'),'../ButtonClick':component('ButtonClick'),'../ModalActionButton':component('ModalActionButton'),'../CreatePantryModal/styles':components,'./styles':components,
 '../../services/pantrySharingService':{readSharing:()=>{let d=deferred();read.push(d);return d.promise;},joinSharingInvite:()=>{let d=deferred();joins.push(d);return d.promise;},createSharingInvite:()=>{let d=deferred();creates.push(d);return d.promise;}}
 };
 const {code}=transformSync(fs.readFileSync('src/components/PantrySharing/index.js','utf8'),{babelrc:false,configFile:false,plugins:[['@babel/plugin-transform-react-jsx',{runtime:'automatic'}],'@babel/plugin-transform-modules-commonjs']});
 const module={exports:{}};
 new Function('require','module','exports',code)(name=>{
 if(name in mocks)return mocks[name];throw new Error(name);
 },module,module.exports);
 let tree;
 return {read,joins,creates,setAccount:a=>{account=a;},joined:()=>joined,render(){cursor=0;tree=module.exports[exportName]({visible:true,pantry:{id:'p',name:'Casa'},showInvite:true,onJoined:()=>joined++});const pending=callbacks;callbacks=[];pending.forEach(cb=>cb());return tree;},find(type){let found=[];function walk(value){if(!value)return;if(Array.isArray(value))return value.forEach(walk);if(value.type===type)found.push(value);walk(value.props?.children);}walk(tree);return found;}};
}
(async()=>{
 const h=harness('JoinPantryModal');h.render();h.find('FormField')[0].props.onChangeText('12345678-1234-4234-9234-123456789abc');h.render();
 const press=h.find('ButtonClick')[0].props.onPress;const a=press(),b=press();assert.equal(h.joins.length,1);h.joins[0].resolve({id:'p'});await Promise.all([a,b]);assert.equal(h.joined(),1);
 const late=harness('JoinPantryModal');late.render();late.find('FormField')[0].props.onChangeText('code');late.render();const operation=late.find('ButtonClick')[0].props.onPress();late.setAccount('b');late.render();late.joins[0].resolve({id:'p'});await operation;assert.equal(late.joined(),0,'late results after an account change must not navigate');
 const panel=harness('PantryMembersPanel');panel.render();assert.equal(panel.read.length,1);panel.setAccount('b');panel.render();panel.read[0].resolve({members:[{id:'a',name:'Old',avatarColor:'#168a62'}],invite:null});await tick();panel.render();assert.equal(panel.find('ButtonClick').length,0,'previous account cannot enable invitation actions');
 panel.read[1].resolve({members:[{id:'b',name:'Current',avatarColor:'#168a62'},{id:'c',name:'Member',avatarColor:'#168a62'}],invite:null});await tick();panel.render();const invite=panel.find('ButtonClick')[0].props.onPress;const x=invite(),y=invite();assert.equal(panel.creates.length,1);panel.creates[0].reject(new Error('SHARING_OUTCOME_UNKNOWN'));await Promise.all([x,y]);panel.render();assert.equal(panel.find('ButtonClick')[0].props.disabled,true,'uncertain writes require an explicit refresh');
 assert.equal(panel.find('UsersIcon').length, 1);
 assert.equal(panel.find('RemoveUserIcon').length, 1);
 console.log('pantry-sharing-ui passed: submit locks, account-change lifecycle, uncertain writes and participant icons');
})().catch(e=>{console.error(e);process.exitCode=1;});

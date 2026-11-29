const assert = require('node:assert/strict');
const fs = require('node:fs');
const {transformSync} = require('@babel/core');

const tick = () => new Promise((resolve) => setImmediate(resolve));
const defer = () => {
    let resolve, reject;
    const promise = new Promise((yes, no) => {
        resolve = yes;
        reject = no;
    });
    return {promise, resolve, reject};
};

function renderHarness(file) {
    const slots = [];
    const pending = [];
    const alerts = [];
    let connectionListener, blocked = false;
    let cursor = 0, focusEffect = null, focusCallback = null, cleanup = null;
    const node = (type, props) => ({type, props: props || {}});
    const components = new Proxy({}, {get: (_, key) => key === '__esModule' ? false : String(key)});
    const defaultComponent = (name) => ({__esModule: true, default: name});
    const mocks = {
        react: {
            useState(initial) {
                const index = cursor++;
                if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial;
                return [slots[index], (value) => {
                    slots[index] = typeof value === 'function' ? value(slots[index]) : value;
                }];
            },
            useRef(initial) {
                const index = cursor++;
                if (!(index in slots)) slots[index] = {current: initial};
                return slots[index];
            },
            useEffect() {
                cursor++;
            },
            useCallback(fn, deps) {
                const index = cursor++;
                if (!slots[index] || deps.some((value, dependency) => value !== slots[index].deps[dependency])) {
                    slots[index] = {fn, deps};
                }
                return slots[index].fn;
            },
        },
        'react/jsx-runtime': {jsx: node, jsxs: node, Fragment: 'Fragment'},
        'react-native': {
            ActivityIndicator: 'ActivityIndicator',
            Alert: {alert(...args) { alerts.push(args); }},
            RefreshControl: 'RefreshControl',
        },
        'expo-notifications': {addNotificationReceivedListener: () => ({remove() {}})},
        '@react-navigation/native': {
            useFocusEffect(fn) {
                if (fn !== focusCallback) focusEffect = fn;
            },
        },
        '../../assets/icons/export': components,
        '../../contexts/AuthContext': {useAuth: () => ({account: {id: 'account-1'}})},
        '../../contexts/AppPreferencesContext': {useAppPreferences: () => ({t: (key) => key})},
        '../../navigation/routes': {AUTHENTICATED_ROUTES: {}},
        '../../services/pantryService': {
            listPantries() {
                const item = defer();
                pending.push(item);
                return item.promise;
            },
            createPantry: async (data) => ({...data, id: 'created'}),
            updatePantry: async ({pantryId, ...changes}) => ({...changes, id: pantryId}),
            deletePantry: async () => undefined,
        },
        '../../services/notificationService': {
            syncDeviceNotifications: async () => ({unreadCount: 0}),
            listNotifications: async () => [],
        },
        '../../utils/userErrors': {showUserErrorAlert() {}},
        '../../services/connectivityService': {getConnectionState: () => ({blocked}), subscribeConnection: listener => {connectionListener = listener; return () => {connectionListener = null;};}},
        './styles': components,
    };
    const {code} = transformSync(fs.readFileSync(file, 'utf8'), {
        babelrc: false,
        configFile: false,
        plugins: [['@babel/plugin-transform-react-jsx', {runtime: 'automatic'}], '@babel/plugin-transform-modules-commonjs'],
    });
    const module = {exports: {}};
    new Function('require', 'module', 'exports', code)((name) => {
        if (Object.hasOwn(mocks, name)) return mocks[name];
        if (name === '../../components/CreatePantryModal') return {
            ...defaultComponent('CreatePantryModal'), PantryFormModal: 'PantryFormModal',
        };
        if (name.startsWith('../../components/') || name.startsWith('../')) {
            return defaultComponent(name.split('/').pop());
        }
        throw new Error(`Unexpected import ${name}`);
    }, module, module.exports);

    return {
        alerts,
        pending,
        connection(value) { blocked = value; connectionListener?.({blocked}); },
        render() {
            cursor = 0;
            return module.exports.default({navigation: {navigate() {}, setParams() {}}, route: {params: {}}});
        },
        focus() {
            focusCallback = focusEffect;
            cleanup = focusCallback();
            focusEffect = null;
        },
        refocus() {
            cleanup?.();
            cleanup = focusCallback();
        },
    };
}

function findAll(tree, type, result = []) {
    if (Array.isArray(tree)) {
        tree.forEach((child) => findAll(child, type, result));
        return result;
    }
    if (!tree || typeof tree !== 'object') return result;
    if (tree.type === type) result.push(tree);
    findAll(tree.props?.children, type, result);
    return result;
}

const find = (tree, type) => findAll(tree, type)[0] ?? null;

async function testRefresh(file) {
    const harness = renderHarness(file);
    harness.render();
    harness.focus();
    harness.pending[0].resolve([{id: 'old', name: 'Existing pantry'}]);
    await tick();

    let tree = harness.render();
    let control = find(tree, 'PantryList').props.refreshControl;
    assert.equal(control.type, 'RefreshControl', `${file}: list must use RefreshControl`);
    assert.equal(control.props.refreshing, false);

    control.props.onRefresh();
    control.props.onRefresh();
    assert.equal(harness.pending.length, 2, `${file}: concurrent refresh gestures must share one request`);
    tree = harness.render();
    assert.equal(find(tree, 'PantryList').props.refreshControl.props.refreshing, true);
    assert.equal(find(tree, 'PantryCard').props.name, 'Existing pantry', `${file}: refresh must preserve visible items`);

    harness.pending[1].reject(new Error('offline'));
    await tick();
    tree = harness.render();
    assert.equal(find(tree, 'PantryList').props.refreshControl.props.refreshing, false);
    assert.equal(find(tree, 'PantryCard'), null, `${file}: refresh error hides stale items without deleting data`);
    assert.ok(find(tree, 'LoadError'), `${file}: refresh error must use the existing error state`);

    find(tree, 'PantryList').props.refreshControl.props.onRefresh();
    const staleRequest = harness.pending[2];
    harness.refocus();
    const currentRequest = harness.pending[3];
    staleRequest.resolve([{id: 'stale', name: 'Stale pantry'}]);
    await tick();
    currentRequest.resolve([{id: 'fresh', name: 'Fresh pantry'}]);
    await tick();
    tree = harness.render();
    assert.equal(find(tree, 'PantryCard').props.name, 'Fresh pantry', `${file}: stale result after refocus must be ignored`);
}

async function testConnectionRecovery(file) {
    const harness = renderHarness(file);
    harness.render(); harness.focus();
    harness.connection(true);
    harness.connection(false);
    assert.equal(harness.pending.length, 2, 'recovery starts a fresh read');
    harness.pending[0].resolve([{id:'old', name:'Old response'}]);
    await tick();
    harness.pending[1].resolve([{id:'new', name:'Recovered pantry'}]);
    await tick();
    assert.equal(find(harness.render(), 'PantryCard').props.name, 'Recovered pantry');
}

async function testEmptyState(file) {
    const harness = renderHarness(file);
    harness.render();
    harness.focus();
    harness.pending[0].resolve([]);
    await tick();
    const tree = harness.render();
    assert.ok(find(tree, 'EmptyText'), `${file}: confirmed empty state must remain visible`);
    assert.equal(find(tree, 'PantryList').props.refreshControl.type, 'RefreshControl', `${file}: empty state must remain refreshable`);
}

async function testMutationWinsOverPendingList(file) {
    const createHarness = renderHarness(file);
    let tree = createHarness.render();
    createHarness.focus();
    await find(tree, 'CreatePantryModal').props.onCreate({name: 'Created locally', color: '#fff'});
    createHarness.pending[0].resolve([{id: 'stale', name: 'Stale pantry'}]);
    await tick();
    tree = createHarness.render();
    assert.deepEqual(findAll(tree, 'PantryCard').map((card) => card.props.name), ['Created locally'], `${file}: initial list must not overwrite create`);

    const failedCreateHarness = renderHarness(file);
    failedCreateHarness.render();
    failedCreateHarness.focus();
    failedCreateHarness.pending[0].reject(new Error('offline'));
    await tick();
    tree = failedCreateHarness.render();
    await find(tree, 'CreatePantryModal').props.onCreate({name: 'Created after error', color: '#fff'});
    tree = failedCreateHarness.render();
    assert.ok(find(tree, 'LoadError'), `${file}: create after failed list must keep the incomplete-list warning`);
    assert.equal(find(tree, 'PantryCard'), null, 'incomplete lists stay hidden until a successful read');

    const updateHarness = renderHarness(file);
    updateHarness.render();
    updateHarness.focus();
    updateHarness.pending[0].resolve([{id: 'existing', name: 'Before update'}]);
    await tick();
    tree = updateHarness.render();
    find(tree, 'PantryList').props.refreshControl.props.onRefresh();
    find(tree, 'PantryCard').props.onSettingsPress();
    tree = updateHarness.render();
    await find(tree, 'PantryFormModal').props.onSave({name: 'After update'});
    updateHarness.pending[1].resolve([{id: 'existing', name: 'Stale update'}]);
    await tick();
    tree = updateHarness.render();
    assert.equal(find(tree, 'PantryCard').props.name, 'After update', `${file}: pending refresh must not overwrite update`);

    const deleteHarness = renderHarness(file);
    deleteHarness.render();
    deleteHarness.focus();
    deleteHarness.pending[0].resolve([{id: 'existing', name: 'Delete me'}]);
    await tick();
    tree = deleteHarness.render();
    find(tree, 'PantryList').props.refreshControl.props.onRefresh();
    find(tree, 'PantryCard').props.onSettingsPress();
    tree = deleteHarness.render();
    find(tree, 'PantryFormModal').props.onDelete();
    await deleteHarness.alerts.at(-1)[2].find((action) => action.style === 'destructive').onPress();
    deleteHarness.pending[1].resolve([{id: 'existing', name: 'Stale delete'}]);
    await tick();
    tree = deleteHarness.render();
    assert.equal(find(tree, 'PantryCard'), null, `${file}: pending refresh must not restore deleted pantry`);
}

(async () => {
    const files = ['src/screens/HomeScreen/index.js', 'src/screens/PantriesScreen/index.js'];
    for (const file of files) {
        await testRefresh(file);
        await testConnectionRecovery(file);
        await testEmptyState(file);
        await testMutationWinsOverPendingList(file);
    }
    for (const file of ['src/screens/HomeScreen/styles.js', 'src/screens/PantriesScreen/styles.js']) {
        assert.match(fs.readFileSync(file, 'utf8'), /alwaysBounceVertical:\s*true/, `${file}: short and empty lists must be pullable on iOS`);
    }
    console.log('pantry-pull-to-refresh tests passed');
})().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});

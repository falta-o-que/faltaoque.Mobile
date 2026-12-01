const assert = require('node:assert/strict');
const fs = require('node:fs');
const {transformSync} = require('@babel/core');

const defer = () => {
    let resolve, reject;
    const promise = new Promise((yes, no) => {
        resolve = yes;
        reject = no;
    });
    return {promise, resolve, reject};
};

function createHarness(onCreate) {
    const slots = [];
    const effects = [];
    let cursor = 0;
    let stateChanged = false;
    let pendingEffects = [];

    const node = (type, props) => ({type, props: props ?? {}});
    const components = new Proxy({}, {get: (_, key) => key === '__esModule' ? false : String(key)});
    const defaultComponent = (name) => ({__esModule: true, default: name});
    const depsChanged = (previous, next) => !previous || !next || previous.length !== next.length || next.some((value, index) => value !== previous[index]);
    const react = {
        useState(initial) {
            const index = cursor++;
            if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial;
            return [slots[index], (value) => {
                const next = typeof value === 'function' ? value(slots[index]) : value;
                if (!Object.is(next, slots[index])) {
                    slots[index] = next;
                    stateChanged = true;
                }
            }];
        }, useRef(initial) {
            const index = cursor++;
            if (!(index in slots)) slots[index] = {current: initial};
            return slots[index];
        }, useEffect(callback, dependencies) {
            const index = cursor++;
            if (depsChanged(effects[index], dependencies)) {
                effects[index] = dependencies;
                pendingEffects.push(callback);
            }
        },
    };

    class AnimatedValue {
        interpolate() {
            return this;
        }
    }

    const mocks = {
        react,
        'react/jsx-runtime': {jsx: node, jsxs: node, Fragment: 'Fragment'},
        'react-native': {
            Animated: {
                Value: AnimatedValue, timing: () => ({
                    start: (callback) => callback?.({finished: true}), stop() {
                    }
                }),
            }, Easing: {out: (value) => value, cubic: 'cubic'}, Modal: 'Modal',
        },
        '../../assets/icons/export': components,
        '../../constants/colorOptions': {COLOR_OPTION_ROWS: [['#00F0FF']]},
        '../../contexts/AppPreferencesContext': {useAppPreferences: () => ({t: (key) => key})},
        '../DangerActionButton': defaultComponent('DangerActionButton'),
        '../FormField': defaultComponent('FormField'),
        '../ModalActionButton': defaultComponent('ModalActionButton'),
        '../PlaceSearchField': defaultComponent('PlaceSearchField'),
        '../../services/connectivityService': {getConnectionState: () => ({blocked: false}), subscribeConnection: () => () => {}},
        '../PantrySharing': {PantryMembersPanel: 'PantryMembersPanel'},
        '../../components/PantrySharing': {__esModule: true, default: 'PantrySharingModal', JoinPantryModal: 'JoinPantryModal'},
        './styles': components,
    };
    const {code} = transformSync(fs.readFileSync('src/components/CreatePantryModal/index.js', 'utf8'), {
        babelrc: false,
        configFile: false,
        plugins: [['@babel/plugin-transform-react-jsx', {runtime: 'automatic'}], '@babel/plugin-transform-modules-commonjs'],
    });
    const moduleObject = {exports: {}};
    new Function('require', 'module', 'exports', code)((name) => {
        if (Object.hasOwn(mocks, name)) return mocks[name];
        throw new Error(`Unexpected import ${name}`);
    }, moduleObject, moduleObject.exports);
    const Component = moduleObject.exports.PantryFormModal;

    function render() {
        let tree;
        let passes = 0;
        do {
            stateChanged = false;
            pendingEffects = [];
            cursor = 0;
            tree = Component({
                onCreate, onRequestClose() {
                }, visible: true
            });
            const callbacks = pendingEffects;
            pendingEffects = [];
            callbacks.forEach((callback) => callback());
            passes += 1;
            assert.ok(passes < 20, 'hook harness did not settle');
        } while (stateChanged);
        return tree;
    }

    return {render};
}

function find(tree, predicate) {
    if (Array.isArray(tree)) {
        return tree.map((child) => find(child, predicate)).find(Boolean) ?? null;
    }
    if (!tree || typeof tree !== 'object') return null;
    return predicate(tree) ? tree : find(tree.props?.children, predicate);
}

function fillRequiredFields(harness) {
    let tree = harness.render();
    find(tree, (item) => item.type === 'FormField').props.onChangeText('Casa');
    tree = harness.render();
    find(tree, (item) => item.type === 'ColorHeader').props.onPress();
    tree = harness.render();
    find(tree, (item) => item.type === 'ColorOption').props.onPress();
    return harness.render();
}

async function verifyLockReleases(settleFirstRequest) {
    const first = defer();
    const retry = defer();
    const requests = [first, retry];
    const payloads = [];
    const harness = createHarness((payload) => {
        payloads.push(payload);
        return requests[payloads.length - 1].promise;
    });
    const tree = fillRequiredFields(harness);
    const confirm = find(tree, (item) => item.type === 'ModalActionButton' && item.props.variant === 'confirm');

    const firstPress = confirm.props.onPress();
    const secondPress = confirm.props.onPress();
    assert.equal(payloads.length, 1, 'a second synchronous press must not submit again');
    assert.deepEqual(payloads[0], {
        color: '#00F0FF', name: 'Casa', location: null, locationName: null,
    });

    settleFirstRequest(first);
    await Promise.allSettled([firstPress, secondPress]);

    const retryPress = confirm.props.onPress();
    assert.equal(payloads.length, 2, 'the lock must release after the request settles');
    retry.resolve();
    await retryPress;
}

(async () => {
    await verifyLockReleases((request) => request.resolve());
    await verifyLockReleases((request) => request.reject(new Error('failed')));
    console.log('create-pantry-submit-lock tests passed');
})().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});

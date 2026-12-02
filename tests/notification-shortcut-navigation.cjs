const assert = require('node:assert/strict');
const fs = require('node:fs');
const {transformSync} = require('@babel/core');

function harness(file) {
    const slots = [];
    let cursor = 0;
    const effects = [];
    const calls = [];
    const alerts = [];
    const params = {};
    const keyboardEvents = {};
    const navigation = {
        navigate: (...args) => calls.push(args), setParams: (values) => Object.assign(params, values),
    };
    const node = (type, props) => ({type, props: props || {}});
    const components = new Proxy({}, {get: (_, key) => key === '__esModule' ? false : String(key)});
    const component = (name) => ({__esModule: true, default: name});
    const mocks = {
        react: {
            useState(initial) {
                const i = cursor++;
                if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial;
                return [slots[i], (next) => {
                    slots[i] = typeof next === 'function' ? next(slots[i]) : next;
                }];
            }, useRef(initial) {
                const i = cursor++;
                if (!(i in slots)) slots[i] = {current: initial};
                return slots[i];
            }, useCallback(fn) {
                cursor++;
                return fn;
            }, useEffect(fn, deps) {
                const i = cursor++;
                const old = slots[i];
                if (!old || !deps || deps.some((v, j) => v !== old.deps[j])) {
                    slots[i] = {deps};
                    effects.push(fn);
                }
            },
        },
        'react/jsx-runtime': {jsx: node, jsxs: node, Fragment: 'Fragment'},
        'react-native': {
            Keyboard: {isVisible: () => false, addListener: (event, callback) => { keyboardEvents[event] = callback; return {remove() { delete keyboardEvents[event]; }}; }},
            ActivityIndicator: 'ActivityIndicator', Alert: {
                alert(...args) { alerts.push(args); }
            }
        },
        'expo-notifications': {
            addNotificationReceivedListener: () => ({
                remove() {
                }
            })
        },
        '@react-navigation/native': {
            useFocusEffect() {
            }
        },
        '../../assets/icons/export': components,
        '../../contexts/AuthContext': {useAuth: () => ({account: {id: 'a'}})},
        '../../contexts/AppPreferencesContext': {useAppPreferences: () => ({t: (key) => key})},
        '../../navigation/routes': {
            AUTHENTICATED_ROUTES: {
                HOME: 'Home', PANTRIES: 'Pantries', GROCERY_PANTRY_PICKER: 'GroceryPantryPicker'
            }
        },
        '../../services/pantryService': {},
        '../../services/notificationService': {},
        '../../services/groceryListService': {},
        '../../utils/userErrors': {
            showUserErrorAlert() {
            }
        },
        './styles': components,
    };
    const {code} = transformSync(fs.readFileSync(file, 'utf8'), {
        babelrc: false,
        configFile: false,
        plugins: [['@babel/plugin-transform-react-jsx', {runtime: 'automatic'}], '@babel/plugin-transform-modules-commonjs']
    });
    const module = {exports: {}};
    new Function('require', 'module', 'exports', code)((name) => {
        if (Object.hasOwn(mocks, name)) return mocks[name];
        if (name === '../../components/CreatePantryModal') return {
            ...component('CreatePantryModal'), PantryFormModal: 'PantryFormModal'
        };
        if (name.startsWith('../../components/') || name.startsWith('../')) return component(name.split('/').pop());
        throw new Error(`Unexpected import: ${name}`);
    }, module, module.exports);
    return {
        calls, alerts, params, keyboardEvents, render() {
            cursor = 0;
            const tree = module.exports.default({navigation, route: {params}});
            while (effects.length) effects.shift()();
            return tree;
        },
    };
}

function all(tree, type, result = []) {
    if (Array.isArray(tree)) {
        tree.forEach((v) => all(v, type, result));
        return result;
    }
    if (!tree || typeof tree !== 'object') return result;
    if (tree.type === type) result.push(tree);
    all(tree.props?.children, type, result);
    return result;
}

const home = harness('src/screens/HomeScreen/index.js');
const sectionTypes = {
    pantry: 'PantrySection', notifications: 'NotificationsScreen', profile: 'ProfileScreen', settings: 'SettingsScreen',
};

function assertSelectedSection(section) {
    const tree = home.render();
    const selected = all(tree, 'QuickActionButton').filter((entry) => entry.props.selected);
    assert.deepEqual(selected.map((entry) => entry.props.accessibilityLabel), [`home.action.${section}`]);
    for (const [key, type] of Object.entries(sectionTypes)) {
        assert.equal(all(tree, type).length, key === section ? 1 : 0, `${key} content follows the selected section`);
    }
}

assertSelectedSection('pantry');
for (const section of ['settings', 'notifications', 'pantry', 'profile']) {
    home.params.section = section;
    home.render();
    assert.equal(home.params.section, undefined, 'handled section should be cleared');
    assertSelectedSection(section);
}
for (const section of ['pantry', 'notifications', 'settings', 'profile']) {
    all(home.render(), 'QuickActionButton')
        .find((entry) => entry.props.accessibilityLabel === `home.action.${section}`).props.onPress();
    assertSelectedSection(section);
}
home.params.section = 'invalid';
home.render();
assertSelectedSection('profile');
home.keyboardEvents.keyboardDidShow();
let keyboardTree = home.render();
assert.equal(all(keyboardTree, 'ProfileScreen').length, 1);
assert.equal(all(keyboardTree, 'GreetingRow').length, 0);
assert.equal(all(keyboardTree, 'Navbar').length, 0);
assert.equal(all(keyboardTree, 'Content')[0].props.$profileKeyboard, true);
home.keyboardEvents.keyboardDidHide();
keyboardTree = home.render();
assert.equal(all(keyboardTree, 'GreetingRow').length, 1);
assert.equal(all(keyboardTree, 'Navbar').length, 1);
assert.deepEqual(home.alerts, [], 'available sections, including profile, open without an unavailable-feature alert');
assert.deepEqual(home.calls, [], 'quick actions switch embedded content without navigating away from Home');
console.log('notification-shortcut-navigation tests passed');

const assert = require('node:assert/strict');
const fs = require('node:fs');
const {transformSync} = require('@babel/core');

let keyboardShown, cleanup, isVisible = false;
const scrollCalls = [];
const refs = [];
const makeNode = (type, props) => ({type, props: props ?? {}});
const styles = new Proxy({}, {get: (_, name) => name === '__esModule' ? false : String(name)});
const mocks = {
    react: {
        useState: value => [typeof value === 'function' ? value() : value, () => {}],
        useRef: value => { const ref = {current: value}; refs.push(ref); return ref; },
        useEffect: fn => { const result = fn(); if (!keyboardShown) return; if (!cleanup && result) cleanup = result; },
    },
    'react/jsx-runtime': {jsx: makeNode, jsxs: makeNode, Fragment: 'Fragment'},
    'react-native': {
        Alert: {}, Keyboard: {addListener: (_, fn) => { keyboardShown = fn; return {remove: () => { keyboardShown = null; }}; }, isVisible: () => isVisible},
        Animated: {Value: class { interpolate() { return {}; } }, timing: () => ({start() {}, stop() {}})},
        Easing: {out: () => {}, cubic: {}},
    },
    '../../assets/icons/export': styles,
    '../../contexts/AuthContext': {useAuth: () => ({account: {id: 'a'}, updateProfile() {}})},
    '../../contexts/AppPreferencesContext': {useAppPreferences: () => ({t: key => key})},
    '../../constants/colorOptions': {COLOR_OPTION_ROWS: []},
    '../../domain/authValidation': {}, '../../utils/userErrors': {}, './styles': styles,
};
const previousRequest = global.requestAnimationFrame, previousCancel = global.cancelAnimationFrame;
let nextFrame;
global.requestAnimationFrame = fn => { nextFrame = fn; return 1; };
global.cancelAnimationFrame = () => { nextFrame = null; };
try {
    const {code} = transformSync(fs.readFileSync('src/screens/ProfileScreen/index.js', 'utf8'), {
        babelrc: false, configFile: false, plugins: [['@babel/plugin-transform-react-jsx', {runtime: 'automatic'}], '@babel/plugin-transform-modules-commonjs'],
    });
    const mod = {exports: {}};
    new Function('require', 'module', 'exports', code)(name => {
        if (mocks[name]) return mocks[name];
        if (name.startsWith('../../components/')) return {__esModule: true, default: name.split('/').pop()};
        throw new Error(name);
    }, mod, mod.exports);
    const tree = mod.exports.default();
    const all = (node, type) => !node || typeof node !== 'object' ? [] : [ ...(node.type === type ? [node] : []), ...[].concat(node.props?.children ?? []).flatMap(child => all(child, type)) ];
    const scroll = all(tree, 'FormScroll')[0];
    scroll.props.ref.current = {getScrollResponder: () => ({scrollResponderScrollNativeHandleToKeyboard: (...args) => scrollCalls.push(args)})};
    const fields = all(tree, 'FormField');
    const editable = fields.filter(field => field.props.editable !== false);
    assert.equal(editable.length, 4);
    editable[2].props.onFocus({target: 42});
    keyboardShown(); nextFrame();
    assert.deepEqual(scrollCalls.pop(), [42, 24, true]);
    isVisible = true;
    editable[0].props.onFocus({target: 17}); nextFrame();
    assert.deepEqual(scrollCalls.pop(), [17, 24, true]);
    editable[0].props.onBlur(); keyboardShown(); nextFrame();
    assert.equal(scrollCalls.length, 0);
    cleanup();
    assert.equal(keyboardShown, null);
    console.log('profile-keyboard tests passed');
} finally {
    global.requestAnimationFrame = previousRequest;
    global.cancelAnimationFrame = previousCancel;
}

const fs = require('node:fs');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const {transformSync} = require('@babel/core');

function createHarness({mocks = {}} = {}) {
    const data = new Map();
    let failWrites = false;
    const storage = {
        getItem: async (key) => data.has(key) ? data.get(key) : null, setItem: async (key, value) => {
            if (failWrites) throw new Error('Storage unavailable');
            data.set(key, value);
        }, removeItem: async (key) => {
            data.delete(key);
        },
    };
    const cache = new Map();
    const mockModules = new Map(Object.entries(mocks).map(([file, module]) => [
        path.resolve(__dirname, '..', file.endsWith('.js') ? file : `${file}.js`), module,
    ]));

    function load(file) {
        const absolute = path.resolve(__dirname, '..', file);
        if (cache.has(absolute)) return cache.get(absolute).exports;
        const moduleObject = {exports: {}};
        cache.set(absolute, moduleObject);
        const {code} = transformSync(fs.readFileSync(absolute, 'utf8'), {
            babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-modules-commonjs'],
        });
        new Function('require', 'module', 'exports', code)((name) => {
            if (name === '@react-native-async-storage/async-storage') return storage;
            if (name === 'expo-crypto') return {randomUUID};
            if (name.startsWith('.')) {
                const dependency = path.resolve(path.dirname(absolute), `${name}.js`);
                if (mockModules.has(dependency)) return mockModules.get(dependency);
                return load(path.relative(path.resolve(__dirname, '..'), dependency));
            }
            return require(name);
        }, moduleObject, moduleObject.exports);
        return moduleObject.exports;
    }

    return {
        data, load, failWrites: (value) => {
            failWrites = value;
        }
    };
}

async function seed(harness) {
    const {createPantry} = harness.load('src/repositories/pantryRepository.js');
    await createPantry({id: 'p', accountId: 'a', name: 'Casa', color: '#00F0FF'});
}

module.exports = {createHarness, seed};

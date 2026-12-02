const assert = require('node:assert/strict');
const {createHarness} = require('./local-test-harness.cjs');

async function main() {
    const db = {
        purchases: [{id: 'purchase', pantry_id: 'p', market_id: 'm', purchase_date: '2026-01-01'}],
        pantry_products: [{purchase_id: 'purchase', name: 'Arroz branco', brand: 'Marca', quantity: 1, price: 10}],
        markets: [{id: 'm', cep: '04046400', latitude: -23.6, longitude: -46.6}], categories: [],
    };
    const harness = createHarness({mocks: {'src/storage/localDatabase': {readDatabase: async () => db},
        'src/utils/userErrors': {getUserErrorTranslationKey: () => null}}});
    const {getGroceryMarketSuggestions} = harness.load('src/services/groceryMarketSuggestionService.js');
    const previousFetch = global.fetch;
    const previousKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY = 'test';
    let resolveFetch, initial;
    global.fetch = () => new Promise((resolve) => { resolveFetch = resolve; });
    try {
        const pending = getGroceryMarketSuggestions({pantryId: 'p', pantryCep: '04046400',
            list: {pantryId: 'p', items: [{name: 'Arroz branco', quantity: 1}]},
            onInitialOptions: (options) => { initial = options; }});
        while (!resolveFetch) await new Promise((resolve) => setImmediate(resolve));
        assert.equal(initial[0].disabled, true);
        assert.equal(initial[1].candidate.estimate.estimatedPrice, 10);
        assert.equal(initial[2].candidate.brandCoverage.available, 1);
        resolveFetch({ok: true, json: async () => ({status: 'OK', results: [{geometry: {location: {lat: -23.6, lng: -46.6}}}]})});
        const final = await pending;
        assert.equal(final[0].disabled, false);
        assert.equal(final[1].candidate.estimate.estimatedPrice, initial[1].candidate.estimate.estimatedPrice);
    } finally {
        global.fetch = previousFetch;
        if (previousKey === undefined) delete process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
        else process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY = previousKey;
    }
    console.log('grocery-market-suggestions tests passed');
}
main().catch((error) => { console.error(error); process.exitCode = 1; });

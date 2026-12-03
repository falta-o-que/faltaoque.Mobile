// Product categories follow the backend migration (`categories` table), in insertion order.
// `outros` is expected as the 11th row; the backend team was asked to add it.
// Keep this list in sync with CATEGORY_NAMES in src/storage/localDatabase.js.
export const CATEGORY_KEYS = [
    'laticinios',
    'graosCereais',
    'limpeza',
    'bebidas',
    'hortifruti',
    'carnesAves',
    'padaria',
    'enlatados',
    'docesSnacks',
    'higienePessoal',
    'outros',
];

// Exact `categories.name` values in the API. Map by name, never by numeric ID.
export const CATEGORY_API_NAMES = {
    laticinios: 'Laticínios',
    graosCereais: 'Grãos e Cereais',
    limpeza: 'Limpeza',
    bebidas: 'Bebidas',
    hortifruti: 'Hortifruti',
    carnesAves: 'Carnes e Aves',
    padaria: 'Padaria',
    enlatados: 'Enlatados',
    docesSnacks: 'Doces e Snacks',
    higienePessoal: 'Higiene Pessoal',
    outros: 'Outros',
};

const normalizeName = (value) => String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

const KEY_BY_API_NAME = new Map(Object.entries(CATEGORY_API_NAMES).map(([key, name]) => [normalizeName(name), key]));

export function categoryKeyFromApiName(name) {
    return KEY_BY_API_NAME.get(normalizeName(name)) ?? null;
}

// Builds {key -> API id} from GET /categories. Missing keys are reported so callers can block writes
// instead of sending a wrong category.
export function mapApiCategories(apiCategories) {
    const ids = {};
    for (const category of Array.isArray(apiCategories) ? apiCategories : []) {
        const key = categoryKeyFromApiName(category?.name);
        if (key && Number.isInteger(category?.id) && ids[key] === undefined) ids[key] = category.id;
    }
    return {ids, missing: CATEGORY_KEYS.filter((key) => ids[key] === undefined)};
}

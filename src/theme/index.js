import tokens from './tokens.json';

const primitive = tokens['primary/secondary/tertiary/Mode 1'];
const standard = tokens['santard colors/Mode 1'];
const semantic = tokens['semantic colors/Mode 1'];
const pantry = tokens['pantry colors/Mode 1'];

const readValue = (token) => token?.['$value'];
const readScale = (scale) => Object.fromEntries(Object.entries(scale).map(([key, token]) => [key, readValue(token)]));

//tive que tirar o 'tokens/Mode 1' e tive que recriar as cores das categorias manualmente🥶

const tagColors = {
    laticinios: '#2F6FDB',
    graosCereais: '#D9A441',
    limpeza: '#29B6D8',
    bebidas: '#F5891F',
    hortifruti: '#43B049',
    carnesAves: '#D7322C',
    padaria: '#9C5B2C',
    enlatados: '#5F7282',
    docesSnacks: '#EC6AA8',
    higienePessoal: '#71ffff',
    outros: readValue(standard.White[300]),
};

const baseTheme = {
    colors: {
        primary: readScale(primitive.Green),
        secondary: readScale(primitive.RedOrange),
        tertiary: readScale(primitive.Yellow),
        orange: readScale(primitive.Orange),
        mustard: readScale(primitive.MostardYellow),
        white: readScale(standard.White),
        black: readScale(standard.Black),
        informative: readScale(semantic.Informative),
        warning: readScale(semantic.Warning),
        danger: readScale(semantic.Danger),
        success: readScale(semantic.Success),
        pantry: Object.fromEntries(Object.entries(pantry).map(([key, token]) => [key, readValue(token)])),
        tags: tagColors,
    }, fonts: {
        families: {
            poppins: {
                regular: 'Poppins_400Regular', medium: 'Poppins_500Medium', bold: 'Poppins_700Bold',
            }, inter: {
                regular: 'Inter_400Regular', medium: 'Inter_500Medium', bold: 'Inter_700Bold',
            },
        }, weights: {
            regular: 400, medium: 500, bold: 700,
        }, sizes: readScale(primitive.fontSize),
    },
};

export function createTheme(fontScale = 1, systemFontFamily = null) {
    return {
        ...baseTheme, fonts: {
            ...baseTheme.fonts,
            families: systemFontFamily ? Object.fromEntries(Object.entries(baseTheme.fonts.families).map(([family, weights]) => [family, Object.fromEntries(Object.keys(weights).map((weight) => [weight, systemFontFamily])),])) : baseTheme.fonts.families,
            scale: fontScale,
            sizes: Object.fromEntries(Object.entries(baseTheme.fonts.sizes).map(([key, value]) => [key, value * fontScale])),
        },
    };
}

export const theme = createTheme();

export default theme;

module.exports = ({config}) => {
    if (process.env.APP_VARIANT !== 'demo') return config;

    return {
        ...config,
        name: 'FaltaOquê? Demo',
        android: {...config.android, package: 'com.faltaoque.app.demo'},
        updates: {...config.updates, enabled: false},
    };
};

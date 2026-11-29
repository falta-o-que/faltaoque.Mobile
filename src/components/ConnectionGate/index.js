import {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, AppState, Modal} from 'react-native';
import * as Network from 'expo-network';
import {useAppPreferences} from '../../contexts/AppPreferencesContext';
import {checkConnection, getConnectionState, reportConnectionFailure, subscribeConnection} from '../../services/connectivityService';
import {Body, Content, Description, Mark, Screen, Title} from './styles';
import {RetryButton, RetryText} from '../PantryLoadError/styles';

const messages = {
    'pt-BR': ['Vamos reconectar?', 'Não foi possível conectar ao aplicativo. Confira sua internet e tente novamente.', 'Verificando conexão…', 'Se estava salvando uma alteração, confira o resultado antes de repetir.'],
    en: ['Let’s reconnect', 'Could not connect to the app. Check your internet connection and try again.', 'Checking connection…', 'If you were saving a change, check the result before trying again.'],
    es: ['¿Nos reconectamos?', 'No se pudo conectar con la aplicación. Revisa tu conexión e inténtalo de nuevo.', 'Comprobando conexión…', 'Si estabas guardando un cambio, revisa el resultado antes de intentarlo de nuevo.'],
};

export default function ConnectionGate({children}) {
    const {language, t} = useAppPreferences();
    const [connection, setConnection] = useState(getConnectionState);
    const networkVersion = useRef(0);
    const [title, description, checking, caution] = messages[language] ?? messages['pt-BR'];
    useEffect(() => {
        let mounted = true;
        const unsubscribe = subscribeConnection(setConnection);
        setConnection(getConnectionState());
        const apply = state => {
            if (!mounted) return;
            if (state.isConnected === false || state.isInternetReachable === false) reportConnectionFailure();
            else checkConnection();
        };
        const version = networkVersion.current;
        Network.getNetworkStateAsync().then(state => {
            if (version === networkVersion.current) apply(state);
        }).catch(() => { if (mounted) checkConnection(); });
        const network = Network.addNetworkStateListener(state => {
            networkVersion.current++;
            apply(state);
        });
        const resume = AppState.addEventListener('change', state => {
            if (state === 'active') {
                const version = ++networkVersion.current;
                Network.getNetworkStateAsync().then(result => {
                    if (version === networkVersion.current) apply(result);
                }).catch(() => { if (mounted) checkConnection(); });
            }
        });
        return () => { mounted = false; unsubscribe(); network.remove(); resume.remove(); };
    }, []);
    return (<>
        <Body accessibilityElementsHidden={connection.blocked}
              importantForAccessibility={connection.blocked ? 'no-hide-descendants' : 'auto'}>
            {children}
        </Body>
        <Modal visible={connection.blocked} animationType="fade" presentationStyle="fullScreen"
               statusBarTranslucent onRequestClose={() => {}}>
            <Screen edges={['top', 'bottom', 'left', 'right']}>
                <Content showsVerticalScrollIndicator={false}>
                    <Mark accessible={false}>!</Mark>
                    <Title accessibilityRole="header">{title}</Title>
                    <Description accessibilityLiveRegion="polite">{description}</Description>
                    <RetryButton accessibilityRole="button" disabled={connection.checking}
                                 accessibilityState={{disabled: connection.checking, busy: connection.checking}}
                                 onPress={checkConnection}>
                        {connection.checking ? <ActivityIndicator color="#FFFFFF"/> : null}
                        <RetryText>{connection.checking ? checking : t('common.retry')}</RetryText>
                    </RetryButton>
                    <Description>{caution}</Description>
                </Content>
            </Screen>
        </Modal>
    </>);
}

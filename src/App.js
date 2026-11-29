import {useMemo} from 'react';
import {ActivityIndicator, Platform} from 'react-native';
import {useFonts} from 'expo-font';
import * as Notifications from 'expo-notifications';
import {
    Inter_400Regular, Inter_500Medium, Inter_700Bold,
} from '@expo-google-fonts/inter';
import {
    Poppins_400Regular, Poppins_500Medium, Poppins_700Bold,
} from '@expo-google-fonts/poppins';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {ThemeProvider} from 'styled-components/native';

import {AuthProvider, useAuth} from './contexts/AuthContext';
import {AppPreferencesProvider, useAppPreferences} from './contexts/AppPreferencesContext';
import ConnectionGate from './components/ConnectionGate';
import RootNavigator from './navigation/RootNavigator';
import {createTheme} from './theme';

Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
    }),
});

function AppContent() {
    const {account, isRestoringSession} = useAuth();
    const {isPreferencesLoading, t} = useAppPreferences();

    if (isRestoringSession || isPreferencesLoading) {
        return <ActivityIndicator accessibilityLabel={t('common.loadingSession')} size="large"/>;
    }

    return <RootNavigator accountId={account?.id} isAuthenticated={Boolean(account)}/>;
}

function AppTheme({children, useSystemFonts = false}) {
    const {fontScale} = useAppPreferences();
    const theme = useMemo(() => createTheme(fontScale, useSystemFonts ? (Platform.OS === 'ios' ? 'System' : 'sans-serif') : null), [fontScale, useSystemFonts]);
    return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
}

function AppWithFonts() {
    const {t} = useAppPreferences();
    const [fontsLoaded, fontsError] = useFonts({
        Inter_400Regular, Inter_500Medium, Inter_700Bold, Poppins_400Regular, Poppins_500Medium, Poppins_700Bold,
    });

    if (!fontsLoaded && !fontsError) {
        return <ActivityIndicator accessibilityLabel={t('common.loadingFonts')} size="large"/>;
    }

    return (<AppTheme useSystemFonts={Boolean(fontsError)}>
        <ConnectionGate>
            <AuthProvider>
                <AppContent/>
            </AuthProvider>
        </ConnectionGate>
    </AppTheme>);
}

export default function App() {
    return (<SafeAreaProvider>
        <AppPreferencesProvider>
            <AppWithFonts/>
        </AppPreferencesProvider>
    </SafeAreaProvider>);
}

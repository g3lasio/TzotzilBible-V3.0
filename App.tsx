import 'react-native-gesture-handler';
import React, { useState, useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet, Text, TouchableOpacity, Image, Platform } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { Provider as PaperProvider, MD3DarkTheme, MD3LightTheme } from 'react-native-paper';
import AppNavigator from './src/navigation/AppNavigator';
import { navigationRef } from './src/navigation/navigationRef';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { databaseService } from './src/services/DatabaseService';
import { versionManager } from './src/services/VersionManager';
import { syncWidgetDevotional } from './src/services/WidgetSyncService';
import { fetchRemoteConfig } from './src/config';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFonts, Quantico_400Regular, Quantico_700Bold } from '@expo-google-fonts/quantico';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import * as Sentry from '@sentry/react-native';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { SafeAreaProvider } from 'react-native-safe-area-context';

// Sentry (Fase 0): solo se activa si la variable de entorno trae un DSN.
// Sin DSN no se envía nada y la app corre igual. Ninguna llave vive en el repo.
const SENTRY_DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;
if (SENTRY_DSN) {
  Sentry.init({
    dsn: SENTRY_DSN,
    tracesSampleRate: 0.2,
    sendDefaultPii: false,
  });
}

// SQLiteProvider handles the asset copy natively — no manual FileSystem code needed.
// On Android and iOS it uses Asset.fromModule().downloadAsync() + importAssetDatabaseAsync()
// which is the only method guaranteed to work on local Gradle builds, EAS, and App Store.
let SQLiteProvider: React.ComponentType<any> | null = null;
if (Platform.OS !== 'web') {
  SQLiteProvider = require('expo-sqlite').SQLiteProvider;
}

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

/** Tema de Paper derivado del tema de lectura elegido (claro/oscuro/sepia). */
function usePaperTheme() {
  const { colors, themeName } = useTheme();
  const base = themeName === 'oscuro' ? MD3DarkTheme : MD3LightTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.accent,
      secondary: colors.accent,
      background: colors.background,
      surface: colors.surface,
      onSurface: colors.text,
      text: colors.text,
    },
  };
}

type AppState = 'loading' | 'ready' | 'error';

// ─── Inner app — runs after SQLiteProvider has prepared the DB ────────────────
function InnerApp() {
  const [appState, setAppState] = useState<AppState>('loading');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const paperTheme = usePaperTheme();
  const { colors, themeName } = useTheme();

  const [fontsLoaded] = useFonts({
    Quantico_400Regular,
    Quantico_700Bold,
  });

  useEffect(() => {
    initializeApp();
  }, []);

  // Respuesta a notificaciones: la de las 7:00 AM es la de MAYORDOMO y
  // abre su tarjeta; la del plan lleva al plan de lectura.
  useEffect(() => {
    let sub: { remove: () => void } | undefined;
    try {
      sub = Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response.notification.request.content.data as any;
        try {
          if (!navigationRef.isReady()) return;
          if (data?.type === 'daily_verse') {
            (navigationRef.navigate as any)(
              'Mayordomo',
              data?.fecha ? { fecha: data.fecha } : undefined,
            );
          } else if (data?.type === 'reading_plan_reminder') {
            (navigationRef.navigate as any)('ReadingPlan');
          }
        } catch (e) {
          console.warn('No se pudo navegar desde la notificación:', e);
        }
      });
    } catch (e) {
      // En web las notificaciones nativas no existen: sin listener.
    }
    return () => { try { sub?.remove(); } catch (e) {} };
  }, []);

  useEffect(() => {
    if (fontsLoaded && appState !== 'loading') {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, appState]);

  const initializeApp = async () => {
    setAppState('loading');
    try {
      // Fetch remote config (fire-and-forget — falls back to hardcoded URL if fails)
      fetchRemoteConfig().catch(() => {});

      // SQLiteProvider already prepared the DB — DatabaseService just opens it.
      const dbInitialized = await databaseService.initDatabase();
      const status = databaseService.getStatus();

      if (!dbInitialized || status === 'failed' || status === 'pending') {
        const error = databaseService.getInitError();
        setErrorMessage(
          error?.message ||
          'No se pudo inicializar la base de datos. Por favor reinicia la aplicación.'
        );
        setAppState('error');
        return;
      }

      if (status === 'ready' || status === 'web_fallback') {
        setAppState('ready');
        // TODO INCLUIDO: las 15 versiones ya vienen completas dentro
        // de la base — no hay preparación ni reconciliación que
        // arrancar. Solo se miden los conteos reales una vez para que
        // el selector y «Acerca de» muestren la cifra de la base.
        if (status === 'ready') {
          versionManager.refreshRealStatus().catch(() => {});
          // El widget de MAYORDOMO se alimenta del devocional de hoy.
          syncWidgetDevotional().catch(() => {});
        }
      } else {
        setErrorMessage('Estado de inicialización desconocido.');
        setAppState('error');
      }
    } catch (error) {
      console.error('Error initializing app:', error);
      setErrorMessage('Error inesperado al iniciar la aplicación.');
      setAppState('error');
    }
  };

  if (appState === 'loading' || !fontsLoaded) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <View style={styles.gradient}>
          <Image
            source={require('./assets/icon.png')}
            style={styles.appLogo}
            resizeMode="contain"
          />
          <Text style={[styles.loadingTitle, { color: colors.text }]}>Tzotzil Bible</Text>
          <ActivityIndicator size="large" color={colors.accent} style={styles.loader} />
          <Text style={[styles.loadingText, { color: colors.textMuted }]}>Iniciando...</Text>
        </View>
      </View>
    );
  }

  if (appState === 'error') {
    return (
      <View style={[styles.errorContainer, { backgroundColor: colors.background }]}>
        <View style={styles.gradient}>
          <MaterialCommunityIcons name="alert-circle" size={60} color={colors.danger} />
          <Text style={[styles.errorTitle, { color: colors.danger }]}>Error de Inicialización</Text>
          <Text style={[styles.errorMessage, { color: colors.textMuted }]}>{errorMessage}</Text>
          <TouchableOpacity style={[styles.retryButton, { backgroundColor: colors.accent }]} onPress={initializeApp}>
            <Text style={[styles.retryButtonText, { color: colors.surface }]}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <PaperProvider theme={paperTheme}>
        <NavigationContainer
          ref={navigationRef}
          linking={{
            // El widget grande de MAYORDOMO enlaza a
            // com.chyrris.tzotzilbible://mayordomo → devocional de hoy.
            prefixes: ['com.chyrris.tzotzilbible://'],
            config: { screens: { Mayordomo: 'mayordomo' } },
          }}
        >
          <AppNavigator />
          <StatusBar style={themeName === 'oscuro' ? 'light' : 'dark'} />
        </NavigationContainer>
      </PaperProvider>
    </QueryClientProvider>
  );
}

// ─── Root — wraps with SQLiteProvider on native, renders directly on web ─────
function RootApp() {
  // On web, SQLiteProvider is not needed (DatabaseService uses API fallback)
  if (Platform.OS === 'web' || !SQLiteProvider) {
    return <InnerApp />;
  }

  // On Android and iOS: SQLiteProvider copies bible.db from assets to the
  // SQLite documents directory before InnerApp runs. This is the ONLY reliable
  // method for local Gradle builds, EAS builds, and App Store submissions.
  // TODO INCLUIDO: la base es de SOLO LECTURA y nace completa, así que
  // ya no hay importaciones que deban sobrevivir entre arranques. El
  // nombre en disco es NUEVO (bible_full.db) a propósito: SQLiteProvider
  // solo copia el asset si el destino no existe, y los teléfonos con
  // ≤7.1.6 guardan una bible.db con versiones importadas a medias por
  // el sistema de paquetes. Con nombre nuevo, la base completa llega
  // tal cual a todos; la vieja queda huérfana y nunca se abre.
  // CONVENCIÓN: si los datos cambian en una versión futura, el nombre
  // en disco cambia otra vez (bible_full2.db, …), aquí y en
  // DatabaseService.DB_NAME, a la par.
  return (
    <SQLiteProvider
      databaseName="bible_full.db"
      assetSource={{ assetId: require('./assets/bible.db'), forceOverwrite: false }}
      onError={(error: Error) => {
        console.error('[SQLiteProvider] Failed to open database from asset:', error);
      }}
    >
      <InnerApp />
    </SQLiteProvider>
  );
}

function ThemedRoot() {
  // SafeAreaProvider EXPLÍCITO en la raíz: sin él, los insets dependen del
  // SafeAreaProviderCompat interno de React Navigation (métricas iniciales
  // estáticas) y las vistas fuera del navegador (carga, error, modales)
  // reciben insets en cero — los encabezados quedaban bajo la barra de
  // estado / isla dinámica y el contenido bajo el home indicator.
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <RootApp />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

export default SENTRY_DSN ? Sentry.wrap(ThemedRoot) : ThemedRoot;

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
  },
  gradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  appLogo: {
    width: 100,
    height: 100,
  },
  loadingTitle: {
    fontSize: 28,
    fontFamily: 'Quantico_700Bold',
    marginTop: 16,
    letterSpacing: 1,
  },
  loader: {
    marginTop: 32,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  errorContainer: {
    flex: 1,
  },
  errorTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 12,
  },
  errorMessage: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 24,
    paddingHorizontal: 20,
  },
  retryButton: {
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
    minHeight: 48,
    justifyContent: 'center',
  },
  retryButtonText: {
    fontWeight: 'bold',
    fontSize: 16,
  },
});

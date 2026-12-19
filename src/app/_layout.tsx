import {
  PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold, useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { Stack, ThemeProvider, DarkTheme, DefaultTheme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { AppText, Skeleton } from '@/components/ui';
import type { Db } from '@/db/client';
import { migrate } from '@/db/migrations';
import { useDb } from '@/hooks/useDb';
import { evaluateAlerts, setupNotifications, syncDailyReminder } from '@/services/notificationService';
import { useAppStore } from '@/store/useAppStore';
import { fonts, spacing, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

// Must keep the same identity: SQLiteProvider reopens the database when it changes.
const initDatabase = (db: unknown) => migrate(db as Db);

export default function RootLayout() {
  const [error, setError] = useState<Error | null>(null);
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold,
  });
  // A missing font falls back to the system font rather than blocking the app.
  if (!fontsLoaded && !fontError) return null;
  if (error) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.md }}>
        <AppText variant="heading">Database tidak bisa dibuka</AppText>
        <AppText>{error.message}</AppText>
      </View>
    );
  }
  return (
    <SQLiteProvider databaseName="kantongdigital.db" onInit={initDatabase} onError={setError}>
      <App />
    </SQLiteProvider>
  );
}

function App() {
  const db = useDb();
  const c = useTheme();
  const { settings, settingsLoaded, loadSettings, refreshToday, bump } = useAppStore();
  const { onboarded, notificationsEnabled, dailyReminder, reminderHour, reminderMinute } = settings;

  useEffect(() => {
    loadSettings(db).catch((e) => console.warn('Settings not loaded', e));
  }, [db, loadSettings]);

  // A new day or month may have started while the app was in the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      refreshToday();
      bump();
    });
    return () => sub.remove();
  }, [refreshToday, bump]);

  useEffect(() => {
    if (!settingsLoaded || !onboarded) return;
    setupNotifications()
      .then(() => syncDailyReminder(useAppStore.getState().settings))
      .then(() => evaluateAlerts(db))
      .catch((e) => console.warn('Notification setup failed', e));
  }, [db, settingsLoaded, onboarded, notificationsEnabled, dailyReminder, reminderHour, reminderMinute]);

  useEffect(() => {
    if (settingsLoaded) SplashScreen.hideAsync().catch(() => {});
  }, [settingsLoaded]);

  if (!settingsLoaded) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, padding: spacing.lg, paddingTop: 64, gap: spacing.lg }}>
        <Skeleton height={160} />
        <Skeleton />
        <Skeleton />
      </View>
    );
  }

  const base = c.dark ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: { ...base.colors, primary: c.accentText, background: c.bg, card: c.card, text: c.text, border: c.border },
  };

  return (
    <ThemeProvider value={theme}>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerTintColor: c.accentText,
          headerTitleStyle: { color: c.text, fontFamily: fonts.bold, fontSize: 17 },
          headerShadowVisible: false,
          headerStyle: { backgroundColor: c.bg },
          contentStyle: { backgroundColor: c.bg },
        }}>
        <Stack.Protected guard={onboarded}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="transaction/new" options={{ presentation: 'modal', title: 'Catat' }} />
          <Stack.Screen name="transaction/[id]" options={{ presentation: 'modal', title: 'Ubah Transaksi' }} />
          <Stack.Screen name="budget/setup" options={{ presentation: 'modal', title: 'Atur Budget' }} />
          <Stack.Screen name="budget/[categoryId]" options={{ title: '' }} />
          <Stack.Screen name="categories" options={{ title: 'Kategori' }} />
          <Stack.Screen name="category/[id]" options={{ presentation: 'modal', title: 'Kategori' }} />
          <Stack.Screen name="savings/goal" options={{ presentation: 'modal', title: 'Target Tabungan' }} />
          <Stack.Screen name="settings" options={{ title: 'Pengaturan' }} />
        </Stack.Protected>
        <Stack.Protected guard={!onboarded}>
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}

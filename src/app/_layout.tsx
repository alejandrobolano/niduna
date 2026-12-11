import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import '@/global.css';

import { AppUpdateNotificationObserver } from '@/features/app-updates/presentation/app-update-notification-observer';
import { WebAppUpdateObserver } from '@/features/app-updates/presentation/web-app-update-observer';
import { AuthProvider, useAuth } from '@/features/auth/presentation/auth-provider';
import { supabaseAuthService } from '@/features/auth/infrastructure/supabase-auth-service';
import { supabaseExpenseCurrencyPreferenceRepository } from '@/features/baby-expenses/infrastructure/supabase-expense-currency-preference-repository';
import { ExpenseCurrencyPreferenceProvider } from '@/features/baby-expenses/presentation/expense-currency-preference-provider';
import { supabaseFeedingVolumePreferenceRepository } from '@/features/care/infrastructure/supabase-feeding-volume-preference-repository';
import { FeedingVolumePreferenceProvider } from '@/features/care/presentation/feeding-volume-preference-provider';
import { NativeNotificationObserver } from '@/features/notifications/presentation/native-notification-observer';
import { useWebOfflineShell } from '@/shared/infrastructure/offline/use-web-offline-shell';
import { ThemePreferenceProvider, useThemePreference } from '@/shared/presentation/theme-preference-provider';
import { getColors } from '@/shared/presentation/theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemePreferenceProvider>
        <ThemedApp />
      </ThemePreferenceProvider>
    </SafeAreaProvider>
  );
}

function ThemedApp() {
  const { scheme } = useThemePreference();
  const palette = getColors(scheme);

  return (
    <AuthProvider service={supabaseAuthService}>
      <AuthenticatedApp palette={palette} scheme={scheme} />
    </AuthProvider>
  );
}

function AuthenticatedApp({ palette, scheme }: { palette: ReturnType<typeof getColors>; scheme: 'light' | 'dark' }) {
  const { session } = useAuth();
  useWebOfflineShell();
  return (
    <FeedingVolumePreferenceProvider
      key={session?.user.id ?? 'anonymous'}
      repository={supabaseFeedingVolumePreferenceRepository}
      userId={session?.user.id}
    >
      <ExpenseCurrencyPreferenceProvider
        repository={supabaseExpenseCurrencyPreferenceRepository}
        userId={session?.user.id}
      >
        <AppUpdateNotificationObserver />
        <WebAppUpdateObserver />
        <NativeNotificationObserver />
        <Stack screenOptions={{ contentStyle: { backgroundColor: palette.background }, headerShown: false }} />
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      </ExpenseCurrencyPreferenceProvider>
    </FeedingVolumePreferenceProvider>
  );
}

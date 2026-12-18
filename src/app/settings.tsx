import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Platform, View } from 'react-native';

import { supabaseAccountDeletionRepository } from '@/features/account-deletion/infrastructure/supabase-account-deletion-repository';
import { AccountDeletionPanel } from '@/features/account-deletion/presentation/account-deletion-panel';
import { supabaseAppReleaseRepository } from '@/features/app-updates/infrastructure/supabase-app-release-repository';
import { AppUpdatePanel } from '@/features/app-updates/presentation/app-update-panel';
import { getAccountSettingsVisibility } from '@/features/auth/application/account-settings-visibility';
import { AuthLoadingScreen } from '@/features/auth/presentation/auth-loading-screen';
import { useAuth } from '@/features/auth/presentation/auth-provider';
import { AuthScreen } from '@/features/auth/presentation/auth-screen';
import { AccountSettingsScreen } from '@/features/auth/presentation/account-settings-screen';
import { supabaseProfileAvatarRepository } from '@/features/avatars/infrastructure/supabase-profile-avatar-repository';
import { ProfileAvatarEditor } from '@/features/avatars/presentation/profile-avatar-editor';
import { supabaseDataExportRepository } from '@/features/data-export/infrastructure/supabase-data-export-repository';
import { DataExportAction } from '@/features/data-export/presentation/data-export-action';
import { supabaseFamilyBabyContextRepository } from '@/features/family/infrastructure/supabase-family-baby-context-repository';
import { FeedingVolumePreferenceControl } from '@/features/care/presentation/feeding-volume-preference-control';
import { ExpenseCurrencyPreferenceControl } from '@/features/baby-expenses/presentation/expense-currency-preference-control';
import { FamilyBabyContextErrorScreen } from '@/features/family/presentation/family-baby-switcher';
import { useFamilyBabyContext } from '@/features/family/presentation/use-family-baby-context';
import { pushPermissionService } from '@/features/notifications/infrastructure/push-permission-service';
import { supabaseNotificationRepository } from '@/features/notifications/infrastructure/supabase-notification-repository';
import { NotificationSettingsPanel } from '@/features/notifications/presentation/notification-settings-panel';
import { requestGuidedOnboardingReplay } from '@/features/onboarding/infrastructure/guided-onboarding-storage';
import { PwaInstallPanel } from '@/features/pwa/presentation/pwa-install-panel';
import { createThemedStyleSheet, spacing } from '@/shared/presentation/theme';
import { ThemePreferenceControl } from '@/shared/presentation/theme-preference-control';
import {
  assistantConsentEnabled,
  assistantPreviewVisible,
} from '@/features/assistant-connections/presentation/assistant-connections-panel';
import { readAssistantAuthorization } from '@/features/assistant-connections/application/assistant-authorization';
import { AssistantSettingsAction } from '@/features/assistant-connections/presentation/assistant-settings-action';

export default function SettingsRoute() {
  const { session, status } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams();
  const goBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/');
  }, [router]);

  if (status === 'loading') {
    return <AuthLoadingScreen />;
  }

  if (!session) {
    return <AuthScreen />;
  }
  const authorization = assistantConsentEnabled ? readAssistantAuthorization(params) : undefined;
  if (authorization) return <Redirect href={{ pathname: './assistants', params: authorization }} />;

  return (
    <AuthenticatedSettings
      email={session.user.email}
      onBack={goBack}
      onOpenAssistants={() => router.push('./assistants')}
      onOpenHelp={() => router.push('/help')}
      onOpenNotificationHelp={() =>
        router.push({ pathname: '/help', params: { guide: 'notifications' } })
      }
      onReplayOnboarding={() => {
        requestGuidedOnboardingReplay(session.user.id);
        router.replace('/');
      }}
      userId={session.user.id}
    />
  );
}

function AuthenticatedSettings({
  email,
  onBack,
  onOpenAssistants,
  onOpenHelp,
  onOpenNotificationHelp,
  onReplayOnboarding,
  userId,
}: {
  email: string;
  onBack: () => void;
  onOpenAssistants: () => void;
  onOpenHelp: () => void;
  onOpenNotificationHelp: () => void;
  onReplayOnboarding: () => void;
  userId: string;
}) {
  const context = useFamilyBabyContext(
    supabaseFamilyBabyContextRepository,
    userId,
  );

  if (context.status === 'loading') {
    return <AuthLoadingScreen />;
  }

  if (context.status === 'error') {
    return <FamilyBabyContextErrorScreen onRetry={() => void context.refresh()} />;
  }

  const activeFamily = context.activeFamily;
  const userAgent =
    Platform.OS === 'web' && typeof navigator !== 'undefined'
      ? navigator.userAgent
      : undefined;
  const visibility = getAccountSettingsVisibility({
    hasActiveFamily: Boolean(activeFamily),
    platform: Platform.OS,
    userAgent,
  });
  const deviceContent =
    visibility.showPwaInstallation || visibility.showAndroidUpdates ? (
      <View style={styles.deviceContent}>
        {visibility.showPwaInstallation ? <PwaInstallPanel /> : null}
        {visibility.showAndroidUpdates ? (
          <AppUpdatePanel repository={supabaseAppReleaseRepository} />
        ) : null}
      </View>
    ) : undefined;

  return (
    <AccountSettingsScreen
      appearanceContent={
        <View style={styles.preferencesContent}>
          <ThemePreferenceControl />
          <FeedingVolumePreferenceControl />
          <ExpenseCurrencyPreferenceControl />
        </View>
      }
      dangerContent={
        <AccountDeletionPanel
          ownedFamilyNames={context.families
            .filter((family) => family.role === 'owner')
            .map((family) => family.name)}
          repository={supabaseAccountDeletionRepository}
        />
      }
      dataContent={
        <View style={styles.deviceContent}>
          <DataExportAction
            description="Perfil, preferencias y aportaciones realizadas por ti, incluidos tus contactos y documentos."
            label="Descargar mis datos"
            repository={supabaseDataExportRepository}
            scope={{ type: 'personal' }}
          />
          {assistantPreviewVisible || assistantConsentEnabled ? <AssistantSettingsAction onPress={onOpenAssistants} /> : null}
        </View>
      }
      deviceContent={deviceContent}
      profileContent={
        <ProfileAvatarEditor
          email={email}
          relationship={activeFamily?.currentUserRelationship}
          repository={supabaseProfileAvatarRepository}
          userId={userId}
        />
      }
      notificationContent={
        activeFamily && visibility.showNotifications ? (
          <NotificationSettingsPanel
            familyId={activeFamily.id}
            familyName={activeFamily.name}
            onOpenNotificationHelp={onOpenNotificationHelp}
            permissionService={pushPermissionService}
            repository={supabaseNotificationRepository}
            userId={userId}
          />
        ) : undefined
      }
      onBack={onBack}
      onOpenHelp={onOpenHelp}
      onReplayOnboarding={onReplayOnboarding}
    />
  );
}

const styles = createThemedStyleSheet(() => ({
  deviceContent: { gap: spacing.lg },
  preferencesContent: { gap: spacing.xl },
}));

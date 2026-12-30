import Constants from 'expo-constants';
import { ChevronRight, History, MessageSquarePlus, Settings2, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/features/auth/presentation/auth-provider';
import { webAppReleaseDiagnostic } from '@/features/app-updates/infrastructure/web-app-build';
import { resolveMemberAvatar, type MemberAvatarVariant } from '@/features/avatars/domain/avatar';
import type { FamilyRelationship } from '@/features/family/domain/family';
import { AnimalAvatar } from '@/features/avatars/presentation/animal-avatar';
import { ThemePreferenceControl } from '@/shared/presentation/theme-preference-control';
import { FeedbackModal } from '@/features/feedback/presentation/feedback-modal';
import { isFeedbackEnabled } from '@/features/feedback/infrastructure/publish-feedback';
import { useWebModalPresence } from '@/shared/presentation/use-web-modal-presence';
import { useThemePreference } from '@/shared/presentation/theme-preference-provider';
import {
  colors,
  createThemedStyleSheet,
  modalCloseTarget,
  getColors,
  radius,
  spacing,
} from '@/shared/presentation/theme';

interface SessionBannerProps {
  displayName?: string;
  email: string;
  avatarKey?: MemberAvatarVariant;
  avatarUrl?: string;
  relationship?: FamilyRelationship;
  onOpenAccountSettings: () => void;
  onOpenFamilyActivity?: () => void;
}

function FeedbackLink({ onPress }: { onPress: () => void }) {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void isFeedbackEnabled(controller.signal).then(setEnabled).catch(() => setEnabled(false));
    return () => controller.abort();
  }, []);

  if (!enabled) return null;
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [styles.activityLink, pressed && styles.buttonPressed]}>
      <View style={styles.activityIcon}><MessageSquarePlus color={colors.primaryPressed} size={19} /></View>
      <View style={styles.copy}>
        <Text style={styles.linkTitle}>Enviar comentarios</Text>
        <Text style={styles.linkText}>Ideas y preguntas en GitHub Discussions</Text>
      </View>
      <ChevronRight color={colors.textMuted} size={18} />
    </Pressable>
  );
}

export function SessionBanner({
  displayName,
  email,
  avatarKey,
  avatarUrl,
  relationship,
  onOpenAccountSettings,
  onOpenFamilyActivity,
}: SessionBannerProps) {
  const { signOut } = useAuth();
  const { scheme } = useThemePreference();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState<string>();
  const [isOpen, setIsOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const { animateOnWeb, mounted } = useWebModalPresence(isOpen, true);
  const appVersion = Constants.expoConfig?.version;

  useEffect(() => {
    if (!mounted || !animateOnWeb || typeof document === 'undefined') {
      return;
    }

    const palette = getColors(scheme);
    document.documentElement.style.backgroundColor = palette.background;
    document.body.style.backgroundColor = palette.background;

    return () => {
      document.documentElement.style.backgroundColor = palette.surface;
      document.body.style.backgroundColor = palette.surface;
    };
  }, [animateOnWeb, mounted, scheme]);

  async function handleSignOut() {
    setError(undefined);
    setIsSigningOut(true);

    try {
      await signOut();
    } catch {
      setError('No pudimos cerrar la sesión. Inténtalo de nuevo.');
      setIsSigningOut(false);
    }
  }

  return (
    <>
      <Pressable
        accessibilityLabel="Abrir mi cuenta"
        accessibilityRole="button"
        onPress={() => setIsOpen(true)}
        style={({ pressed }) => [
          styles.accountButton,
          pressed && styles.buttonPressed,
        ]}
      >
        <AnimalAvatar accessibilityLabel="Tu avatar" photoUrl={avatarUrl} size={34} variant={resolveMemberAvatar(avatarKey, relationship)} />
      </Pressable>
      <Modal
        animationType={animateOnWeb ? 'none' : 'fade'}
        onRequestClose={() => setIsOpen(false)}
        transparent
        visible={mounted}
      >
        <View
          nativeID={animateOnWeb ? (isOpen ? 'niduna-account-open' : 'niduna-account-closing') : undefined}
          style={styles.modalRoot}
        >
          <Pressable
            accessibilityLabel="Cerrar panel de cuenta"
            accessibilityRole="button"
            onPress={() => setIsOpen(false)}
            style={styles.backdrop}
          />
          <SafeAreaView edges={['top', 'right', 'bottom']} style={styles.panel}>
            <View style={styles.panelHeading}>
              <Text style={styles.panelEyebrow}>TU CUENTA</Text>
              <Pressable
                accessibilityLabel="Cerrar"
                accessibilityRole="button"
                onPress={() => setIsOpen(false)}
                style={styles.closeButton}
              >
                <X color={colors.text} size={18} />
              </Pressable>
            </View>
            <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={styles.panelBody}>
              <View style={styles.panelContent}>
                <View style={styles.identity}>
                  <AnimalAvatar accessibilityLabel="Tu avatar" photoUrl={avatarUrl} size={52} variant={resolveMemberAvatar(avatarKey, relationship)} />
                  <View style={styles.copy}>
                    <Text numberOfLines={2} style={styles.displayName}>{displayName || 'Mi cuenta'}</Text>
                    <Text style={styles.caption}>
                      Sesión protegida en este dispositivo
                    </Text>
                  </View>
                  <ScrollView horizontal style={styles.emailLine} showsHorizontalScrollIndicator={false}>
                    <Text selectable numberOfLines={1} style={styles.email}>{email}</Text>
                  </ScrollView>
                </View>
                <Pressable
                  accessibilityHint="Abre la pantalla completa de ajustes"
                  accessibilityRole="button"
                  onPress={() => {
                    setIsOpen(false);
                    onOpenAccountSettings();
                  }}
                  style={({ pressed }) => [
                    styles.settingsLink,
                    pressed && styles.buttonPressed,
                  ]}
                >
                  <View style={styles.settingsIcon}>
                    <Settings2 color={colors.coral} size={19} />
                  </View>
                  <View style={styles.copy}>
                    <Text style={styles.linkTitle}>Mi cuenta y ajustes</Text>
                    <Text style={styles.linkText}>
                      Perfil, avisos, dispositivo y privacidad
                    </Text>
                  </View>
                  <ChevronRight color={colors.textMuted} size={18} />
                </Pressable>
                <ThemePreferenceControl />
                {onOpenFamilyActivity ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setIsOpen(false);
                      onOpenFamilyActivity();
                    }}
                    style={({ pressed }) => [
                      styles.activityLink,
                      pressed && styles.buttonPressed,
                    ]}
                  >
                    <View style={styles.activityIcon}>
                      <History color={colors.primaryPressed} size={19} />
                    </View>
                    <View style={styles.copy}>
                      <Text style={styles.linkTitle}>Actividad familiar</Text>
                      <Text style={styles.linkText}>
                        Consulta los cambios realizados por la familia.
                      </Text>
                    </View>
                    <ChevronRight color={colors.textMuted} size={18} />
                  </Pressable>
                ) : null}
                {mounted ? <FeedbackLink onPress={() => { setIsOpen(false); setFeedbackOpen(true); }} /> : null}
                {error ? (
                  <Text accessibilityLiveRegion="polite" style={styles.error}>
                    {error}
                  </Text>
                ) : null}
              </View>
              <View style={styles.panelFooter}>
                <Pressable
                  accessibilityRole="button"
                  disabled={isSigningOut}
                  onPress={() => void handleSignOut()}
                  style={({ pressed }) => [
                    styles.signOutButton,
                    pressed && styles.buttonPressed,
                  ]}
                >
                  <Text style={styles.signOutButtonText}>
                    {isSigningOut ? 'Saliendo…' : 'Cerrar sesión'}
                  </Text>
                </Pressable>
                <View style={styles.versionDetails}>
                  <Text style={styles.version}>
                    Niduna{appVersion ? ` v${appVersion}` : ''}
                  </Text>
                  {webAppReleaseDiagnostic ? (
                    <Text style={styles.version}>{webAppReleaseDiagnostic}</Text>
                  ) : null}
                </View>
              </View>
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
      {feedbackOpen && !mounted ? <FeedbackModal onClose={() => setFeedbackOpen(false)} /> : null}
    </>
  );
}

const styles = createThemedStyleSheet((colors) => ({
  accountButton: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.pill,
    borderWidth: 1,
    height: 48,
    justifyContent: 'center',
    minHeight: 48,
    width: 48,
  },
  avatar: {
    alignItems: 'center',
    backgroundColor: colors.lavenderSoft,
    borderRadius: radius.pill,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  avatarText: { color: colors.lavender, fontSize: 14, fontWeight: '900' },
  modalRoot: { flex: 1 },
  backdrop: {
    backgroundColor: 'rgba(25, 31, 52, 0.28)',
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  panel: {
    alignSelf: 'flex-end',
    backgroundColor: colors.background,
    flex: 1,
    gap: spacing.lg,
    maxWidth: 380,
    padding: spacing.xl,
    width: '88%',
  },
  panelHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  panelBody: { flexGrow: 1, gap: spacing.lg },
  panelContent: { gap: spacing.lg },
  panelEyebrow: {
    color: colors.coral,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.8,
  },
  closeButton: { ...modalCloseTarget, backgroundColor: colors.surface },
  identity: {
    flexWrap: 'wrap',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
  },
  panelAvatar: {
    alignItems: 'center',
    backgroundColor: colors.lavenderSoft,
    borderRadius: radius.md,
    height: 52,
    justifyContent: 'center',
    width: 52,
  },
  panelAvatarText: { color: colors.lavender, fontSize: 20, fontWeight: '900' },
  copy: { flex: 1, minWidth: 0 },
  displayName: { color: colors.text, fontSize: 16, fontWeight: '800' },
  emailLine: { width: '100%', flexGrow: 0 },
  email: { color: colors.textMuted, fontSize: 13, lineHeight: 20 },
  caption: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  settingsLink: {
    alignItems: 'center',
    backgroundColor: colors.peach,
    borderRadius: radius.md,
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 64,
    padding: spacing.md,
  },
  settingsIcon: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  activityLink: {
    alignItems: 'center',
    backgroundColor: colors.aquaSoft,
    borderRadius: radius.md,
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 64,
    padding: spacing.md,
  },
  activityIcon: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  linkTitle: { color: colors.text, fontSize: 14, fontWeight: '900' },
  linkText: { color: colors.textMuted, fontSize: 11, lineHeight: 16, marginTop: 2 },
  error: { color: colors.error, fontSize: 11, marginTop: spacing.xs },
  panelFooter: {
    flexWrap: 'wrap',
    gap: spacing.sm,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 'auto',
  },
  signOutButton: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.sm,
  },
  buttonPressed: { opacity: 0.68, transform: [{ scale: 0.97 }] },
  signOutButtonText: {
    color: colors.error,
    fontSize: 12,
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
  version: { color: colors.textMuted, fontSize: 11, fontWeight: '700' },
  versionDetails: { alignItems: 'flex-end', gap: 2 },
}));

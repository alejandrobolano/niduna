import {
  ArrowLeft,
  Bell,
  BookOpen,
  ChevronRight,
  CircleHelp,
  Database,
  Smartphone,
  UserRound,
} from 'lucide-react-native';
import { type ReactNode, useEffect } from 'react';
import { BackHandler, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, createThemedStyleSheet, radius, spacing } from '@/shared/presentation/theme';

interface AccountSettingsScreenProps {
  appearanceContent: ReactNode;
  dangerContent: ReactNode;
  dataContent: ReactNode;
  deviceContent?: ReactNode;
  profileContent: ReactNode;
  notificationContent?: ReactNode;
  onBack: () => void;
  onOpenHelp: () => void;
  onReplayOnboarding: () => void;
}

interface SettingsSectionProps {
  children: ReactNode;
  icon: typeof Bell;
  title: string;
}

function SettingsSection({ children, icon: Icon, title }: SettingsSectionProps) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeading}>
        <View style={styles.sectionIcon}>
          <Icon color={colors.primaryPressed} size={19} />
        </View>
        <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

export function AccountSettingsScreen({
  appearanceContent,
  dangerContent,
  dataContent,
  deviceContent,
  profileContent,
  notificationContent,
  onBack,
  onOpenHelp,
  onReplayOnboarding,
}: AccountSettingsScreenProps) {
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 860 && fontScale < 1.4;

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });

    return () => subscription.remove();
  }, [onBack]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.content}>
          <View style={styles.heading}>
            <Pressable
              accessibilityLabel="Volver"
              accessibilityRole="button"
              onPress={onBack}
              style={({ pressed }) => [
                styles.backButton,
                pressed && styles.pressed,
              ]}
            >
              <ArrowLeft color={colors.text} size={22} />
            </Pressable>
            <View style={styles.headingCopy}>
              <Text accessibilityRole="header" style={styles.title}>Mi cuenta y ajustes</Text>
              <Text style={styles.subtitle}>
                Gestiona tu perfil y tus preferencias.
              </Text>
            </View>
          </View>

          <View style={[styles.columns, wide && styles.wideColumns]}>
            <View style={[styles.column, wide && styles.wideColumn]}>
              <SettingsSection icon={UserRound} title="Perfil">
                {profileContent}
              </SettingsSection>

              <SettingsSection icon={Bell} title="Preferencias">
                {appearanceContent}
                {notificationContent}
              </SettingsSection>
            </View>
            <View style={[styles.column, wide && styles.wideColumn]}>
              {deviceContent ? (
                <SettingsSection icon={Smartphone} title="Este dispositivo">
                  {deviceContent}
                </SettingsSection>
              ) : null}

              <SettingsSection icon={Database} title="Datos y privacidad">
                {dataContent}
              </SettingsSection>

              <SettingsSection icon={CircleHelp} title="Ayuda">
                <Pressable
                  accessibilityHint="Abre las guías y preguntas frecuentes de Niduna"
                  accessibilityRole="button"
                  onPress={onOpenHelp}
                  style={({ pressed }) => [
                    styles.onboardingAction,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.helpIcon}>
                    <CircleHelp color={colors.primaryPressed} size={19} />
                  </View>
                  <View style={styles.onboardingCopy}>
                    <Text style={styles.onboardingTitle}>Cómo usar Niduna</Text>
                    <Text style={styles.onboardingDescription}>
                      Consulta guías paso a paso y preguntas frecuentes.
                    </Text>
                  </View>
                  <ChevronRight color={colors.textMuted} size={19} />
                </Pressable>
                <Pressable
                  accessibilityHint="Abre de nuevo el recorrido guiado sobre la aplicación"
                  accessibilityRole="button"
                  onPress={onReplayOnboarding}
                  style={({ pressed }) => [
                    styles.onboardingAction,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.onboardingIcon}>
                    <BookOpen color={colors.lavender} size={19} />
                  </View>
                  <View style={styles.onboardingCopy}>
                    <Text style={styles.onboardingTitle}>Repetir introducción</Text>
                    <Text style={styles.onboardingDescription}>
                      Vuelve a descubrir Relevo, Registro, Familia y avisos.
                    </Text>
                  </View>
                </Pressable>
              </SettingsSection>
            </View>
          </View>

          <View style={styles.dangerArea}>{dangerContent}</View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = createThemedStyleSheet((colors) => ({
  safeArea: { backgroundColor: colors.background, flex: 1 },
  page: {
    alignItems: 'center',
    paddingBottom: 64,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  content: { gap: spacing.xl, maxWidth: 920, width: '100%' },
  columns: { gap: spacing.lg },
  wideColumns: { flexDirection: 'row', alignItems: 'flex-start' },
  column: { gap: spacing.lg, minWidth: 0 },
  wideColumn: { flex: 1 },
  heading: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.lg,
  },
  backButton: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.pill,
    borderWidth: 1,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  headingCopy: { flex: 1, gap: spacing.xs },
  title: {
    color: colors.text,
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -0.6,
    lineHeight: 32,
  },
  subtitle: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  section: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.lg,
    padding: spacing.lg,
    width: '100%',
  },
  sectionHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  sectionIcon: {
    alignItems: 'center',
    backgroundColor: colors.aquaSoft,
    borderRadius: radius.md,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  sectionTitle: { flexShrink: 1, color: colors.text, fontSize: 18, fontWeight: '900' },
  onboardingAction: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 64,
  },
  onboardingIcon: {
    alignItems: 'center',
    backgroundColor: colors.lavenderSoft,
    borderRadius: radius.md,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  helpIcon: {
    alignItems: 'center',
    backgroundColor: colors.aquaSoft,
    borderRadius: radius.md,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  onboardingCopy: { flex: 1 },
  onboardingTitle: { color: colors.text, fontSize: 14, fontWeight: '900' },
  onboardingDescription: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 2,
  },
  dangerArea: { paddingHorizontal: spacing.sm },
  pressed: { opacity: 0.7, transform: [{ scale: 0.97 }] },
}));

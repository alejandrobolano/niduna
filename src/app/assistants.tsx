import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { readAssistantAuthorization } from '@/features/assistant-connections/application/assistant-authorization';
import { assistantConsentEnabled, assistantPreviewVisible, AssistantConnectionsPanel } from '@/features/assistant-connections/presentation/assistant-connections-panel';
import { AuthLoadingScreen } from '@/features/auth/presentation/auth-loading-screen';
import { useAuth } from '@/features/auth/presentation/auth-provider';
import { AuthScreen } from '@/features/auth/presentation/auth-screen';
import { supabaseFamilyBabyContextRepository } from '@/features/family/infrastructure/supabase-family-baby-context-repository';
import { FamilyBabyContextErrorScreen } from '@/features/family/presentation/family-baby-switcher';
import { useFamilyBabyContext } from '@/features/family/presentation/use-family-baby-context';
import { resourceScreenContentStyle } from '@/shared/presentation/resource-screen-layout';
import { colors, createThemedStyleSheet, radius, spacing } from '@/shared/presentation/theme';

export default function AssistantsRoute() {
  const { session, status } = useAuth();
  if (!assistantPreviewVisible && !assistantConsentEnabled) return <Redirect href="/settings" />;
  if (status === 'loading') return <AuthLoadingScreen />;
  if (!session) return <AuthScreen />;
  return <AuthenticatedAssistants userId={session.user.id} />;
}

function AuthenticatedAssistants({ userId }: { userId: string }) {
  const router = useRouter();
  const params = useLocalSearchParams();
  const authorization = readAssistantAuthorization(params);
  const context = useFamilyBabyContext(supabaseFamilyBabyContextRepository, userId);
  if (context.status === 'loading') return <AuthLoadingScreen />;
  if (context.status === 'error') return <FamilyBabyContextErrorScreen onRetry={() => void context.refresh()} />;

  const { activeFamily, activeBaby } = context;
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" onPress={() => {
          if (!authorization && router.canGoBack()) router.back();
          else router.replace('/settings');
        }} style={styles.back}>
          <ArrowLeft size={18} color={colors.primaryPressed} />
          <Text style={styles.backText}>Volver a ajustes</Text>
        </Pressable>
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={styles.title}>
            {authorization ? 'Confirma la conexión' : 'Asistentes'}
          </Text>
          <Text style={styles.copy}>
            {authorization ? 'Comprueba el perfil y los datos antes de autorizar.' : 'Conecta ChatGPT o Muse para consultar los cuidados registrados en Niduna.'}
          </Text>
        </View>
        {!assistantConsentEnabled ? <Text style={styles.copy}>El piloto no está disponible en este entorno.</Text>
          : activeFamily && activeBaby?.lifeStage === 'born' ? (
            <AssistantConnectionsPanel key={`${userId}:${activeFamily.id}:${activeBaby.id}`}
              family={activeFamily} baby={activeBaby} authorization={authorization} />
          ) : <Text style={styles.copy}>Selecciona en Relevo el perfil de un bebé que ya haya nacido. Si empezaste a conectar un asistente, vuelve a iniciar la conexión después de seleccionarlo.</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = createThemedStyleSheet((theme) => ({
  safeArea: { flex: 1, backgroundColor: theme.background },
  content: { ...resourceScreenContentStyle, paddingBottom: spacing.xl },
  back: { alignSelf: 'flex-start', alignItems: 'center', flexDirection: 'row', gap: spacing.sm, minHeight: 44, paddingHorizontal: spacing.md, borderColor: theme.border, borderWidth: 1, borderRadius: radius.pill },
  backText: { color: theme.primaryPressed, fontWeight: '800' },
  heading: { gap: spacing.sm },
  title: { color: theme.text, fontSize: 30, lineHeight: 36, fontWeight: '900' },
  copy: { color: theme.textMuted, fontSize: 15, lineHeight: 22 },
}));

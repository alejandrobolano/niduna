import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';

import type { FamilyBabyGroup, FamilyBabySummary } from '@/features/family/domain/family-baby-context';
import type { AssistantAuthorization } from '@/features/assistant-connections/application/assistant-authorization';
import { supabase } from '@/shared/infrastructure/supabase/client';
import { colors, createThemedStyleSheet, radius, spacing } from '@/shared/presentation/theme';
import { AssistantSetupGuide, type AssistantProvider } from './assistant-setup-guide';
import { useAssistantConnectionStatus } from './use-assistant-connection-status';

const configuredIssuer = process.env.EXPO_PUBLIC_NIDUNA_MCP_ISSUER?.replace(/\/$/, '');
export const assistantConsentEnabled =
  process.env.EXPO_PUBLIC_NIDUNA_MCP_ENABLED === 'true' && Boolean(configuredIssuer?.startsWith('https://'));
export const assistantPreviewVisible = process.env.EXPO_PUBLIC_WEB_ENV === 'development';
const providerLabels = { chatgpt: 'ChatGPT', muse: 'Muse' };

export function AssistantConnectionsPanel({ family, baby, authorization }: {
  family: FamilyBabyGroup;
  baby: FamilyBabySummary;
  authorization?: AssistantAuthorization;
}) {
  const providerName = authorization && providerLabels[authorization.provider];
  const authorizingHistory = authorization?.scope === 'care:history';
  const { snapshot, refresh } = useAssistantConnectionStatus(baby.id);
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [openGuide, setOpenGuide] = useState<AssistantProvider>();
  const inFlight = useRef(false);

  async function run(action: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setMessage(undefined);
    try { await action(); }
    catch { setMessage('No pudimos completar la acción. Comprueba el acceso y vuelve a intentarlo.'); }
    finally { inFlight.current = false; setBusy(false); }
  }

  async function approve() {
    if (!configuredIssuer?.startsWith('https://') || !authorization) return;
    const { provider, client_id, redirect_uri, code_challenge, state, scope } = authorization;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error('No session');
    const result = await fetch(`${configuredIssuer}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider, client_id, redirect_uri, challenge: code_challenge, state,
        scope: typeof scope === 'string' ? scope : undefined,
        familyId: family.id, babyId: baby.id,
      }),
    });
    if (!result.ok) throw new Error('Approval failed');
    const response: { redirect?: unknown } = await result.json();
    if (typeof response.redirect !== 'string') throw new Error('Invalid callback');
    const callback = new URL(response.redirect);
    const expected = new URL(redirect_uri);
    if (callback.protocol !== 'https:' || callback.origin !== expected.origin || callback.pathname !== expected.pathname) {
      throw new Error('Invalid callback');
    }
    refresh();
    await Linking.openURL(callback.href);
  }

  return (
    <View style={styles.panel}>
      <View style={styles.profile}>
        <Text style={styles.title}>{baby.name}</Text>
        <Text style={styles.copy}>Familia: {family.name}</Text>
        <Text style={styles.copy}>
          Solo se comparte este perfil, incluso si hay más bebés en tu familia. Para vincular otro, selecciónalo primero en Relevo.
        </Text>
      </View>
      {providerName ? (
        <>
          <Text style={styles.copy}>
            {authorizingHistory
              ? `${providerName} podrá consultar fechas y horas de tomas, pañales y sueño, la cantidad registrada de una toma y el ritmo estimado que ves en Relevo. No recibirá nombres ni notas. Autoriza solo si quieres compartir estos datos.`
              : `${providerName} solo podrá consultar la fecha y hora de la última toma. Autoriza solo si quieres compartir ese dato.`}
          </Text>
          <Pressable accessibilityRole="button" accessibilityState={{ busy }} disabled={busy} onPress={() => void run(approve)} style={styles.action}>
            <Text style={styles.actionText}>{busy ? 'Autorizando…' : `Autorizar a ${providerName}`}</Text>
          </Pressable>
        </>
      ) : (
        <Text style={styles.copy}>
          Elige un asistente para ver cómo conectarlo. Si ya lo vinculaste solo para la última toma, vuelve a conectarlo para autorizar el historial.
        </Text>
      )}
      {!authorization && snapshot.kind === 'loading' ? <Text style={styles.copy}>Comprobando conexiones…</Text> : null}
      {!authorization && snapshot.kind === 'error' ? (
        <Pressable accessibilityRole="button" onPress={refresh} style={styles.action}>
          <Text style={styles.actionText}>No pudimos comprobar las conexiones. Reintentar</Text>
        </Pressable>
      ) : null}
      {!authorization ? (['chatgpt', 'muse'] as const).map((key) => {
        const connection = snapshot.kind === 'ready' ? snapshot.connections.find((item) => item.provider === key) : undefined;
        const status = connection?.status;
        const label = providerLabels[key];
        const expanded = openGuide === key;
        const Chevron = expanded ? ChevronUp : ChevronDown;
        return (
          <View key={key} style={styles.provider}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
              accessibilityLabel={`Instrucciones para conectar ${label}`}
              onPress={() => setOpenGuide(expanded ? undefined : key)}
              style={styles.providerHeading}>
              <View style={styles.providerCopy}>
                <Text style={styles.title}>{label}</Text>
                {snapshot.kind === 'ready' ? <Text style={styles.copy} accessibilityLiveRegion="polite">
                  {status === 'connected' ? 'Conectado a Niduna' : status === 'pending' ? 'Autorización pendiente' : 'No conectado'}
                </Text> : null}
              </View>
              <Chevron size={20} color={colors.primaryPressed} />
            </Pressable>
            {expanded && configuredIssuer ? <AssistantSetupGuide provider={key} issuer={configuredIssuer} /> : null}
            {connection ? (
              <View style={styles.actions}>
                <Pressable accessibilityRole="button" disabled={busy} style={styles.action}
                  onPress={() => void run(async () => {
                    const { error } = await supabase.rpc('revoke_mcp_feeding_connection', { target_connection_id: connection.id });
                    if (error) throw error;
                    refresh();
                    setMessage('Permiso retirado.');
                  })}>
                  <Text style={styles.actionText}>{status === 'connected' ? 'Desconectar' : 'Retirar permiso'} {label}</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        );
      }) : null}
      {!authorization ? <Text style={styles.copy}>
        Para comprobar la conexión, abre un chat nuevo y pregunta: «Consulta en Niduna la última toma registrada».
      </Text> : null}
      <Text style={styles.copy}>Desconectar impide nuevas consultas, pero no borra las respuestas guardadas en el chat.</Text>
      {message ? <Text accessibilityLiveRegion="polite" style={styles.copy}>{message}</Text> : null}
    </View>
  );
}

const styles = createThemedStyleSheet((colors) => ({
  panel: { gap: spacing.lg },
  profile: { gap: spacing.xs, borderRadius: radius.md, backgroundColor: colors.aquaSoft, padding: spacing.md },
  provider: { gap: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, paddingVertical: spacing.sm },
  providerHeading: { minHeight: 48, alignItems: 'center', flexDirection: 'row', gap: spacing.sm, justifyContent: 'space-between' },
  providerCopy: { flex: 1, minWidth: 0 },
  title: { color: colors.text, fontSize: 16, fontWeight: '800' },
  copy: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  action: { alignSelf: 'flex-start', borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, justifyContent: 'center', minHeight: 44, padding: spacing.md },
  actionText: { color: colors.primaryPressed, fontWeight: '700' },
}));

import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';

import type { FamilyBabyGroup, FamilyBabySummary } from '@/features/family/domain/family-baby-context';
import { supabase } from '@/shared/infrastructure/supabase/client';
import { createThemedStyleSheet, radius, spacing } from '@/shared/presentation/theme';

const configuredIssuer = process.env.EXPO_PUBLIC_NIDUNA_MCP_ISSUER?.replace(/\/$/, '');
export const assistantConsentEnabled =
  process.env.EXPO_PUBLIC_NIDUNA_MCP_ENABLED === 'true' && Boolean(configuredIssuer?.startsWith('https://'));
export const assistantPreviewVisible = process.env.EXPO_PUBLIC_WEB_ENV === 'development';
const providerLabels = { chatgpt: 'ChatGPT', muse: 'Muse' };
const providerSetup = { chatgpt: 'https://chatgpt.com/plugins', muse: 'https://muse.ai/' };

function providerLabel(key: string) {
  return key === 'chatgpt' || key === 'muse' ? providerLabels[key] : undefined;
}

export function AssistantConnectionsUnavailable() {
  return (
    <View style={styles.panel}>
      <Text style={styles.title}>Asistentes conectados</Text>
      <Text style={styles.copy}>El piloto de ChatGPT y Muse aún no está disponible en este entorno. No se ha compartido ningún dato.</Text>
    </View>
  );
}

export function AssistantConnectionsPanel({ family, baby }: { family: FamilyBabyGroup; baby: FamilyBabySummary }) {
  const { provider, client_id, redirect_uri, code_challenge, state } = useLocalSearchParams();
  const providerName = typeof provider === 'string' ? providerLabel(provider) : undefined;
  const [connections, setConnections] = useState<{ id: string; provider: string }[]>();
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void supabase.rpc('list_mcp_feeding_connections', { target_baby_id: baby.id }).then(({ data, error }) => {
      if (!active) return;
      if (error) setMessage('No pudimos cargar las conexiones.');
      else setConnections(data);
    });
    return () => { active = false; };
  }, [baby.id, attempt]);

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
    if (!configuredIssuer?.startsWith('https://') || !providerName ||
        typeof client_id !== 'string' || typeof redirect_uri !== 'string' ||
        typeof code_challenge !== 'string' || typeof state !== 'string') return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error('No session');
    const result = await fetch(`${configuredIssuer}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, client_id, redirect_uri, challenge: code_challenge, state, familyId: family.id, babyId: baby.id }),
    });
    if (!result.ok) throw new Error('Approval failed');
    const response: { redirect?: unknown } = await result.json();
    if (typeof response.redirect !== 'string') throw new Error('Invalid callback');
    const callback = new URL(response.redirect);
    const expected = new URL(redirect_uri);
    if (callback.protocol !== 'https:' || callback.origin !== expected.origin || callback.pathname !== expected.pathname) {
      throw new Error('Invalid callback');
    }
    setAttempt((value) => value + 1);
    await Linking.openURL(callback.href);
  }

  return (
    <View style={styles.panel}>
      <Text style={styles.title}>Asistentes conectados</Text>
      <Text style={styles.copy}>Familia: {family.name} · Bebé: {baby.name}</Text>
      <Text style={styles.copy}>
        El asistente solo puede consultar la fecha y hora de la última toma autorizada. Desconectarlo impide nuevas consultas, pero no borra respuestas guardadas en el chat.
      </Text>
      {providerName ? (
        <>
          <Text style={styles.copy}>{providerName} recibirá ese dato cuando lo consultes. Autoriza solo si quieres compartirlo con este proveedor.</Text>
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => void run(approve)} style={styles.action}>
            <Text style={styles.actionText}>Autorizar a {providerName}</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={styles.copy}>Empieza en tu asistente. Volverás a Niduna para revisar qué última toma autorizas a consultar.</Text>
          <View style={styles.actions}>
            {(['chatgpt', 'muse'] as const).map((key) => (
              <Pressable key={key} accessibilityRole="link" disabled={busy} style={styles.action}
                onPress={() => void run(() => Linking.openURL(providerSetup[key]))}>
                <Text style={styles.actionText}>Abrir {providerLabels[key]}</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
      {connections?.map(({ id, provider: key }) => (
        <Pressable key={id} accessibilityRole="button" disabled={busy} style={styles.action}
          onPress={() => void run(async () => {
            const { error } = await supabase.rpc('revoke_mcp_feeding_connection', { target_connection_id: id });
            if (error) throw error;
            setConnections((items) => items?.filter((item) => item.id !== id));
            setMessage('Conexión revocada.');
          })}
        >
          <Text style={styles.actionText}>Desconectar {providerLabel(key) ?? key}</Text>
        </Pressable>
      ))}
      {message ? <Text accessibilityLiveRegion="polite" style={styles.copy}>{message}</Text> : null}
    </View>
  );
}

const styles = createThemedStyleSheet((colors) => ({
  panel: { gap: spacing.sm },
  title: { color: colors.text, fontSize: 16, fontWeight: '800' },
  copy: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  action: { alignSelf: 'flex-start', borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, padding: spacing.md },
  actionText: { color: colors.primaryPressed, fontWeight: '700' },
}));

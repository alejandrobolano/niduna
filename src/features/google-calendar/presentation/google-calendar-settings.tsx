import { useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarDays, Check, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Platform, Pressable, Text, View } from 'react-native';

import type { FamilyBabyGroup } from '@/features/family/domain/family-baby-context';
import { hasCurrentFeedingCalendarEstimate } from '@/features/google-calendar/infrastructure/read-feeding-calendar-availability';
import { supabase } from '@/shared/infrastructure/supabase/client';
import { colors, createThemedStyleSheet, radius, spacing } from '@/shared/presentation/theme';

export const calendarEnabled = process.env.EXPO_PUBLIC_NIDUNA_FEEDING_CALENDAR === 'true';
const calendarSettingsUrl = process.env.EXPO_PUBLIC_NIDUNA_FEEDING_CALENDAR_ENV === 'development'
  ? 'https://dev.niduna.com/settings'
  : 'https://app.niduna.com/settings';
type CalendarAction = { action: 'status' | 'begin' | 'disconnect' | 'sync'; familyId: string }
  | { action: 'retention'; familyId: string; keepExpiredEvent: boolean }
  | { action: 'finish'; state: string; code: string };
type CalendarStatus = 'unlinked' | 'active' | 'reconnect' | 'disconnecting';
type Reply = { status?: CalendarStatus; authorizeUrl?: string; state?: string; syncedAt?: string; syncRequestedAt?: string; keepExpiredEvent?: boolean };
type Connection = { familyId: string; status?: CalendarStatus; syncedAt?: string; keepExpiredEvent?: boolean };

async function send(action: CalendarAction): Promise<Reply> {
  const { data, error } = await supabase.functions.invoke<Reply>('google-feeding-calendar', { body: action });
  if (error || !data) throw new Error('calendar_request_failed');
  return data;
}

export function GoogleCalendarSettings({ families, activeFamilyId }: {
  families: FamilyBabyGroup[];
  activeFamilyId?: string;
}) {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [picked, setPicked] = useState<string>();
  const [connection, setConnection] = useState<Connection>();
  const [busy, setBusy] = useState(false);
  const [syncRequest, setSyncRequest] = useState<{ familyId: string; at: string }>();
  const [syncResult, setSyncResult] = useState<{ at: string; hasEstimate?: boolean }>();
  const [voiceHelpOpen, setVoiceHelpOpen] = useState(false);
  const [message, setMessage] = useState('');
  const pending = useRef<string>(undefined);
  const family = families.find(({ id }) => id === picked)
    ?? families.find(({ id }) => id === activeFamilyId) ?? families[0];
  const familyId = family?.id;
  const selectedConnection = connection?.familyId === familyId ? connection : undefined;
  const status = selectedConnection?.status;
  const keepExpiredEvent = selectedConnection?.keepExpiredEvent;
  const babyName = family?.babies.find((baby) => baby.lifeStage === 'born')?.name;
  const requestedAt = syncRequest?.familyId === familyId ? syncRequest?.at : undefined;
  const syncedAt = connection?.familyId === familyId ? connection?.syncedAt : undefined;
  const syncCompleted = Boolean(requestedAt && syncedAt && Date.parse(syncedAt) >= Date.parse(requestedAt));
  const checkedResult = syncResult?.at === requestedAt ? syncResult : undefined;

  useEffect(() => {
    if (!syncCompleted || !syncedAt || !requestedAt || !family || checkedResult) return;
    let active = true;
    const babyIds = [...family.babies, ...family.unfollowedBabies]
      .filter(({ lifeStage }) => lifeStage === 'born').map(({ id }) => id);
    void hasCurrentFeedingCalendarEstimate(babyIds, syncedAt)
      .then((hasEstimate) => { if (active) setSyncResult({ at: requestedAt, hasEstimate }); })
      .catch(() => { if (active) setSyncResult({ at: requestedAt }); });
    return () => { active = false; };
  }, [checkedResult, family, requestedAt, syncCompleted, syncedAt]);

  const refresh = useCallback(async () => {
    if (!familyId || Platform.OS !== 'web') return;
    try {
      const result = await send({ action: 'status', familyId });
      setConnection({ familyId, status: result.status, syncedAt: result.syncedAt,
        keepExpiredEvent: result.keepExpiredEvent });
    } catch { setMessage('No pudimos comprobar la conexión. Recarga e inténtalo de nuevo.'); }
  }, [familyId]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const initial = setTimeout(() => void refresh(), 0);
    const id = setInterval(() => void refresh(), 15_000);
    return () => { clearTimeout(initial); clearInterval(id); };
  }, [refresh]);

  const { feedingCalendar, state, code, error: returnError } = params;
  const connecting = feedingCalendar === 'return' && typeof code === 'string';
  useEffect(() => {
    if (Platform.OS !== 'web' || feedingCalendar !== 'return' || typeof state !== 'string' || (typeof code !== 'string' && typeof returnError !== 'string')) return;
    const sessionKey = 'niduna.feeding-calendar.oauth';
    if (pending.current === state || window.sessionStorage.getItem(sessionKey) !== state) return;
    pending.current = state;
    window.sessionStorage.removeItem(sessionKey);
    if (typeof code !== 'string') {
      router.replace('/settings');
      void Promise.resolve().then(() => setMessage('No se autorizó Google Calendar.'));
      return;
    }
    void send({ action: 'finish', state, code }).then(async () => {
      setMessage('Google Calendar está vinculado. La primera sincronización puede tardar un minuto.');
      await refresh();
    }).catch(() => setMessage('No se pudo vincular Google Calendar. Comprueba los permisos e inténtalo de nuevo.'))
      .finally(() => router.replace('/settings'));
  }, [code, feedingCalendar, refresh, returnError, router, state]);

  async function begin() {
    if (!familyId || busy || connecting) return;
    setBusy(true);
    setMessage('');
    try {
      const result = await send({ action: 'begin', familyId });
      if (!result.authorizeUrl || !result.state || new URL(result.authorizeUrl).origin !== 'https://accounts.google.com') throw new Error();
      window.sessionStorage.setItem('niduna.feeding-calendar.oauth', result.state);
      window.location.assign(result.authorizeUrl);
    } catch { setMessage('No pudimos abrir la autorización de Google. Vuelve a intentarlo.'); }
    finally { setBusy(false); }
  }

  async function disconnect() {
    if (!familyId || busy || connecting) return;
    setBusy(true);
    try {
      const result = await send({ action: 'disconnect', familyId });
      setConnection({ familyId, status: result.status });
      setSyncRequest(undefined);
      setMessage('Niduna ha detenido la sincronización. Si ya revocaste el permiso en Google, retira allí los eventos que queden.');
    } catch { setMessage('No pudimos desconectar Google Calendar. Vuelve a intentarlo.'); }
    finally { setBusy(false); }
  }

  async function requestSync() {
    if (!familyId || status !== 'active' || busy || connecting) return;
    setBusy(true);
    setMessage('');
    try {
      const result = await send({ action: 'sync', familyId });
      if (!result.syncRequestedAt) throw new Error('calendar_request_not_queued');
      setSyncRequest({ familyId, at: result.syncRequestedAt });
    } catch { setMessage('No pudimos solicitar la sincronización. Vuelve a intentarlo.'); }
    finally { setBusy(false); }
  }

  async function changeRetentionPreference() {
    if (!familyId || status !== 'active' || typeof keepExpiredEvent !== 'boolean' || busy || connecting) return;
    setBusy(true);
    setMessage('');
    try {
      const result = await send({ action: 'retention', familyId, keepExpiredEvent: !keepExpiredEvent });
      if (typeof result.keepExpiredEvent !== 'boolean') throw new Error('calendar_retention_unavailable');
      setConnection((current) => current?.familyId === familyId
        ? { ...current, keepExpiredEvent: result.keepExpiredEvent } : current);
    } catch { setMessage('No pudimos guardar la preferencia del calendario. Vuelve a intentarlo.'); }
    finally { setBusy(false); }
  }

  if (!family) return null;
  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <CalendarDays size={20} color={colors.primaryPressed} />
        <Text accessibilityRole="header" style={styles.title}>Google Calendar</Text>
      </View>
      <Text style={styles.copy}>Mantiene una sola franja estimada por bebé en un calendario privado de Niduna. El título incluye el nombre del bebé y podría leerse en voz alta. No se envía el historial de tomas.</Text>
      {Platform.OS !== 'web' ? (
        <Pressable accessibilityRole="link" style={styles.button}
          onPress={() => void Linking.openURL(calendarSettingsUrl).catch(() => setMessage('No pudimos abrir Ajustes en el navegador.'))}>
          <Text style={styles.action}>Gestionar en el navegador</Text>
        </Pressable>
      ) : (
        <>
          <Text style={styles.title}>Familia: {family.name}</Text>
          {families.length > 1 ? <View style={styles.choices}>{families.map((item) => (
            <Pressable key={item.id} accessibilityRole="button"
              accessibilityState={{ selected: item.id === familyId }}
              disabled={busy || connecting} onPress={() => { setConnection(undefined); setMessage(''); setSyncRequest(undefined); setPicked(item.id); }}
              style={[styles.button, item.id === familyId && styles.selected]}>
              <Text style={styles.action}>{item.name}</Text>
            </Pressable>
          ))}</View> : null}
          {status === 'active' || status === 'reconnect' ? (
            <Text style={styles.copy}>{status === 'active' ? 'Familia vinculada.' : 'Google necesita que vuelvas a autorizar la conexión.'}</Text>
          ) : status === 'disconnecting' ? <Text style={styles.copy}>Retirando los eventos sincronizados…</Text> : null}
          <View style={styles.choices}>
            {status === 'active' ? <Pressable accessibilityRole="button"
              accessibilityState={{ disabled: busy || connecting }}
              disabled={busy || connecting} onPress={() => void requestSync()}
              style={[styles.button, styles.syncButton, (busy || connecting) && styles.disabled]}>
              <RefreshCw size={17} color={colors.primaryPressed} />
              <Text style={styles.action}>Sincronizar ahora</Text>
            </Pressable> : null}
            {status === 'unlinked' || status === 'reconnect' ? <Pressable accessibilityRole="button" disabled={busy || connecting}
              onPress={() => void begin()} style={styles.button}>
              <Text style={styles.action}>{status === 'reconnect' ? 'Volver a conectar Google' : 'Conectar Google Calendar'}</Text>
            </Pressable> : null}
            {status === 'active' || status === 'reconnect' ? <Pressable accessibilityRole="button" disabled={busy || connecting}
              onPress={() => void disconnect()} style={styles.button}>
              <Text style={styles.action}>Desconectar esta familia</Text>
            </Pressable> : null}
          </View>
          {status === 'active' && typeof keepExpiredEvent === 'boolean' ? (
            <Pressable accessibilityRole="checkbox"
              accessibilityLabel="Conservar la última estimación cuando venza"
              accessibilityHint="Cuando haya una nueva estimación, se actualizará el mismo evento."
              accessibilityState={{ checked: keepExpiredEvent, disabled: busy || connecting }}
              disabled={busy || connecting}
              onPress={() => void changeRetentionPreference()}
              style={({ pressed }) => [styles.retentionOption, (pressed || busy || connecting) && styles.disabled]}>
              <View style={[styles.checkbox, keepExpiredEvent && styles.checkboxChecked]}>
                {keepExpiredEvent ? <Check size={14} color={colors.onAccent} strokeWidth={3} /> : null}
              </View>
              <View style={styles.retentionCopy}>
                <Text style={styles.retentionLabel}>Conservar la última estimación cuando venza</Text>
                <Text style={styles.copy}>La próxima estimación actualizará el mismo evento.</Text>
              </View>
            </Pressable>
          ) : null}
          {status === 'active' && requestedAt ? (
            <Text accessibilityLiveRegion="polite" style={styles.copy}>
              {!syncCompleted ? 'Sincronización solicitada. Puede tardar unos minutos.'
                : !checkedResult ? 'Comprobando si hay una franja vigente…'
                  : checkedResult.hasEstimate === false ? 'Sincronización completada. No hay una nueva franja vigente para enviar a Calendar.'
                    : checkedResult.hasEstimate === true ? 'Sincronización completada.'
                      : 'Sincronización completada. No pudimos comprobar si hay una franja vigente.'}
            </Text>
          ) : null}
        </>
      )}
      {connecting ? <Text style={styles.copy}>Completando la autorización…</Text> : null}
      {message ? <Text accessibilityLiveRegion="polite" style={styles.copy}>{message}</Text> : null}
      {(status === 'active' || Platform.OS !== 'web') ? (
        <View style={styles.voiceHelp}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: voiceHelpOpen }}
            style={styles.voiceToggle} onPress={() => setVoiceHelpOpen((open) => !open)}>
            <Text style={styles.voiceLabel}>Cómo preguntar a Hey Google</Text>
            {voiceHelpOpen ? <ChevronUp size={16} color={colors.textMuted} />
              : <ChevronDown size={16} color={colors.textMuted} />}
          </Pressable>
          {voiceHelpOpen ? <>
            <Text style={styles.copy}>Activa el calendario Niduna en tu asistente y prueba:</Text>
            <Text style={styles.copy}>«Hey Google, ¿cuál es mi próximo evento en el calendario Niduna?»</Text>
            <Text style={styles.copy}>«Hey Google, ¿cuál es el próximo evento de {babyName ?? 'mi bebé'} en el calendario Niduna?»</Text>
            <Text style={styles.copy}>Si no reconoce el calendario por su nombre, prueba «Hey Google, ¿cuál es mi próximo evento?».</Text>
          </> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = createThemedStyleSheet((theme) => ({
  section: { gap: spacing.sm, paddingTop: spacing.md },
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { color: theme.text, fontSize: 15, fontWeight: '800', flexShrink: 1 },
  copy: { color: theme.textMuted, fontSize: 14, lineHeight: 21 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  button: { minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start', borderWidth: 1,
    borderColor: theme.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  selected: { backgroundColor: theme.aquaSoft, borderColor: theme.primaryPressed },
  syncButton: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: theme.aquaSoft },
  disabled: { opacity: 0.6 },
  retentionOption: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48, paddingVertical: spacing.xs, alignSelf: 'flex-start', maxWidth: '100%' },
  checkbox: { width: 20, height: 20, borderWidth: 1, borderColor: theme.primaryPressed, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  checkboxChecked: { backgroundColor: theme.primaryPressed },
  retentionCopy: { flexShrink: 1 },
  retentionLabel: { color: theme.text, fontSize: 14, fontWeight: '600' },
  voiceHelp: { gap: spacing.xs, paddingTop: spacing.sm },
  voiceToggle: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: spacing.xs, minHeight: 48, maxWidth: '100%' },
  voiceLabel: { color: theme.textMuted, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  action: { color: theme.primaryPressed, fontWeight: '800', flexShrink: 1 },
}));

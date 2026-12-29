import { ChevronDown, ChevronUp, MessageSquarePlus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { prepareFeedback, type FeedbackDraft } from '@/features/feedback/domain/feedback';
import { supabase } from '@/shared/infrastructure/supabase/client';
import { colors, createThemedStyleSheet, radius, spacing } from '@/shared/presentation/theme';

const initial: FeedbackDraft = { category: 'ideas', subject: '', message: '', name: '', email: '' };
const categories = [['ideas', 'Idea'], ['q-a', 'Pregunta'], ['general', 'General']] as const;
const fields = [
  ['subject', 'Título', 120],
  ['message', 'Mensaje', 3000],
  ['name', 'Nombre (opcional)', 80],
  ['email', 'Correo para responderte (opcional)', 254],
] as const;
const errors = {
  subject: 'El título debe tener al menos 3 caracteres.',
  message: 'Cuéntanos un poco más (mínimo 10 caracteres).',
  email: 'Revisa el correo o déjalo vacío.',
  name: 'El nombre admite hasta 80 caracteres.',
};

export function FeedbackPanel() {
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState(initial);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const Chevron = expanded ? ChevronUp : ChevronDown;

  async function submit() {
    if (sending) return;
    const submission = prepareFeedback(draft);
    if (typeof submission === 'string') {
      setError(errors[submission]);
      return;
    }
    setSending(true);
    setError('');
    try {
      const result = await supabase.from('product_feedback').insert(submission);
      if (result.error?.message === 'feedback_rate_limit') {
        setError('Has enviado cinco mensajes en una hora. Prueba más tarde.');
        return;
      }
      if (result.error) throw result.error;
      setSent(true);
      setDraft(initial);
      setExpanded(false);
    } catch {
      setError('No pudimos confirmar el envío. Revisa la conexión e inténtalo de nuevo.');
    } finally {
      setSending(false);
    }
  }

  return (
    <View style={styles.section}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} disabled={sending}
        onPress={() => { setExpanded(!expanded); setSent(false); }} style={styles.toggle}>
        <MessageSquarePlus color={colors.primaryPressed} size={20} />
        <Text style={styles.title}>Enviar comentarios</Text>
        <Chevron color={colors.textMuted} size={18} />
      </Pressable>
      {sent ? <Text accessibilityLiveRegion="polite" style={styles.caption}>Gracias. Tu mensaje está pendiente de revisión privada.</Text> : null}
      {expanded ? (
        <>
          <Text style={styles.caption}>El equipo revisará tu mensaje en privado. Podrá publicar una versión revisada en GitHub Discussions. No incluyas datos personales ni del bebé en el título o el mensaje.</Text>
          <View style={styles.options}>
            {categories.map(([value, label]) => (
              <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: draft.category === value }}
                disabled={sending} onPress={() => setDraft({ ...draft, category: value })}
                style={[styles.option, draft.category === value && styles.selected]}>
                <Text style={draft.category === value ? styles.selectedLabel : styles.label}>{label}</Text>
              </Pressable>
            ))}
          </View>
          {fields.map(([key, label, limit]) => (
            <View key={key} style={styles.field}>
              <Text style={styles.label}>{label}</Text>
              <TextInput accessibilityLabel={label} editable={!sending} value={draft[key]} maxLength={limit}
                multiline={key === 'message'} autoCapitalize={key === 'email' ? 'none' : 'sentences'}
                autoCorrect={key !== 'email'} keyboardType={key === 'email' ? 'email-address' : 'default'}
                onChangeText={(value) => { setDraft({ ...draft, [key]: value }); setError(''); }}
                style={[styles.input, key === 'message' && styles.message]} />
            </View>
          ))}
          <Text style={styles.caption}>El nombre y el correo son privados. Solo los usaremos para responderte.</Text>
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          <Pressable accessibilityRole="button" disabled={sending} onPress={() => void submit()}
            style={[styles.option, styles.selected]}>
            <Text style={styles.selectedLabel}>{sending ? 'Enviando…' : 'Enviar a revisión'}</Text>
          </Pressable>
        </>
      ) : null}
    </View>
  );
}

const styles = createThemedStyleSheet((theme) => ({
  section: { gap: spacing.md },
  toggle: { alignItems: 'center', flexDirection: 'row', gap: spacing.md, minHeight: 52 },
  title: { flex: 1, color: theme.text, fontSize: 14, fontWeight: '800' },
  caption: { color: theme.textMuted, fontSize: 13, lineHeight: 19 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  option: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', minHeight: 46,
    paddingHorizontal: spacing.sm, backgroundColor: theme.surface, borderRadius: radius.md },
  selected: { backgroundColor: theme.primary },
  selectedLabel: { color: theme.onAccent, fontWeight: '800', fontSize: 13 },
  field: { gap: spacing.xs },
  label: { color: theme.text, fontSize: 13, fontWeight: '700' },
  input: { color: theme.text, fontSize: 16, minHeight: 48, padding: spacing.md, borderRadius: radius.md,
    borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface },
  message: { minHeight: 110, textAlignVertical: 'top' },
  error: { color: theme.error, fontSize: 13 },
}));

import { MessageSquarePlus } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Pressable, Text, TextInput, View } from 'react-native';

import { categories, prepareFeedback, type Feedback } from '@/features/feedback/domain/feedback';
import { publishFeedback } from '@/features/feedback/infrastructure/publish-feedback';
import { ResourceFormModal } from '@/shared/presentation/resource-form';
import { colors, createThemedStyleSheet, radius, spacing } from '@/shared/presentation/theme';

const discussionsUrl = 'https://github.com/alejandrobolano/niduna/discussions';
const supportEmail = 'soporte@niduna.com';

const errors = {
  invalid: 'Elige una categoría.',
  subject: 'Escribe un título de al menos 3 caracteres.',
  message: 'Cuéntanos un poco más (mínimo 10 caracteres).',
  privacy: 'Retira correos, menciones, teléfonos y enlaces antes de publicar.',
  session: 'Necesitas una sesión activa y el correo confirmado.',
  limit: 'Espera un minuto antes de publicar otra vez.',
  disabled: 'La publicación aún no está configurada en este entorno.',
  unknown: 'No pudimos confirmar el envío. Revisa Discussions antes de repetirlo.',
};

export function FeedbackModal({ onClose }: { onClose: () => void }) {
  const [draft, setDraft] = useState<Feedback>({ category: 'ideas', subject: '', message: '' });
  const [preview, setPreview] = useState<Feedback>();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [url, setUrl] = useState('');
  const [linkError, setLinkError] = useState('');

  async function openLink(target: string) {
    setLinkError('');
    try {
      await Linking.openURL(target);
    } catch {
      setLinkError(target.startsWith('mailto:')
        ? `No se pudo abrir tu aplicación de correo. Escribe a ${supportEmail}.`
        : `No se pudo abrir GitHub. Copia este enlace: ${target}`);
    }
  }

  const discussionsLink = (
    <Text accessibilityRole="link" style={styles.link} onPress={() => void openLink(discussionsUrl)}>GitHub Discussions</Text>
  );

  function review() {
    setLinkError('');
    const value = prepareFeedback(draft);
    if (typeof value === 'string') return setError(errors[value]);
    setError('');
    setPreview(value);
  }

  async function send() {
    if (!preview || sending) return;
    setLinkError('');
    setSending(true);
    setError('');
    try {
      const result = await publishFeedback(preview);
      if (typeof result === 'string') setError(errors[result]);
      else setUrl(result.url);
    } catch {
      setError(errors.unknown);
    } finally {
      setSending(false);
    }
  }

  return (
    <ResourceFormModal visible title={url ? 'Comentario publicado' : preview ? 'Antes de publicar' : 'Enviar comentarios'}
      icon={<MessageSquarePlus color={colors.primaryPressed} size={22} />} onClose={() => { if (!sending) onClose(); }}>
      {url ? (
        <Pressable accessibilityRole="link" style={styles.button} onPress={() => void openLink(url)}>
          <Text style={styles.selectedLabel}>Ver en GitHub Discussions</Text>
        </Pressable>
      ) : preview ? (
        <>
          <Text style={styles.label}>{categories[preview.category]} · {preview.subject}</Text>
          <Text style={styles.copy}>{preview.message}</Text>
          <Text style={styles.warning}>Cualquier persona podrá leer este texto en {discussionsLink}. No hay revisión previa. Comprueba que no incluya nombres, datos de tu bebé ni información privada.</Text>
          <Pressable accessibilityRole="button" disabled={sending} style={styles.button} onPress={() => void send()}>
            <Text style={styles.selectedLabel}>{sending ? 'Publicando…' : 'Publicar en GitHub'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={sending} style={styles.option} onPress={() => { setError(''); setPreview(undefined); }}>
            <Text style={styles.label}>Volver a editar</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={styles.copy}>El bot de Niduna publicará tu mensaje en {discussionsLink}. Será público. No enviaremos tu perfil ni tu correo a GitHub.</Text>
          <Text style={styles.copy}>
            ¿Necesitas ayuda personalizada? Escribe por privado a{' '}
            <Text accessibilityRole="link" style={styles.link} onPress={() => void openLink(`mailto:${supportEmail}`)}>{supportEmail}</Text>.
          </Text>
          <View style={styles.options}>
            {(['ideas', 'q-a', 'general'] as const).map(category => (
              <Pressable key={category} accessibilityRole="radio" accessibilityState={{ checked: draft.category === category }}
                onPress={() => setDraft({ ...draft, category })}
                style={[styles.option, draft.category === category && styles.button]}>
                <Text style={draft.category === category ? styles.selectedLabel : styles.label}>{categories[category]}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.label}>Título</Text>
          <TextInput accessibilityLabel="Título" value={draft.subject} onChangeText={subject => setDraft({ ...draft, subject })}
            maxLength={120} style={styles.input} />
          <Text style={styles.label}>Mensaje</Text>
          <TextInput accessibilityLabel="Mensaje" multiline value={draft.message} onChangeText={message => setDraft({ ...draft, message })}
            maxLength={3000} style={[styles.input, styles.message]} />
          <Pressable accessibilityRole="button" style={styles.button} onPress={review}>
            <Text style={styles.selectedLabel}>Revisar comentario</Text>
          </Pressable>
        </>
      )}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {linkError ? <Text selectable accessibilityRole="alert" style={styles.error}>{linkError}</Text> : null}
    </ResourceFormModal>
  );
}

const styles = createThemedStyleSheet(theme => ({
  copy: { color: theme.textMuted, fontSize: 15, lineHeight: 22 },
  link: { color: theme.primaryPressed, fontWeight: '700', textDecorationLine: 'underline' },
  warning: { color: theme.text, backgroundColor: theme.surfaceMuted, padding: spacing.lg, borderRadius: radius.md, lineHeight: 22 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  option: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', minHeight: 48,
    paddingHorizontal: spacing.md, backgroundColor: theme.surfaceMuted, borderRadius: radius.md },
  button: { backgroundColor: theme.primary, borderRadius: radius.md, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  selectedLabel: { color: theme.onAccent, fontWeight: '800', textAlign: 'center' },
  label: { color: theme.text, fontSize: 14, fontWeight: '800' },
  input: { color: theme.text, fontSize: 16, minHeight: 48, padding: spacing.md, borderRadius: radius.md,
    borderWidth: 1, borderColor: theme.border, backgroundColor: theme.background },
  message: { minHeight: 110, textAlignVertical: 'top' },
  error: { color: theme.error, fontSize: 13 },
}));

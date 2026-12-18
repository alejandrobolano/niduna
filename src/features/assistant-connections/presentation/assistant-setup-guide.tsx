import * as Clipboard from 'expo-clipboard';
import { Copy, ExternalLink } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';

import { colors, createThemedStyleSheet, radius, spacing } from '@/shared/presentation/theme';

export type AssistantProvider = 'chatgpt' | 'muse';

const setup = {
  chatgpt: {
    name: 'ChatGPT',
    url: 'https://chatgpt.com/plugins',
    help: 'https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt',
    steps: [
      'En ChatGPT web, abre Plugins → + → Añadir servidor MCP personalizado. Si ves la interfaz anterior, busca Ajustes → Apps → Crear.',
      'Pon «Niduna (dev)» como nombre, pega la URL del servidor y elige OAuth. No compartas contraseñas ni claves.',
      'Crea el plugin. Cuando ChatGPT te lleve a Niduna, revisa el perfil y autoriza. Luego selecciona el plugin en un chat nuevo.',
    ],
    note: 'Si no aparece la opción para añadir un servidor, comprueba los permisos de tu cuenta o espacio de trabajo.',
  },
  muse: {
    name: 'Muse',
    url: 'https://muse.ai/',
    help: 'https://www.meta.com/en-gb/help/superintelligence/1687253048996149/',
    steps: [
      'Abre un chat en Muse y envía el mensaje de abajo. Abrir Muse por sí solo no lo conecta.',
      'Sigue el enlace de autorización que te ofrezca Muse. En Niduna, revisa el perfil antes de conceder acceso.',
    ],
    note: 'Si Muse no ofrece crear el conector ni abre la autorización, no se ha vinculado. No pegues contraseñas ni tokens en el chat.',
  },
};

export function AssistantSetupGuide({ issuer, provider }: { issuer: string; provider: AssistantProvider }) {
  const [feedback, setFeedback] = useState('');
  const info = setup[provider];
  const isMuse = provider === 'muse';
  const value = isMuse
    ? `Crea un conector personalizado MCP llamado «Niduna (dev)». Usa ${issuer} como URL del servidor y OAuth para iniciar la autorización en Niduna.`
    : issuer;

  async function copy() {
    try {
      if (!await Clipboard.setStringAsync(value)) throw new Error('clipboard_unavailable');
      setFeedback(isMuse ? 'Mensaje copiado.' : 'URL copiada.');
    } catch {
      setFeedback('No pudimos copiarlo. Puedes seleccionar el texto y copiarlo manualmente.');
    }
  }

  async function open(url: string) {
    try { await Linking.openURL(url); }
    catch { setFeedback('No pudimos abrir el enlace. Vuelve a intentarlo.'); }
  }

  return (
    <View style={styles.guide}>
      {info.steps.map((step, index) => (
        <View key={step} style={styles.step}>
          <Text style={styles.number}>{index + 1}.</Text>
          <Text style={[styles.copy, styles.stepCopy]}>{step}</Text>
        </View>
      ))}
      <View style={styles.valueBox}>
        <Text style={styles.label}>{isMuse ? 'Mensaje para Muse' : 'URL del servidor MCP'}</Text>
        <Text selectable style={styles.copy}>{value}</Text>
      </View>
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" onPress={() => void copy()}
          style={({ pressed }) => [styles.action, styles.primary, pressed && styles.pressed]}>
          <Copy size={16} color={colors.primaryPressed} />
          <Text style={styles.actionText}>{isMuse ? 'Copiar mensaje' : 'Copiar URL'}</Text>
        </Pressable>
        <Pressable accessibilityRole="link" onPress={() => void open(info.url)}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
          <ExternalLink size={16} color={colors.primaryPressed} />
          <Text style={styles.actionText}>Abrir {info.name}</Text>
        </Pressable>
      </View>
      {feedback ? <Text accessibilityLiveRegion="polite" style={styles.copy}>{feedback}</Text> : null}
      <Text style={styles.copy}>{info.note}</Text>
      <Pressable accessibilityRole="link" onPress={() => void open(info.help)} style={styles.help}>
        <Text style={styles.helpText}>Ayuda oficial de {info.name}</Text>
      </Pressable>
    </View>
  );
}

const styles = createThemedStyleSheet((theme) => ({
  guide: { gap: spacing.sm },
  step: { flexDirection: 'row', gap: spacing.sm },
  stepCopy: { flex: 1, minWidth: 0 },
  number: { color: theme.primaryPressed, fontWeight: '800', lineHeight: 21 },
  copy: { color: theme.textMuted, fontSize: 14, lineHeight: 21 },
  label: { color: theme.text, fontSize: 13, fontWeight: '800' },
  valueBox: { backgroundColor: theme.surface, borderRadius: radius.md, padding: spacing.md, gap: spacing.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  action: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: theme.border },
  primary: { backgroundColor: theme.aquaSoft, borderColor: theme.aquaSoft },
  actionText: { color: theme.primaryPressed, fontWeight: '800' },
  help: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44 },
  helpText: { color: theme.primaryPressed, textDecorationLine: 'underline' },
  pressed: { opacity: 0.72 },
}));

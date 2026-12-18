import { ChevronRight, Link2 } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { colors, createThemedStyleSheet, radius, spacing } from '@/shared/presentation/theme';

export function AssistantSettingsAction({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.icon}><Link2 size={18} color={colors.primaryPressed} /></View>
      <View style={styles.copy}>
        <Text style={styles.label}>Asistentes</Text>
        <Text style={styles.description}>Configura ChatGPT y Muse y gestiona sus permisos.</Text>
      </View>
      <ChevronRight size={18} color={colors.primaryPressed} />
    </Pressable>
  );
}

const styles = createThemedStyleSheet((theme) => ({
  row: {
    alignItems: 'center', backgroundColor: theme.aquaSoft, borderRadius: radius.md,
    flexDirection: 'row', gap: spacing.md, minHeight: 64, padding: spacing.md,
  },
  icon: {
    alignItems: 'center', backgroundColor: theme.surface, borderRadius: radius.md,
    height: 40, justifyContent: 'center', width: 40,
  },
  copy: { flex: 1, minWidth: 0 },
  label: { color: theme.text, fontSize: 14, fontWeight: '900' },
  description: { color: theme.textMuted, fontSize: 12, lineHeight: 17, marginTop: 2 },
  pressed: { opacity: 0.72 },
}));

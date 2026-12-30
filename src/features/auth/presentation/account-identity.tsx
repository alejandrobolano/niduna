import { type ReactNode, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { createThemedStyleSheet, spacing } from '@/shared/presentation/theme';

interface AccountIdentityProps {
  avatar: ReactNode;
  displayName?: string;
  email: string;
}

export function AccountIdentity({ avatar, displayName, email }: AccountIdentityProps) {
  const [visible, setVisible] = useState(false);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const timeout = setTimeout(() => setVisible(false), 5000);
    return () => clearTimeout(timeout);
  }, [visible]);

  return (
    <View style={styles.identity}>
      <View style={styles.row}>
        {avatar}
        <View style={styles.copy}>
          <Text numberOfLines={1} style={styles.name}>{displayName?.trim() || 'Mi cuenta'}</Text>
          <Pressable
            accessibilityLabel={email}
            accessibilityHint="Muestra el correo completo"
            accessibilityRole="button"
            hitSlop={{ bottom: 8, top: 4 }}
            onHoverIn={() => setHovered(true)}
            onHoverOut={() => setHovered(false)}
            onPress={() => setVisible((current) => !current)}
          >
            <Text numberOfLines={1} ellipsizeMode="tail" style={styles.email}>{email}</Text>
          </Pressable>
        </View>
      </View>
      {visible || hovered ? (
        <Text selectable accessibilityLiveRegion="polite" style={styles.notice}>{email}</Text>
      ) : null}
    </View>
  );
}

const styles = createThemedStyleSheet((colors) => ({
  identity: { gap: spacing.sm },
  row: { alignItems: 'center', flexDirection: 'row', gap: spacing.md },
  copy: { flex: 1, minWidth: 0, gap: spacing.xs },
  name: { color: colors.text, fontSize: 16, fontWeight: '800' },
  notice: { backgroundColor: colors.surfaceMuted, color: colors.text, padding: spacing.sm, borderRadius: 8, fontSize: 14 },
  email: { color: colors.textMuted, fontSize: 13, lineHeight: 20 },
}));

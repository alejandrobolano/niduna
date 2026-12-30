import type { ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { createThemedStyleSheet, spacing } from '@/shared/presentation/theme';

interface AccountIdentityProps {
  avatar: ReactNode;
  caption: string;
  displayName?: string;
  email: string;
}

export function AccountIdentity({ avatar, caption, displayName, email }: AccountIdentityProps) {
  return (
    <View style={styles.identity}>
      <View style={styles.row}>
        {avatar}
        <View style={styles.copy}>
          <Text style={styles.name}>{displayName?.trim() || 'Mi cuenta'}</Text>
          <Text style={styles.caption}>{caption}</Text>
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.emailLine}>
        <Text selectable numberOfLines={1} style={styles.email}>{email}</Text>
      </ScrollView>
    </View>
  );
}

const styles = createThemedStyleSheet((colors) => ({
  identity: { gap: spacing.sm },
  row: { alignItems: 'center', flexDirection: 'row', gap: spacing.md },
  copy: { flex: 1, minWidth: 0, gap: spacing.xs },
  name: { color: colors.text, fontSize: 16, fontWeight: '800' },
  caption: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  emailLine: { width: '100%', flexGrow: 0 },
  email: { color: colors.textMuted, fontSize: 13, lineHeight: 20 },
}));

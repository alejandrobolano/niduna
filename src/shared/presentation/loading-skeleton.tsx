import { View } from 'react-native';

import { createThemedStyleSheet, radius, spacing } from '@/shared/presentation/theme';

interface LoadingSkeletonProps {
  label: string;
  rows?: number;
  avatar?: boolean;
}

export function ListSkeleton({ label, rows = 3, avatar = true }: LoadingSkeletonProps) {
  return (
    <View accessible accessibilityLabel={label} accessibilityRole="progressbar"
      accessibilityState={{ busy: true }} style={styles.list}>
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={styles.row}>
          {avatar ? <View style={styles.avatar} /> : null}
          <View style={styles.copy}>
            <View style={styles.title} />
            <View style={styles.detail} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function ScreenSkeleton({ label, avatar, rows }: LoadingSkeletonProps) {
  return (
    <View style={styles.screen}>
      <View style={styles.card}>
        <ListSkeleton label={label} rows={1} avatar={avatar} />
      </View>
      <View style={styles.card} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
        <ListSkeleton label={label} rows={rows} />
      </View>
    </View>
  );
}

const styles = createThemedStyleSheet((colors) => ({
  screen: { alignSelf: 'center', width: '100%', maxWidth: 952, padding: spacing.lg, gap: spacing.lg },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg },
  list: { gap: spacing.md },
  row: { alignItems: 'center', flexDirection: 'row', gap: spacing.md, minHeight: 56 },
  avatar: { backgroundColor: colors.surfaceMuted, width: 44, height: 44, borderRadius: radius.pill },
  copy: { flex: 1, gap: spacing.sm },
  title: { backgroundColor: colors.border, height: 14, width: '45%', borderRadius: radius.pill },
  detail: { backgroundColor: colors.surfaceMuted, height: 12, width: '78%', borderRadius: radius.pill },
}));

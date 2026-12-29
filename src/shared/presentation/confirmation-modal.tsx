import { X } from 'lucide-react-native';
import { type ReactNode } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, createThemedStyleSheet, radius, spacing } from '@/shared/presentation/theme';
import { useWebModalPresence } from '@/shared/presentation/use-web-modal-presence';

type ConfirmationTone = 'danger' | 'primary';

interface ConfirmationModalProps {
  accessibilityLabel?: string;
  cancelLabel?: string;
  children?: ReactNode;
  confirmLabel: string;
  description: string;
  eyebrow?: string;
  icon: ReactNode;
  isPending?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  showCancel?: boolean;
  title: string;
  tone?: ConfirmationTone;
  visible: boolean;
  webTransition?: 'update-dialog';
}

export function ConfirmationModal({
  accessibilityLabel,
  cancelLabel = 'Cancelar',
  children,
  confirmLabel,
  description,
  eyebrow = 'CONFIRMAR ACCIÓN',
  icon,
  isPending = false,
  onCancel,
  onConfirm,
  showCancel = true,
  title,
  tone = 'primary',
  visible,
  webTransition,
}: ConfirmationModalProps) {
  const { animateOnWeb, mounted } = useWebModalPresence(visible, webTransition === 'update-dialog');
  const close = () => {
    if (visible && !isPending) {
      onCancel();
    }
  };

  return (
    <Modal
      animationType={animateOnWeb ? 'none' : 'fade'}
      onRequestClose={close}
      statusBarTranslucent
      transparent
      visible={mounted}
    >
      <SafeAreaView
        nativeID={animateOnWeb ? (visible ? 'niduna-update-open' : 'niduna-update-closing') : undefined}
        style={styles.root}
      >
        <Pressable
          accessibilityLabel="Cancelar"
          accessibilityRole="button"
          disabled={isPending}
          onPress={close}
          style={styles.backdrop}
        />
        <View
          accessibilityLabel={accessibilityLabel ?? title}
          accessibilityViewIsModal
          nativeID={animateOnWeb ? 'niduna-update-dialog' : undefined}
          style={styles.card}
        >
          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            <View style={styles.heading}>
              <View
                style={[
                  styles.iconContainer,
                  tone === 'danger' ? styles.dangerIcon : styles.primaryIcon,
                ]}
              >
                {icon}
              </View>
              <Pressable
                accessibilityLabel="Cerrar confirmación"
                accessibilityRole="button"
                disabled={isPending}
                onPress={close}
                style={({ pressed }) => [
                  styles.closeButton,
                  pressed && styles.pressed,
                ]}
              >
                <X color={colors.text} size={21} />
              </Pressable>
            </View>

            <View style={styles.copy}>
              <Text
                style={[
                  styles.eyebrow,
                  tone === 'danger' ? styles.dangerEyebrow : styles.primaryEyebrow,
                ]}
              >
                {eyebrow}
              </Text>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.description}>{description}</Text>
            </View>

            {children}

            <View style={styles.actions}>
              {showCancel ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={isPending}
                  onPress={close}
                  style={({ pressed }) => [
                    styles.button,
                    styles.cancelButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.cancelText}>{cancelLabel}</Text>
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                disabled={isPending || !visible}
                onPress={onConfirm}
                style={({ pressed }) => [
                  styles.button,
                  tone === 'danger' ? styles.dangerButton : styles.primaryButton,
                  pressed && styles.pressed,
                  isPending && styles.disabled,
                ]}
              >
                {isPending ? (
                  <ActivityIndicator color={colors.onAccent} />
                ) : (
                  <Text style={styles.confirmText}>{confirmLabel}</Text>
                )}
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = createThemedStyleSheet((colors) => ({
  root: {
    alignItems: 'center',
    backgroundColor: 'rgba(24, 35, 75, 0.58)',
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  backdrop: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    elevation: 12,
    maxHeight: '100%',
    maxWidth: 460,
    shadowColor: colors.text,
    shadowOffset: { height: 12, width: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 28,
    width: '100%',
  },
  body: { padding: spacing.lg, gap: spacing.lg },
  heading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  iconContainer: {
    alignItems: 'center',
    borderRadius: radius.md,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  dangerIcon: { backgroundColor: colors.peach },
  primaryIcon: { backgroundColor: colors.aquaSoft },
  closeButton: {
    alignItems: 'center',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.pill,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  copy: { gap: spacing.sm },
  eyebrow: { fontSize: 11, fontWeight: '900', letterSpacing: 1.4 },
  dangerEyebrow: { color: colors.coralPressed },
  primaryEyebrow: { color: colors.primaryPressed },
  title: {
    color: colors.text,
    fontSize: 25,
    fontWeight: '900',
    letterSpacing: -0.4,
    lineHeight: 31,
  },
  description: { color: colors.textMuted, fontSize: 15, lineHeight: 22 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  button: {
    alignItems: 'center',
    borderRadius: radius.md,
    flexGrow: 1,
    flexBasis: 112,
    minWidth: 0,
    justifyContent: 'center',
    minHeight: 50,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  cancelButton: { backgroundColor: colors.surfaceMuted },
  dangerButton: { backgroundColor: colors.error },
  primaryButton: { backgroundColor: colors.primaryPressed },
  cancelText: { textAlign: 'center', color: colors.text, fontSize: 14, fontWeight: '900' },
  confirmText: {
    color: colors.onAccent,
    fontSize: 14,
    fontWeight: '900',
    textAlign: 'center',
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
  disabled: { opacity: 0.68 },
}));

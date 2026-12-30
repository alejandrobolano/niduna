import { useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { expenseCurrencies, type ExpenseCurrency } from '@/features/baby-expenses/domain/expense-currency';
import { useExpenseCurrencyPreference } from '@/features/baby-expenses/presentation/expense-currency-preference-provider';
import { createThemedStyleSheet, radius, spacing } from '@/shared/presentation/theme';

export function ExpenseCurrencyPreferenceControl() {
  const { fontScale } = useWindowDimensions();
  const minWidth = Math.max(44, Math.ceil(36 * fontScale));
  const { currency, isSaving, setCurrency } = useExpenseCurrencyPreference();
  const [error, setError] = useState<string>();

  async function selectCurrency(nextCurrency: ExpenseCurrency) {
    setError(undefined);
    try {
      await setCurrency(nextCurrency);
    } catch {
      setError('No pudimos guardar la moneda. Inténtalo de nuevo.');
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.copy}>
        <Text style={styles.title}>Moneda de los gastos</Text>
        <Text style={styles.description}>
          Elige cómo quieres ver los importes en este perfil. Solo cambia el código y el símbolo mostrados; no convierte las cantidades.
        </Text>
      </View>
      <ScrollView
        horizontal
        accessibilityRole="radiogroup"
        accessibilityLabel="Moneda de los gastos"
        contentContainerStyle={styles.options}
        showsHorizontalScrollIndicator={false}
      >
        {expenseCurrencies.map((code) => {
          const selected = code === currency;
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: selected, disabled: isSaving }}
              disabled={isSaving}
              key={code}
              onPress={() => void selectCurrency(code)}
              style={({ pressed }) => [
                styles.option,
                { minWidth },
                selected && styles.optionSelected,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                {code}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = createThemedStyleSheet((colors) => ({
  container: { gap: spacing.md },
  copy: { gap: spacing.xs },
  title: { color: colors.text, fontSize: 14, fontWeight: '900' },
  description: { color: colors.textMuted, fontSize: 11, lineHeight: 16 },
  error: { color: colors.error, fontSize: 11, lineHeight: 16 },
  options: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.lg,
    flexDirection: 'row',
    flexGrow: 1,
    gap: spacing.xs,
    padding: spacing.xs,
  },
  option: {
    alignItems: 'center',
    borderRadius: radius.pill,
    flex: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 2,
  },
  optionSelected: { backgroundColor: colors.aqua },
  optionText: { color: colors.textMuted, fontSize: 12, fontWeight: '800' },
  optionTextSelected: { color: colors.onAccent },
  pressed: { opacity: 0.75 },
}));

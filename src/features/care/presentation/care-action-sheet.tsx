import { Check, MoonStar, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  Text,
  View,
} from 'react-native';

import { ProfileField } from '@/features/baby-profile/presentation/profile-field';
import {
  SelectField,
  type SelectOption,
} from '@/features/baby-profile/presentation/select-field';
import {
  CareOperationError,
  type CareRepository,
} from '@/features/care/application/care-repository';
import { isSleepEndTimeAllowed } from '@/features/care/application/care-record-management';
import type { CareDraft } from '@/features/care/application/offline-care-queue';
import { getDurationMinutes } from '@/features/care/application/care-snapshot';
import {
  parseHeadCircumferenceMillimeters,
  parseLengthMillimeters,
  parseWeightGrams,
} from '@/features/care/application/measurement-input';
import type {
  BreastSide,
  DiaperCondition,
  FeedingMethod,
  MeasurementSource,
  SleepEvent,
} from '@/features/care/domain/care-event';
import {
  type CareEntryTimeSelection,
  resolveCareEntryTime,
} from '@/features/care/domain/care-entry-time';
import { formatCareDuration } from '@/features/care/domain/care-time';
import { formatFeedingVolumeInput, getFeedingVolumeInputHint, getFeedingVolumeUnitLabel, parseFeedingVolumeInput } from '@/features/care/domain/feeding-volume';
import {
  loadFeedingMethodPreference,
  saveFeedingMethodPreference,
} from '@/features/care/infrastructure/feeding-method-preference-storage';
import { CareEntryTimeField } from '@/features/care/presentation/care-entry-time-field';
import { useFeedingVolumePreference } from '@/features/care/presentation/feeding-volume-preference-provider';
import { RecentValueChips } from '@/features/care/presentation/recent-value-chips';
import { colors, createThemedStyleSheet, radius, spacing } from '@/shared/presentation/theme';
import { KeyboardAwareScrollView } from '@/shared/presentation/keyboard-aware-scroll-view';
import type { TextSuggestionRepository } from '@/features/text-suggestions/application/text-suggestion-repository';
import { AutocompleteTextField } from '@/features/text-suggestions/presentation/autocomplete-text-field';

export type CareAction =
  | 'diaper'
  | 'feeding'
  | 'measurement'
  | 'note'
  | 'sleep';

const feedingOptions = [
  { label: 'Pecho', value: 'breast' },
  { label: 'Leche extraída', value: 'expressed_milk' },
  { label: 'Fórmula', value: 'formula' },
  { label: 'Pecho + fórmula', value: 'mixed' },
] satisfies SelectOption<FeedingMethod>[];

const breastSideOptions = [
  { label: 'Izquierdo', value: 'left' },
  { label: 'Derecho', value: 'right' },
  { label: 'Ambos', value: 'both' },
] satisfies SelectOption<BreastSide>[];

const diaperOptions = [
  { label: 'Pipí', value: 'wet' },
  { label: 'Caca', value: 'dirty' },
  { label: 'Ambos', value: 'both' },
] satisfies SelectOption<DiaperCondition>[];

const measurementSourceOptions = [
  { label: 'En casa', value: 'home' },
  { label: 'Pediatría', value: 'pediatrician' },
  { label: 'Hospital', value: 'hospital' },
  { label: 'Otro', value: 'other' },
] satisfies SelectOption<MeasurementSource>[];

interface CareActionSheetProps {
  enqueueCare: (draft: CareDraft) => Promise<void>;
  connection: 'live' | 'cached';
  action?: CareAction;
  babyId: string;
  onClose: () => void;
  onSaved: () => void;
  openSleep?: SleepEvent;
  repository: CareRepository;
  suggestionRepository: TextSuggestionRepository;
}

function getOperationMessage(error: unknown): string {
  if (!(error instanceof CareOperationError)) {
    return 'No pudimos guardar el registro. Inténtalo de nuevo.';
  }

  if (error.reason === 'not_allowed') {
    return 'Tu rol familiar no permite registrar cuidados.';
  }

  if (error.reason === 'sleep_already_running') {
    return 'Ya hay un sueño en curso. Actualiza el relevo antes de continuar.';
  }

  if (error.reason === 'sleep_not_active') {
    return 'Ese sueño ya había terminado. Actualiza el relevo y vuelve a intentarlo.';
  }

  if (error.reason === 'invalid_occurrence') {
    return 'El momento elegido debe estar dentro de las últimas 2 horas.';
  }

  return 'No pudimos guardar el registro. Inténtalo de nuevo.';
}

export function CareActionSheet({
  enqueueCare,
  connection,
  action,
  babyId,
  onClose,
  onSaved,
  openSleep,
  repository,
  suggestionRepository,
}: CareActionSheetProps) {
  const { unit: feedingVolumeUnit } = useFeedingVolumePreference();
  const [feedingMethod, setFeedingMethod] =
    useState<FeedingMethod>(() => loadFeedingMethodPreference(babyId));
  const [breastSide, setBreastSide] = useState<BreastSide>();
  const [diaperCondition, setDiaperCondition] =
    useState<DiaperCondition>('wet');
  const [amount, setAmount] = useState('');
  const [recentAmounts, setRecentAmounts] = useState<number[]>([]);
  const [notes, setNotes] = useState('');
  const [weight, setWeight] = useState('');
  const [length, setLength] = useState('');
  const [headCircumference, setHeadCircumference] = useState('');
  const [measurementSource, setMeasurementSource] =
    useState<MeasurementSource>('home');
  const [finishActiveSleep, setFinishActiveSleep] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const saving = useRef(false);
  const [errorMessage, setErrorMessage] = useState<string>();
  const [timeSelection, setTimeSelection] = useState<CareEntryTimeSelection>({
    kind: 'now',
  });
  const amountMilliliters = parseFeedingVolumeInput(amount, feedingVolumeUnit);
  const amountIsInvalid = Boolean(amount.trim()) && amountMilliliters === undefined;
  const weightGrams = parseWeightGrams(weight);
  const lengthMillimeters = parseLengthMillimeters(length);
  const headCircumferenceMillimeters =
    parseHeadCircumferenceMillimeters(headCircumference);
  const weightIsInvalid = Boolean(weight.trim()) && weightGrams === undefined;
  const lengthIsInvalid = Boolean(length.trim()) && lengthMillimeters === undefined;
  const headIsInvalid =
    Boolean(headCircumference.trim()) &&
    headCircumferenceMillimeters === undefined;
  const measurementIsEmpty =
    weightGrams === undefined &&
    lengthMillimeters === undefined &&
    headCircumferenceMillimeters === undefined;
  const noteIsInvalid = action === 'note' && !notes.trim();
  const isFinishingSleep = action === 'sleep' && Boolean(openSleep);
  const canFinishSleepWithCare =
    Boolean(openSleep) && (action === 'feeding' || action === 'diaper');
  const willFinishSleepWithCare = canFinishSleepWithCare && finishActiveSleep;
  const selectedTime = resolveCareEntryTime(timeSelection);
  const sleepEndIsInvalid = Boolean(
    (isFinishingSleep || willFinishSleepWithCare) &&
      openSleep &&
      !isSleepEndTimeAllowed(openSleep.occurredAt, selectedTime.toISOString()),
  );
  const sleepDuration = isFinishingSleep && openSleep && !sleepEndIsInvalid
    ? formatCareDuration(
        getDurationMinutes(openSleep.occurredAt, selectedTime.toISOString()),
      )
    : undefined;
  const formIsInvalid =
    amountIsInvalid ||
    noteIsInvalid ||
    sleepEndIsInvalid ||
    (action === 'measurement' &&
      (measurementIsEmpty ||
        weightIsInvalid ||
        lengthIsInvalid ||
        headIsInvalid));
  const showsBreastSide =
    feedingMethod === 'breast' || feedingMethod === 'mixed';

  useEffect(() => {
    if (action !== 'feeding') {
      return;
    }

    let active = true;

    void repository
      .loadRecentFeedingAmounts(babyId)
      .then((amounts) => {
        if (active) {
          setRecentAmounts(amounts);
        }
      })
      .catch(() => {
        if (active) {
          setRecentAmounts([]);
        }
      });

    return () => {
      active = false;
    };
  }, [action, babyId, repository]);

  function resetForm() {
    setFeedingMethod(loadFeedingMethodPreference(babyId));
    setBreastSide(undefined);
    setDiaperCondition('wet');
    setAmount('');
    setNotes('');
    setWeight('');
    setLength('');
    setHeadCircumference('');
    setMeasurementSource('home');
    setFinishActiveSleep(false);
    setTimeSelection({ kind: 'now' });
    setErrorMessage(undefined);
  }

  function handleClose() {
    resetForm();
    onClose();
  }

  async function handleSave() {
    if (!action || formIsInvalid || saving.current) {
      return;
    }
    if (connection === 'cached' && (action === 'sleep' || willFinishSleepWithCare)) {
      setErrorMessage(action === 'sleep'
        ? 'Para registrar el sueño necesitas conexión.'
        : 'Puedes guardar el cuidado sin conexión si desmarcas la opción de registrar el despertar.');
      return;
    }

    saving.current = true;
    setIsSaving(true);
    setErrorMessage(undefined);

    try {
      const occurredAt = resolveCareEntryTime(timeSelection).toISOString();

      if (action === 'feeding') {
        const input = {
          amountMilliliters,
          babyId,
          breastSide: showsBreastSide ? breastSide : undefined,
          method: feedingMethod,
          notes,
          occurredAt,
          finishActiveSleep: willFinishSleepWithCare,
        };
        if (willFinishSleepWithCare) await repository.recordFeeding(input);
        else await enqueueCare({ kind: 'feeding', input });
        saveFeedingMethodPreference(babyId, feedingMethod);
      } else if (action === 'diaper') {
        const input = {
          babyId,
          condition: diaperCondition,
          notes,
          occurredAt,
          finishActiveSleep: willFinishSleepWithCare,
        };
        if (willFinishSleepWithCare) await repository.recordDiaper(input);
        else await enqueueCare({ kind: 'diaper', input });
      } else if (action === 'note') {
        await enqueueCare({ kind: 'note', input: { babyId, content: notes, occurredAt } });
      } else if (action === 'measurement') {
        await enqueueCare({ kind: 'measurement', input: {
          babyId,
          headCircumferenceMillimeters,
          lengthMillimeters,
          notes,
          occurredAt,
          source: measurementSource,
          weightGrams,
        } });
      } else if (openSleep) {
        await repository.finishSleep(openSleep.id, occurredAt);
      } else {
        await repository.startSleep({ babyId, notes, occurredAt });
      }

      if (action === 'sleep' || willFinishSleepWithCare) onSaved();
      handleClose();
    } catch (error) {
      setErrorMessage(getOperationMessage(error));
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  }

  const title =
    action === 'feeding'
      ? 'Registrar alimentación'
      : action === 'diaper'
        ? 'Registrar pañal'
        : action === 'note'
          ? 'Añadir una nota'
          : action === 'measurement'
            ? 'Registrar medidas'
        : openSleep
          ? 'Terminar sueño'
          : 'Iniciar sueño';
  const buttonLabel = openSleep && action === 'sleep' ? 'Se despertó' : 'Guardar registro';

  return (
    <Modal
      animationType="slide"
      onRequestClose={handleClose}
      transparent
      visible={Boolean(action)}
    >
      <KeyboardAvoidingView
        behavior={
          Platform.OS === 'ios'
            ? 'padding'
            : Platform.OS === 'android'
              ? 'height'
              : undefined
        }
        style={styles.backdrop}
      >
        <Pressable
          accessibilityLabel="Cerrar"
          disabled={isSaving}
          onPress={handleClose}
          style={styles.dismissArea}
        />
        <View accessibilityViewIsModal style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.heading}>
            <View>
              <Text style={styles.eyebrow}>
                Registra el momento real
              </Text>
              <Text style={styles.title}>{title}</Text>
            </View>
            <Pressable
              accessibilityLabel="Cerrar"
              disabled={isSaving}
              onPress={handleClose}
              style={styles.closeButton}
            >
              <X color={colors.text} size={20} />
            </Pressable>
          </View>

          <KeyboardAwareScrollView
            contentContainerStyle={styles.form}
            keyboardShouldPersistTaps="handled"
          >
            <CareEntryTimeField
              label={isFinishingSleep ? 'Hora en que se despertó' : undefined}
              onChange={setTimeSelection}
              selection={timeSelection}
            />

            {canFinishSleepWithCare ? (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: finishActiveSleep }}
                onPress={() => setFinishActiveSleep((current) => !current)}
                style={({ pressed }) => [
                  styles.sleepCompletionOption,
                  finishActiveSleep && styles.sleepCompletionOptionSelected,
                  pressed && styles.sleepCompletionOptionPressed,
                ]}
              >
                <View
                  style={[
                    styles.checkbox,
                    finishActiveSleep && styles.checkboxSelected,
                  ]}
                >
                  {finishActiveSleep ? (
                    <Check color={colors.onAccent} size={17} strokeWidth={3} />
                  ) : null}
                </View>
                <View style={styles.sleepCompletionCopy}>
                  <Text style={styles.sleepCompletionTitle}>
                    El bebé se despertó con este cuidado
                  </Text>
                  <Text style={styles.sleepCompletionText}>
                    Opcional. También terminaremos el sueño a la hora elegida.
                  </Text>
                </View>
              </Pressable>
            ) : null}

            {action === 'feeding' ? (
              <>
                <SelectField
                  label="Tipo de alimentación"
                  onChange={setFeedingMethod}
                  options={feedingOptions}
                  placeholder="Selecciona el tipo"
                  title="¿Cómo fue la alimentación?"
                  value={feedingMethod}
                />
                {showsBreastSide ? (
                  <SelectField
                    label="Lado, si quieres anotarlo"
                    onChange={setBreastSide}
                    options={breastSideOptions}
                    placeholder="Sin indicar"
                    title="¿Qué lado utilizó?"
                    value={breastSide}
                  />
                ) : null}
                {feedingMethod !== 'breast' ? (
                  <>
                    <RecentValueChips
                      formatValue={(value) => formatFeedingVolumeInput(value, feedingVolumeUnit)}
                      onSelect={(value) => setAmount(formatFeedingVolumeInput(value, feedingVolumeUnit))}
                      selectedValue={amountMilliliters}
                      unit={getFeedingVolumeUnitLabel(feedingVolumeUnit)}
                      values={recentAmounts}
                    />
                    <ProfileField
                      error={
                        amountIsInvalid
                          ? getFeedingVolumeInputHint(feedingVolumeUnit)
                          : undefined
                      }
                      keyboardType="decimal-pad"
                      label={`Cantidad en ${getFeedingVolumeUnitLabel(feedingVolumeUnit)}, opcional`}
                      onChangeText={setAmount}
                      placeholder={feedingVolumeUnit === 'ml' ? 'Ej. 90' : 'Ej. 3'}
                      value={amount}
                    />
                  </>
                ) : null}
              </>
            ) : null}

            {action === 'diaper' ? (
              <SelectField
                label="¿Qué había?"
                onChange={setDiaperCondition}
                options={diaperOptions}
                placeholder="Selecciona una opción"
                title="¿Qué había en el pañal?"
                value={diaperCondition}
              />
            ) : null}

            {action === 'measurement' ? (
              <>
                <SelectField
                  label="Dónde se tomaron"
                  onChange={setMeasurementSource}
                  options={measurementSourceOptions}
                  placeholder="Selecciona el origen"
                  title="Origen de las medidas"
                  value={measurementSource}
                />
                <ProfileField
                  error={
                    weightIsInvalid
                      ? 'Introduce un peso entre 0,3 y 50 kg.'
                      : undefined
                  }
                  keyboardType="decimal-pad"
                  label="Peso en kg"
                  onChangeText={setWeight}
                  placeholder="Ej. 4,850"
                  value={weight}
                />
                <ProfileField
                  error={
                    lengthIsInvalid
                      ? 'Introduce una longitud entre 20 y 150 cm.'
                      : undefined
                  }
                  keyboardType="decimal-pad"
                  label="Longitud o altura en cm"
                  onChangeText={setLength}
                  placeholder="Ej. 54,2"
                  value={length}
                />
                <ProfileField
                  error={
                    headIsInvalid
                      ? 'Introduce un perímetro entre 15 y 80 cm.'
                      : undefined
                  }
                  keyboardType="decimal-pad"
                  label="Perímetro cefálico en cm"
                  onChangeText={setHeadCircumference}
                  placeholder="Ej. 37,5"
                  value={headCircumference}
                />
                {measurementIsEmpty ? (
                  <Text style={styles.fieldHint}>
                    Introduce al menos una medida.
                  </Text>
                ) : null}
              </>
            ) : null}

            {action === 'sleep' && openSleep ? (
              <View style={styles.sleepNotice}>
                <MoonStar color={colors.lavender} size={24} />
                <View style={styles.sleepNoticeCopy}>
                  <Text style={styles.sleepNoticeTitle}>Sueño en curso</Text>
                  <Text style={styles.sleepNoticeText}>
                    {sleepDuration
                      ? `Al confirmar, este sueño tendrá una duración de ${sleepDuration}.`
                      : 'La hora de despertar debe ser posterior al inicio del sueño.'}
                  </Text>
                </View>
              </View>
            ) : action === 'note' ? (
              <AutocompleteTextField
                babyId={babyId}
                error={noteIsInvalid ? 'Escribe la nota antes de guardar.' : undefined}
                kind="care_note"
                label="Nota para la familia"
                maxLength={1000}
                multiline
                onChangeText={setNotes}
                placeholder="Algo importante para el siguiente relevo"
                repository={suggestionRepository}
                value={notes}
              />
            ) : (
              <ProfileField
                label="Nota, opcional"
                maxLength={1000}
                multiline
                onChangeText={setNotes}
                placeholder="Algo que la siguiente persona deba saber"
                value={notes}
              />
            )}

            {errorMessage ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {errorMessage}
              </Text>
            ) : null}

            {sleepEndIsInvalid ? (
              <Text accessibilityRole="alert" style={styles.error}>
                La hora de despertar debe ser posterior al inicio y estar dentro de las últimas 2 horas.
              </Text>
            ) : null}

            <Pressable
              disabled={isSaving || formIsInvalid}
              onPress={() => void handleSave()}
              style={({ pressed }) => [
                styles.saveButton,
                pressed && styles.saveButtonPressed,
                (isSaving || formIsInvalid) && styles.saveButtonDisabled,
              ]}
            >
              <Text style={styles.saveButtonText}>
                {isSaving ? 'Guardando…' : buttonLabel}
              </Text>
            </Pressable>
          </KeyboardAwareScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = createThemedStyleSheet((colors) => ({
  backdrop: {
    backgroundColor: 'rgba(24, 35, 75, 0.35)',
    flex: 1,
    justifyContent: 'flex-end',
  },
  dismissArea: { flex: 1 },
  sheet: {
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    maxHeight: '88%',
    maxWidth: 680,
    paddingBottom: spacing.xl,
    width: '100%',
  },
  handle: {
    alignSelf: 'center',
    backgroundColor: colors.border,
    borderRadius: radius.pill,
    height: 5,
    marginTop: spacing.sm,
    width: 44,
  },
  heading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
  },
  eyebrow: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  title: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '900',
    marginTop: spacing.xs,
  },
  closeButton: {
    alignItems: 'center',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.pill,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  form: {
    gap: spacing.lg,
    padding: spacing.xl,
  },
  sleepCompletionOption: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 64,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  sleepCompletionOptionPressed: { opacity: 0.78 },
  sleepCompletionOptionSelected: {
    backgroundColor: colors.lavenderSoft,
    borderColor: colors.lavender,
  },
  checkbox: {
    alignItems: 'center',
    borderColor: colors.textMuted,
    borderRadius: 6,
    borderWidth: 2,
    height: 24,
    justifyContent: 'center',
    width: 24,
  },
  checkboxSelected: {
    backgroundColor: colors.primaryPressed,
    borderColor: colors.primaryPressed,
  },
  sleepCompletionCopy: { flex: 1, gap: 3, minWidth: 0 },
  sleepCompletionTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    lineHeight: 20,
  },
  sleepCompletionText: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  sleepNotice: {
    alignItems: 'center',
    backgroundColor: colors.lavenderSoft,
    borderRadius: radius.md,
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
  },
  sleepNoticeCopy: { flex: 1, gap: spacing.xs },
  sleepNoticeTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '900',
  },
  sleepNoticeText: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  error: {
    color: colors.error,
    fontSize: 14,
    fontWeight: '700',
  },
  fieldHint: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  saveButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    minHeight: 54,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  saveButtonDisabled: { opacity: 0.48 },
  saveButtonPressed: { backgroundColor: colors.primaryPressed },
  saveButtonText: {
    color: colors.onAccent,
    fontSize: 16,
    fontWeight: '900',
  },
}));

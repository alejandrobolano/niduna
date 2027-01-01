import {
  BabyIcon,
  FileDown,
  GitCompareArrows,
  Milk,
  Moon,
  NotebookPen,
  RefreshCw,
  Scale,
  Star,
  TrendingUp,
} from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DatePickerField } from '@/shared/presentation/date-picker-field';
import { dateToIso } from '@/shared/presentation/date';

import type { CareSummaryRepository } from '@/features/care-summary/application/care-summary-repository';
import { createCareSummaryObservations } from '@/features/care-summary/application/care-summary-observations';
import type { CareSummaryPdfReportInput } from '@/features/care-summary/application/care-summary-report';
import { formatFeedingVolume } from '@/features/care/domain/feeding-volume';
import { useFeedingVolumePreference } from '@/features/care/presentation/feeding-volume-preference-provider';
import {
  compareCareSummaries,
  createCareSummaryRange,
  createCustomSummaryRange,
  createPreviousCareSummaryRange,
  formatWeightGrams,
  formatSummaryDuration,
  getCareSummaryPeriodLabel,
  type CareSummaryPeriod,
  type CareSummaryComparison,
  type CareSummaryReport,
  type DailyCareSummaryRange,
  type DailyCareSummary,
} from '@/features/care-summary/domain/daily-care-summary';
import { CareTrendChart } from '@/features/care-summary/presentation/care-trend-chart';
import { CareRecordViewTabs } from '@/features/care-summary/presentation/care-record-view-tabs';
import { MeasurementEvolutionChart } from '@/features/care-summary/presentation/measurement-evolution-chart';
import {
  appScreenContentBottomPadding,
  appScreenSafeAreaEdges,
} from '@/shared/presentation/app-screen-layout';
import { ScreenHero } from '@/shared/presentation/screen-hero';
import { colors, createThemedStyleSheet, radius, spacing } from '@/shared/presentation/theme';

interface DailyCareSummaryScreenProps {
  babyId?: string;
  babyName?: string;
  exportReport: (input: CareSummaryPdfReportInput) => Promise<void>;
  familyName: string;
  onOpenHistory: () => void;
  repository: CareSummaryRepository;
  topContent?: ReactNode;
}

interface SummaryCardProps {
  accent: 'aqua' | 'butter' | 'coral' | 'lavender';
  detail: string;
  icon: typeof Milk;
  label: string;
  value: string;
}

function SummaryCard({ accent, detail, icon: Icon, label, value }: SummaryCardProps) {
  const accentColor = colors[accent];

  return (
    <View style={[styles.card, { borderTopColor: accentColor }]}>
      <View style={styles.cardHeading}>
        <View
          style={[styles.cardIcon, { backgroundColor: `${accentColor}22` }]}
        >
          <Icon color={accentColor} size={16} />
        </View>
        <Text style={styles.cardLabel}>{label}</Text>
      </View>
      <Text style={styles.cardValue}>{value}</Text>
      <Text style={styles.cardDetail}>{detail}</Text>
    </View>
  );
}

function formatLength(millimeters: number): string {
  return `${new Intl.NumberFormat('es-ES', {
    maximumFractionDigits: 1,
  }).format(millimeters / 10)} cm`;
}

function getMeasurementValue(summary: DailyCareSummary): string {
  const measurement = summary.latestMeasurement;

  if (!measurement) return 'Sin medidas';
  if (measurement.weightGrams !== undefined) return formatWeightGrams(measurement.weightGrams);
  if (measurement.lengthMillimeters !== undefined) return formatLength(measurement.lengthMillimeters);
  if (measurement.headCircumferenceMillimeters !== undefined) {
    return `PC ${formatLength(measurement.headCircumferenceMillimeters)}`;
  }

  return 'Medida registrada';
}

function getMeasurementDetail(summary: DailyCareSummary): string {
  if (!summary.latestMeasurement) return 'Añádela desde Relevo cuando corresponda.';

  return `Última actualización: ${new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'medium',
  }).format(new Date(summary.latestMeasurement.measuredAt))}`;
}

export function DailyCareSummaryScreen({
  babyId,
  babyName,
  exportReport,
  familyName,
  onOpenHistory,
  repository,
  topContent,
}: DailyCareSummaryScreenProps) {
  const { unit: feedingVolumeUnit } = useFeedingVolumePreference();
  const { width, fontScale } = useWindowDimensions();
  const wrapPeriods = width < 400 * Math.max(1, fontScale);
  const dateFieldLayout = { flexGrow: 1, flexShrink: 1, flexBasis: 288 * Math.max(1, fontScale) };
  const [period, setPeriod] = useState<CareSummaryPeriod>('24h');
  const [from, setFrom] = useState(() => dateToIso(new Date(createCareSummaryRange('7d').startAt)));
  const [to, setTo] = useState(() => dateToIso(new Date()));
  const [report, setReport] = useState<CareSummaryReport>();
  const [reportRange, setReportRange] = useState<DailyCareSummaryRange>();
  const [comparison, setComparison] = useState<CareSummaryComparison>();
  const [isReportGenerating, setIsReportGenerating] = useState(false);
  const [isLoading, setIsLoading] = useState(Boolean(babyId));
  const [error, setError] = useState<string>();
  const [loadVersion, setLoadVersion] = useState(0);

  useEffect(() => {
    let active = true;

    if (!babyId) return () => { active = false; };

    const currentRange = period === 'custom' ? createCustomSummaryRange(from, to) : createCareSummaryRange(period);
    if (!currentRange) return;
    const previousRange = createPreviousCareSummaryRange(currentRange);

    void Promise.all([
      repository.loadReport({ babyId, ...currentRange }),
      repository.loadSummary({ babyId, ...previousRange }),
    ])
      .then(([result, previousSummary]) => {
        if (!active) return;
        setReport(result);
        setReportRange(currentRange);
        setComparison(compareCareSummaries(result.summary, previousSummary));
        setError(undefined);
      })
      .catch(() => {
        if (active) setError('No pudimos preparar el resumen y sus tendencias.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => { active = false; };
  }, [babyId, from, loadVersion, period, repository, to]);

  function changePeriod(next: CareSummaryPeriod, start = from, end = to) {
    if (period === next && start === from && end === to) return;
    const valid = next !== 'custom' || Boolean(createCustomSummaryRange(start, end));
    setError(valid ? undefined : 'Elige un intervalo de hasta un año, con la fecha inicial antes o igual a la final.');
    setIsLoading(valid);
    setReport(undefined);
    setReportRange(undefined);
    setComparison(undefined);
    setFrom(start);
    setTo(end);
    setPeriod(next);
  }

  useEffect(() => {
    if (!babyId) return;
    return repository.subscribe(babyId, () => setLoadVersion((value) => value + 1));
  }, [babyId, repository]);

  const summary = report?.summary;
  const observations = comparison
    ? createCareSummaryObservations(comparison, feedingVolumeUnit)
    : [];
  const periodLabel = getCareSummaryPeriodLabel(period);
  const feedingDetail = summary?.feeding.count
    ? summary.feeding.knownAmountCount > 0
      ? `${formatFeedingVolume(summary.feeding.totalAmountMilliliters, feedingVolumeUnit)} registrados en ${summary.feeding.knownAmountCount} tomas.`
      : 'Las tomas no incluyen una cantidad.'
    : `Todavía no hay tomas registradas en ${periodLabel}.`;
  const feedingInterval = summary?.feeding.averageIntervalMinutes
    ? ` Intervalo medio: ${formatSummaryDuration(summary.feeding.averageIntervalMinutes)}.`
    : '';
  const diaperDetail = summary?.diaper.total
    ? `${summary.diaper.wet} pipí · ${summary.diaper.dirty} caca · ${summary.diaper.both} mixtos.`
    : `Todavía no hay cambios registrados en ${periodLabel}.`;

  async function handleExportReport() {
    if (!babyName || !report || !reportRange || !comparison) return;
    setIsReportGenerating(true);
    setError(undefined);

    try {
      await exportReport({
        babyName,
        comparison,
        familyName,
        period,
        range: reportRange,
        report,
        volumeUnit: feedingVolumeUnit,
      });
    } catch {
      setError('No pudimos generar el informe PDF del resumen.');
    } finally {
      setIsReportGenerating(false);
    }
  }

  return (
    <SafeAreaView edges={appScreenSafeAreaEdges} style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.content}>
          {topContent}
          <CareRecordViewTabs
            onChange={(view) => {
              if (view === 'history') onOpenHistory();
            }}
            value="summary"
          />
          <ScreenHero
            eyebrow="Resumen y tendencias"
            subtitle="Consulta las últimas 24 horas, los últimos días y el crecimiento desde el nacimiento."
            title={`Así va el día de ${babyName ?? 'tu bebé'}`}
          />

          {!babyId ? (
            <View style={styles.empty}>
              <Star color={colors.butter} size={34} />
              <Text style={styles.emptyTitle}>Selecciona un bebé</Text>
              <Text style={styles.emptyText}>El resumen pertenece al bebé activo.</Text>
            </View>
          ) : (
            <View style={styles.summarySection}>
              <View accessibilityRole="tablist" style={styles.periodSelector}>
                {([
                  { label: '24 h', value: '24h' },
                  { label: '7 días', value: '7d' },
                  { label: '30 días', value: '30d' },
                  { label: 'Personalizado', value: 'custom' },
                ] satisfies { label: string; value: CareSummaryPeriod }[]).map((option) => {
                  const selected = option.value === period;
                  return (
                    <Pressable
                      accessibilityRole="tab"
                      accessibilityState={{ selected }}
                      key={option.value}
                      onPress={() => changePeriod(option.value)}
                      style={({ pressed }) => [
                        styles.periodButton,
                        wrapPeriods && styles.periodButtonWrapped,
                        selected && styles.periodButtonSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={[styles.periodLabel, selected && styles.periodLabelSelected]}>
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {period === 'custom' ? (
                <View style={styles.dates}>
                  <View style={dateFieldLayout}>
                    <DatePickerField label="Desde" maximumDate={dateToIso(new Date())}
                      value={from} onChange={(value) => changePeriod('custom', value, to)} />
                  </View>
                  <View style={dateFieldLayout}>
                    <DatePickerField label="Hasta" maximumDate={dateToIso(new Date())}
                      value={to} onChange={(value) => changePeriod('custom', from, value)} />
                  </View>
                </View>
              ) : null}
              <View style={styles.sectionHeading}>
                <View style={styles.sectionCopy}>
                  <Text style={styles.sectionTitle}>Cuidados registrados</Text>
                  <Text style={styles.sectionSubtitle}>
                    {period === 'custom' ? 'Hasta un año, ambas fechas incluidas.' : `Datos de ${periodLabel}`}
                  </Text>
                </View>
                <View style={styles.sectionActions}>
                  <Pressable
                    accessibilityLabel={`Guardar informe PDF de ${periodLabel}`}
                    accessibilityRole="button"
                    disabled={!report || !comparison || !reportRange || isLoading || isReportGenerating}
                    onPress={() => void handleExportReport()}
                    style={({ pressed }) => [
                      styles.reportButton,
                      (!report || !comparison || !reportRange || isLoading || isReportGenerating) && styles.disabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    <FileDown color={colors.primaryPressed} size={17} />
                    <Text style={styles.reportButtonText}>
                      {isReportGenerating ? 'Preparando…' : 'Informe PDF'}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityLabel="Actualizar resumen"
                    accessibilityRole="button"
                    disabled={isLoading || (period === 'custom' && !createCustomSummaryRange(from, to))}
                    onPress={() => {
                      setIsLoading(true);
                      setLoadVersion((value) => value + 1);
                    }}
                    style={({ pressed }) => [styles.refresh, pressed && styles.pressed]}
                  >
                    <RefreshCw color={colors.primaryPressed} size={19} />
                  </Pressable>
                </View>
              </View>

              {error ? <Text style={styles.error}>{error}</Text> : null}
              {isLoading && !report ? (
                <View accessible accessibilityLabel="Preparando el resumen" accessibilityRole="progressbar"
                  accessibilityState={{ busy: true }} style={styles.cards}>
                  {[0, 1, 2, 3].map((index) => (
                    <View key={index} style={[styles.card, styles.loadingCard]}>
                      <View style={styles.loadingTitle} />
                      <View style={styles.loadingDetail} />
                    </View>
                  ))}
                </View>
              ) : report && summary ? (
                <>
                  <View style={styles.cards}>
                    <SummaryCard
                      accent="coral"
                      detail={`${feedingDetail}${feedingInterval}`}
                      icon={Milk}
                      label="Alimentación"
                      value={`${summary.feeding.count} ${summary.feeding.count === 1 ? 'toma' : 'tomas'}`}
                    />
                    <SummaryCard
                      accent="butter"
                      detail={diaperDetail}
                      icon={BabyIcon}
                      label="Pañales"
                      value={`${summary.diaper.total} ${summary.diaper.total === 1 ? 'cambio' : 'cambios'}`}
                    />
                    <SummaryCard
                      accent="lavender"
                      detail={summary.sleepMinutes ? 'Tiempo acumulado en los periodos registrados.' : `Todavía no hay sueño registrado en ${periodLabel}.`}
                      icon={Moon}
                      label="Sueño"
                      value={formatSummaryDuration(summary.sleepMinutes)}
                    />
                    <SummaryCard
                      accent="aqua"
                      detail={summary.noteCount ? `Notas compartidas por la familia en ${periodLabel}.` : `Todavía no hay notas registradas en ${periodLabel}.`}
                      icon={NotebookPen}
                      label="Notas"
                      value={`${summary.noteCount} ${summary.noteCount === 1 ? 'nota' : 'notas'}`}
                    />
                  </View>

                  {comparison ? (
                    <View
                      accessibilityLabel={`Qué ha cambiado. ${observations.join(' ')}`}
                      accessible
                      style={styles.comparisonCard}
                    >
                      <View style={styles.comparisonHeading}>
                        <View style={styles.comparisonIcon}>
                          <GitCompareArrows color={colors.primaryPressed} size={21} />
                        </View>
                        <View style={styles.comparisonCopy}>
                          <Text style={styles.comparisonTitle}>¿Qué ha cambiado?</Text>
                          <Text style={styles.comparisonSubtitle}>
                            Frente al periodo inmediatamente anterior de la misma duración.
                          </Text>
                        </View>
                      </View>
                      <View style={styles.observations}>
                        {observations.map((observation) => (
                          <View key={observation} style={styles.observationRow}>
                            <View style={styles.observationDot} />
                            <Text style={styles.observationText}>{observation}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : null}

                  {isLoading ? (
                    <Text accessibilityLiveRegion="polite" style={styles.loadingInline}>
                      Actualizando el periodo…
                    </Text>
                  ) : null}

                  <View style={styles.chartCard}>
                    <View style={styles.chartHeading}>
                      <View style={styles.trendIcon}>
                        <TrendingUp color={colors.primaryPressed} size={22} />
                      </View>
                      <View style={styles.chartCopy}>
                        <Text style={styles.chartTitle}>Ritmo de cuidados</Text>
                        <Text style={styles.chartSubtitle}>Compara los registros dentro del periodo seleccionado.</Text>
                      </View>
                    </View>
                    <CareTrendChart
                      range={reportRange}
                      period={period}
                      points={report.trend}
                      summary={summary}
                    />
                  </View>

                  <View style={styles.chartCard}>
                    <View style={styles.chartHeading}>
                      <View style={styles.measurementIcon}>
                        <Scale color={colors.primaryPressed} size={22} />
                      </View>
                      <View style={styles.chartCopy}>
                        <Text style={styles.chartTitle}>Evolución desde el nacimiento</Text>
                        <Text style={styles.chartSubtitle}>Peso, longitud y perímetro según las medidas registradas.</Text>
                      </View>
                    </View>
                    <MeasurementEvolutionChart points={report.measurements} />
                  </View>

                  <View style={styles.measurementCard}>
                    <View style={styles.measurementIcon}>
                      <Scale color={colors.primaryPressed} size={23} />
                    </View>
                    <View style={styles.measurementCopy}>
                      <Text style={styles.cardLabel}>Última medida</Text>
                      <Text style={styles.measurementValue}>{getMeasurementValue(summary)}</Text>
                      <Text style={styles.cardDetail}>{getMeasurementDetail(summary)}</Text>
                    </View>
                  </View>

                  <Text style={styles.disclaimer}>
                    Este resumen refleja únicamente los registros introducidos en Niduna; no evalúa la salud del bebé.
                  </Text>
                </>
              ) : null}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = createThemedStyleSheet((colors) => ({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderTopWidth: 5,
    flex: 1,
    gap: spacing.sm,
    minWidth: 220,
    padding: spacing.lg,
  },
  cardDetail: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  cardHeading: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  cardIcon: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  cardLabel: { color: colors.textMuted, fontSize: 13, fontWeight: '800' },
  cardValue: { color: colors.text, fontSize: 20, fontWeight: '900' },
  cards: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  chartCard: { backgroundColor: colors.surface, borderRadius: radius.lg, gap: spacing.lg, padding: spacing.lg },
  chartCopy: { flex: 1, gap: spacing.xs },
  chartHeading: { alignItems: 'center', flexDirection: 'row', gap: spacing.md },
  chartSubtitle: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  chartTitle: { color: colors.text, fontSize: 18, fontWeight: '900' },
  comparisonCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.lg,
  },
  comparisonCopy: { flex: 1, gap: 2 },
  comparisonHeading: { alignItems: 'center', flexDirection: 'row', gap: spacing.md },
  comparisonIcon: {
    alignItems: 'center',
    backgroundColor: colors.aquaSoft,
    borderRadius: radius.md,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  comparisonSubtitle: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  comparisonTitle: { color: colors.text, fontSize: 17, fontWeight: '900' },
  content: { gap: spacing.xl, maxWidth: 920, width: '100%' },
  disclaimer: { color: colors.textMuted, fontSize: 11, lineHeight: 17 },
  disabled: { opacity: 0.45 },
  empty: { alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.lg, gap: spacing.sm, padding: spacing.xxl },
  emptyText: { color: colors.textMuted, fontSize: 13 },
  emptyTitle: { color: colors.text, fontSize: 20, fontWeight: '900' },
  error: { color: colors.error, fontSize: 12 },
  loadingCard: { borderTopColor: colors.surfaceMuted, minHeight: 134, justifyContent: 'center' },
  loadingTitle: { backgroundColor: colors.border, borderRadius: radius.pill, width: '45%', height: 16 },
  loadingDetail: { backgroundColor: colors.surfaceMuted, borderRadius: radius.pill, width: '80%', height: 14 },
  loadingInline: { color: colors.textMuted, fontSize: 12, textAlign: 'center' },
  measurementCard: { alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.lg, flexDirection: 'row', gap: spacing.lg, padding: spacing.lg },
  measurementCopy: { flex: 1, gap: spacing.xs },
  measurementIcon: { alignItems: 'center', backgroundColor: colors.aquaSoft, borderRadius: radius.md, height: 52, justifyContent: 'center', width: 52 },
  measurementValue: { color: colors.text, fontSize: 21, fontWeight: '900' },
  observationDot: {
    backgroundColor: colors.aqua,
    borderRadius: radius.pill,
    height: 7,
    marginTop: 6,
    width: 7,
  },
  observationRow: { alignItems: 'flex-start', flexDirection: 'row', gap: spacing.sm },
  observationText: { color: colors.text, flex: 1, fontSize: 13, lineHeight: 19 },
  observations: { gap: spacing.sm },
  page: {
    alignItems: 'center',
    padding: spacing.lg,
    paddingBottom: appScreenContentBottomPadding,
  },
  dates: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  periodButton: { alignItems: 'center', borderRadius: radius.pill, flexGrow: 1, justifyContent: 'center', minHeight: 44, paddingHorizontal: spacing.xs },
  periodButtonWrapped: { flexBasis: '50%' },
  periodButtonSelected: { backgroundColor: colors.primary },
  periodLabel: { color: colors.textMuted, fontSize: 13, fontWeight: '900' },
  periodLabelSelected: { color: colors.onAccent },
  periodSelector: { backgroundColor: colors.surfaceMuted, borderRadius: radius.lg, flexDirection: 'row', flexWrap: 'wrap', padding: spacing.xs },
  pressed: { opacity: 0.72, transform: [{ scale: 0.97 }] },
  refresh: { alignItems: 'center', backgroundColor: colors.aquaSoft, borderRadius: radius.pill, height: 48, justifyContent: 'center', width: 48 },
  reportButton: {
    alignItems: 'center',
    backgroundColor: colors.aquaSoft,
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: spacing.xs,
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  reportButtonText: { color: colors.primaryPressed, fontSize: 12, fontWeight: '900' },
  safeArea: { backgroundColor: colors.background, flex: 1 },
  sectionActions: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'flex-end' },
  sectionCopy: { flex: 1, gap: 2 },
  sectionHeading: { alignItems: 'center', flexDirection: 'row', gap: spacing.md, justifyContent: 'space-between' },
  sectionSubtitle: { color: colors.textMuted, fontSize: 12 },
  sectionTitle: { color: colors.text, fontSize: 20, fontWeight: '900' },
  summarySection: { gap: spacing.lg },
  trendIcon: { alignItems: 'center', backgroundColor: colors.aquaSoft, borderRadius: radius.md, height: 46, justifyContent: 'center', width: 46 },
}));

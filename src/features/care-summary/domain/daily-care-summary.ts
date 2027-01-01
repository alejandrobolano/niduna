export interface DailyCareSummary {
  diaper: {
    both: number;
    dirty: number;
    total: number;
    wet: number;
  };
  feeding: {
    averageIntervalMinutes?: number;
    breast: number;
    count: number;
    expressedMilk: number;
    formula: number;
    knownAmountCount: number;
    mixed: number;
    totalAmountMilliliters: number;
  };
  latestMeasurement?: {
    headCircumferenceMillimeters?: number;
    lengthMillimeters?: number;
    measuredAt: string;
    source?: string;
    weightGrams?: number;
  };
  noteCount: number;
  sleepMinutes: number;
}

export interface DailyCareSummaryRange {
  bucketMinutes: 240 | 1440 | 10080 | 40320;
  endAt: string;
  startAt: string;
}

export type CareSummaryPeriod = '24h' | '7d' | '30d' | 'custom';

export function createCustomSummaryRange(from: string, to: string, now = new Date()): DailyCareSummaryRange | undefined {
  const start = new Date(from + 'T00:00:00');
  const end = new Date(to + 'T00:00:00');
  if (!(start <= end && end <= now)) return undefined;
  end.setDate(end.getDate() + 1);
  const endTime = Math.min(end.getTime(), now.getTime());
  const duration = endTime - start.getTime();
  const anniversary = new Date(start);
  anniversary.setFullYear(start.getFullYear() + 1);
  if (duration <= 0 || end > anniversary) return undefined;
  const days = duration / 86400000;
  const bucketMinutes = days <= 31 ? 1440 : days <= 140 ? 10080 : 40320;
  return { startAt: start.toISOString(), endAt: new Date(endTime).toISOString(), bucketMinutes };
}

export interface CareTrendPoint {
  diaperCount: number;
  feedingAmountMilliliters: number;
  feedingCount: number;
  noteCount: number;
  sleepMinutes: number;
  startedAt: string;
}

export interface MeasurementTrendPoint {
  headCircumferenceMillimeters?: number;
  lengthMillimeters?: number;
  measuredAt: string;
  source?: string;
  weightGrams?: number;
}

export interface CareSummaryReport {
  measurements: MeasurementTrendPoint[];
  summary: DailyCareSummary;
  trend: CareTrendPoint[];
}

export interface CareSummaryMetricComparison {
  current: number;
  delta: number;
  previous: number;
}

export interface CareSummaryComparison {
  diaper: {
    both: CareSummaryMetricComparison;
    dirty: CareSummaryMetricComparison;
    total: CareSummaryMetricComparison;
    wet: CareSummaryMetricComparison;
  };
  feeding: {
    breast: CareSummaryMetricComparison;
    expressedMilk: CareSummaryMetricComparison;
    formula: CareSummaryMetricComparison;
    mixed: CareSummaryMetricComparison;
    total: CareSummaryMetricComparison;
  };
  feedingAmountMilliliters: CareSummaryMetricComparison & {
    currentKnownCount: number;
    previousKnownCount: number;
  };
  feedingIntervalMinutes?: CareSummaryMetricComparison;
  noteCount: CareSummaryMetricComparison;
  sleepMinutes: CareSummaryMetricComparison;
}

export function createCareSummaryRange(
  period: Exclude<CareSummaryPeriod, 'custom'>,
  now = new Date(),
): DailyCareSummaryRange {
  const end = new Date(now);

  if (period === '24h') {
    return {
      bucketMinutes: 240,
      endAt: end.toISOString(),
      startAt: new Date(end.getTime() - 24 * 60 * 60 * 1000).toISOString(),
    };
  }

  const days = period === '7d' ? 7 : 30;
  const start = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - days + 1,
  );

  return {
    bucketMinutes: 1440,
    endAt: end.toISOString(),
    startAt: start.toISOString(),
  };
}

export function createPreviousCareSummaryRange(
  range: DailyCareSummaryRange,
): DailyCareSummaryRange {
  const start = Date.parse(range.startAt);
  const end = Date.parse(range.endAt);

  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    throw new Error('invalid_care_summary_range');
  }

  return {
    bucketMinutes: range.bucketMinutes,
    endAt: new Date(start).toISOString(),
    startAt: new Date(start - (end - start)).toISOString(),
  };
}

function compareMetric(current: number, previous: number): CareSummaryMetricComparison {
  return {
    current,
    delta: current - previous,
    previous,
  };
}

export function compareCareSummaries(
  current: DailyCareSummary,
  previous: DailyCareSummary,
): CareSummaryComparison {
  const currentInterval = current.feeding.averageIntervalMinutes;
  const previousInterval = previous.feeding.averageIntervalMinutes;

  return {
    diaper: {
      both: compareMetric(current.diaper.both, previous.diaper.both),
      dirty: compareMetric(current.diaper.dirty, previous.diaper.dirty),
      total: compareMetric(current.diaper.total, previous.diaper.total),
      wet: compareMetric(current.diaper.wet, previous.diaper.wet),
    },
    feeding: {
      breast: compareMetric(current.feeding.breast, previous.feeding.breast),
      expressedMilk: compareMetric(
        current.feeding.expressedMilk,
        previous.feeding.expressedMilk,
      ),
      formula: compareMetric(current.feeding.formula, previous.feeding.formula),
      mixed: compareMetric(current.feeding.mixed, previous.feeding.mixed),
      total: compareMetric(current.feeding.count, previous.feeding.count),
    },
    feedingAmountMilliliters: {
      ...compareMetric(
        current.feeding.totalAmountMilliliters,
        previous.feeding.totalAmountMilliliters,
      ),
      currentKnownCount: current.feeding.knownAmountCount,
      previousKnownCount: previous.feeding.knownAmountCount,
    },
    feedingIntervalMinutes:
      currentInterval !== undefined && previousInterval !== undefined
        ? compareMetric(currentInterval, previousInterval)
        : undefined,
    noteCount: compareMetric(current.noteCount, previous.noteCount),
    sleepMinutes: compareMetric(current.sleepMinutes, previous.sleepMinutes),
  };
}

export function getCareSummaryPeriodLabel(period: CareSummaryPeriod): string {
  if (period === 'custom') return 'el periodo seleccionado';
  if (period === '24h') return 'las últimas 24 horas';
  if (period === '7d') return 'los últimos 7 días';
  return 'los últimos 30 días';
}

export function summarizeCareTrend(
  summary: DailyCareSummary,
  period: CareSummaryPeriod,
): string {
  const periodLabel = getCareSummaryPeriodLabel(period);
  const parts = [
    `${summary.feeding.count} ${summary.feeding.count === 1 ? 'toma' : 'tomas'}`,
    `${summary.diaper.total} ${summary.diaper.total === 1 ? 'cambio de pañal' : 'cambios de pañal'}`,
    `${formatSummaryDuration(summary.sleepMinutes)} de sueño registrado`,
    `${summary.noteCount} ${summary.noteCount === 1 ? 'nota' : 'notas'}`,
  ];

  return `En ${periodLabel} se registraron ${parts.slice(0, -1).join(', ')} y ${parts.at(-1)}.`;
}

export function summarizeMeasurementEvolution(
  points: MeasurementTrendPoint[],
): string {
  if (points.length === 0) {
    return 'Todavía no hay medidas registradas desde el nacimiento.';
  }

  const firstWeight = points.find((point) => point.weightGrams !== undefined);
  const latestWeight = [...points]
    .reverse()
    .find((point) => point.weightGrams !== undefined);

  if (!firstWeight || !latestWeight) {
    return `Hay ${points.length} ${points.length === 1 ? 'medición registrada' : 'mediciones registradas'} desde el nacimiento.`;
  }

  const difference = latestWeight.weightGrams! - firstWeight.weightGrams!;
  const direction = difference === 0
    ? 'sin diferencia respecto a la primera medida'
    : `${Math.abs(difference)} g ${difference > 0 ? 'por encima' : 'por debajo'} de la primera medida`;

  return `El último peso registrado es ${formatWeightGrams(latestWeight.weightGrams!)}: ${direction}.`;
}

export function formatWeightGrams(grams: number): string {
  return `${new Intl.NumberFormat('es-ES', {
    maximumFractionDigits: 3,
    minimumFractionDigits: 3,
  }).format(grams / 1000)} kg`;
}

export function formatSummaryDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return remainingMinutes > 0
    ? `${hours} h ${remainingMinutes} min`
    : `${hours} h`;
}

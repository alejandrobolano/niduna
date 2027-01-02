import type { CareSummaryRepository } from '@/features/care-summary/application/care-summary-repository';
import type { RecapPeriod } from '../domain/story-calendar';

export async function loadRecap(
  repository: Pick<CareSummaryRepository, 'loadSummary'>,
  babyId: string,
  { year, month }: RecapPeriod,
  signal: AbortSignal,
  now = new Date(),
) {
  if (signal.aborted) return null;
  const start = new Date(year, month ?? 0, 1);
  const end = new Date(year, month === undefined ? 12 : month + 1, 1);
  const summary = await repository.loadSummary({
    babyId,
    startAt: start.toISOString(),
    endAt: new Date(Math.min(end.getTime(), now.getTime())).toISOString(),
    bucketMinutes: 1440,
  });
  return signal.aborted ? null : {
    feedings: summary.feeding.count,
    diapers: summary.diaper.total,
    sleepMinutes: summary.sleepMinutes,
    notes: summary.noteCount,
  };
}

import type { CareSummaryRepository } from '@/features/care-summary/application/care-summary-repository';

export async function loadYearRecap(
  repository: Pick<CareSummaryRepository, 'loadSummary'>,
  babyId: string,
  year: number,
  signal: AbortSignal,
) {
  const end = new Date(year + 1, 0, 1);
  const cursor = new Date(year, 0, 1);
  const totals = { feedings: 0, diapers: 0, sleepMinutes: 0, notes: 0 };
  while (cursor < end) {
    if (signal.aborted) return null;
    const batch = [];
    while (batch.length < 3 && cursor < end) {
      const startAt = cursor.toISOString();
      cursor.setDate(cursor.getDate() + 28);
      const endAt = new Date(Math.min(cursor.getTime(), end.getTime())).toISOString();
      batch.push(repository.loadSummary({ babyId, startAt, endAt, bucketMinutes: 1440 }));
    }
    for (const summary of await Promise.all(batch)) {
      totals.feedings += summary.feeding.count;
      totals.diapers += summary.diaper.total;
      totals.sleepMinutes += summary.sleepMinutes;
      totals.notes += summary.noteCount;
    }
  }
  return signal.aborted ? null : totals;
}

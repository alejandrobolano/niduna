import { loadRecap } from '../src/features/family-stories/application/load-recap';
import { holidayStory, recapPeriods } from '../src/features/family-stories/domain/story-calendar';
import { activeStories, readCalendar, readStorySettings } from '../src/features/family-stories/domain/story-campaign';
import { describe, expect, it } from 'vitest';

import {
  compareCareSummaries,
  createCareSummaryRange,
  createCustomSummaryRange,
  createPreviousCareSummaryRange,
  formatSummaryDuration,
  summarizeCareTrend,
  summarizeMeasurementEvolution,
} from '../src/features/care-summary/domain/daily-care-summary';
import { createCareSummaryObservations } from '../src/features/care-summary/application/care-summary-observations';

describe('custom summary range', () => {
  const now = new Date(2027, 0, 31, 14);
  it('includes the last local day and stops at now for today', () => {
    expect(createCustomSummaryRange('2027-01-05', '2027-01-05', now)).toEqual({
      bucketMinutes: 1440, startAt: new Date(2027, 0, 5).toISOString(), endAt: new Date(2027, 0, 6).toISOString(),
    });
    expect(createCustomSummaryRange('2027-01-01', '2027-01-31', now)?.endAt).toBe(now.toISOString());
  });
  it('rejects reversed, future and oversized intervals', () => {
    expect(createCustomSummaryRange('2027-01-05', '2027-01-04', now)).toBeUndefined();
    expect(createCustomSummaryRange('2027-01-05', '2027-02-01', now)).toBeUndefined();
    expect(createCustomSummaryRange('2026-01-31', '2027-01-31', now)).toBeUndefined();
  });
  it('groups longer intervals and includes leap day', () => {
    expect(createCustomSummaryRange('2026-12-01', '2027-01-31', now)?.bucketMinutes).toBe(10080);
    expect(createCustomSummaryRange('2024-01-01', '2024-12-31', now)?.bucketMinutes).toBe(40320);
    expect(createCustomSummaryRange('2024-01-01', '2025-01-01', now)).toBeUndefined();
  });
});

const emptySummary = {
  diaper: { both: 0, dirty: 0, total: 0, wet: 0 },
  feeding: {
    breast: 0,
    count: 0,
    expressedMilk: 0,
    formula: 0,
    knownAmountCount: 0,
    mixed: 0,
    totalAmountMilliliters: 0,
  },
  noteCount: 0,
  sleepMinutes: 0,
};

describe('scheduled stories', () => {
  it('switches on the last local day, including leap years', () => {
    expect(recapPeriods(new Date(2028, 1, 28))).toEqual([]);
    expect(recapPeriods(new Date(2028, 1, 29))[0].month).toBe(1);
    expect(recapPeriods(new Date(2027, 11, 30))).toEqual([]);
    expect(recapPeriods(new Date(2027, 11, 31))).toEqual(recapPeriods(new Date(2028, 0, 1)));
    expect(recapPeriods(new Date(2027, 11, 31))[1].year).toBe(2027);
    const story = { title: 'Reyes', month: 1, day: 6, slides: [{ headline: 'Hola', caption: 'Reyes' }] };
    const calendar = readCalendar([story, { ...story, day: 32 }, { ...story, enabled: false }]);
    expect(calendar).toHaveLength(1);
    expect(readStorySettings({ monthlyWrapped: false }).monthlyWrapped).toBe(false);
    expect(holidayStory(new Date(2027, 0, 6), calendar)?.title).toBe('Reyes');
    expect(holidayStory(new Date(2027, 0, 7), calendar)).toBeUndefined();
  });

  it.each([1, 2, 3])('expires both recaps after %i local calendar days including closing day', days => {
    const settings = readStorySettings({ wrappedVisibleDays: days });
    expect(recapPeriods(new Date(2027, 11, 30 + days, 23, 59), settings.wrappedVisibleDays)).toHaveLength(2);
    expect(recapPeriods(new Date(2028, 0, days), settings.wrappedVisibleDays)).toEqual([]);
    expect(recapPeriods(new Date(2028, 1, 28 + days), settings.wrappedVisibleDays)).toHaveLength(1);
    expect(recapPeriods(new Date(2028, 2, days), settings.wrappedVisibleDays)).toEqual([]);
  });

  it('uses three days for missing or invalid settings', () => {
    for (const wrappedVisibleDays of [undefined, 0, 4, 1.5, '2']) {
      expect(readStorySettings({ wrappedVisibleDays }).wrappedVisibleDays).toBe(3);
    }
  });

  it('only counts the selected month through the time of opening', async () => {
    const now = new Date(2027, 0, 31, 12);
    await loadRecap({ async loadSummary(query) {
      expect(query.startAt).toBe(new Date(2027, 0, 1).toISOString());
      expect(query.endAt).toBe(now.toISOString());
      return emptySummary;
    } }, 'baby-a', recapPeriods(now)[0], new AbortController().signal, now);
  });

  it('covers exactly one local leap year for one baby', async () => {

    const result = await loadRecap({
      async loadSummary({ babyId, startAt, endAt }) {
        expect(babyId).toBe('baby-a');
        expect(startAt).toBe(new Date(2028, 0, 1).toISOString());
        expect(endAt).toBe(new Date(2029, 0, 1).toISOString());
        return { ...emptySummary, noteCount: 2 };
      },
    }, 'baby-a', { year: 2028, label: '2028' }, new AbortController().signal, new Date(2029, 0, 2));
    expect(result?.notes).toBe(2);
  });

  it('stops loading when the profile changes', async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await loadRecap({ loadSummary: async () => { throw Error(); } },
      'baby-a', { year: 2026, label: '2026' }, controller.signal)).toBeNull();
  });

  it('only accepts active campaigns with trusted images', () => {
    const slide = { headline: 'Hola', caption: 'Niduna' };
    const campaign = { title: 'Hola', startsAt: '2027-01-01', endsAt: '2027-01-04', slides: [slide] };
    const invalid = { ...campaign, slides: [{ ...slide, image: 'https://other.invalid/x.png' }] };
    expect(activeStories([campaign, invalid], Date.parse(campaign.startsAt))).toEqual([campaign]);
    expect(activeStories([campaign], Date.parse(campaign.endsAt))).toEqual([]);
  });
});

describe('daily care summary', () => {
  it('creates a rolling 24-hour range split into four-hour buckets', () => {
    const now = new Date(2026, 7, 23, 14, 30);
    const range = createCareSummaryRange('24h', now);

    expect(new Date(range.endAt).getTime() - new Date(range.startAt).getTime()).toBe(24 * 60 * 60 * 1000);
    expect(range.bucketMinutes).toBe(240);
  });

  it('includes today in seven and thirty day ranges', () => {
    const now = new Date(2026, 7, 23, 14, 30);
    const sevenDays = createCareSummaryRange('7d', now);
    const thirtyDays = createCareSummaryRange('30d', now);

    expect(new Date(sevenDays.startAt).getDate()).toBe(17);
    expect(new Date(thirtyDays.startAt).getDate()).toBe(25);
    expect(sevenDays.bucketMinutes).toBe(1440);
    expect(thirtyDays.bucketMinutes).toBe(1440);
  });

  it('creates the immediately preceding range with exactly the same duration', () => {
    const current = createCareSummaryRange('7d', new Date('2026-09-16T14:30:00.000Z'));
    const previous = createPreviousCareSummaryRange(current);
    const currentDuration = Date.parse(current.endAt) - Date.parse(current.startAt);

    expect(previous.endAt).toBe(current.startAt);
    expect(Date.parse(previous.endAt) - Date.parse(previous.startAt)).toBe(currentDuration);
    expect(previous.bucketMinutes).toBe(current.bucketMinutes);
  });

  it('rejects an invalid range before comparing periods', () => {
    expect(() => createPreviousCareSummaryRange({
      bucketMinutes: 240,
      endAt: '2026-09-16T10:00:00.000Z',
      startAt: '2026-09-16T10:00:00.000Z',
    })).toThrow('invalid_care_summary_range');
  });

  it('formats minutes without hiding partial hours', () => {
    expect(formatSummaryDuration(45)).toBe('45 min');
    expect(formatSummaryDuration(120)).toBe('2 h');
    expect(formatSummaryDuration(135)).toBe('2 h 15 min');
  });

  it('describes care trends without relying on the chart', () => {
    expect(summarizeCareTrend({
      diaper: { both: 0, dirty: 1, total: 3, wet: 2 },
      feeding: {
        breast: 2,
        count: 4,
        expressedMilk: 1,
        formula: 1,
        knownAmountCount: 2,
        mixed: 0,
        totalAmountMilliliters: 180,
      },
      noteCount: 1,
      sleepMinutes: 135,
    }, '24h')).toBe(
      'En las últimas 24 horas se registraron 4 tomas, 3 cambios de pañal, 2 h 15 min de sueño registrado y 1 nota.',
    );
  });

  it('describes weight evolution from the first to the latest measure', () => {
    expect(summarizeMeasurementEvolution([
      { measuredAt: '2026-08-01T00:00:00.000Z', weightGrams: 3200 },
      { measuredAt: '2026-08-20T00:00:00.000Z', weightGrams: 3650 },
    ])).toContain('450 g por encima');
  });

  it('compares the current summary with the preceding period without percentages', () => {
    const comparison = compareCareSummaries({
      diaper: { both: 1, dirty: 1, total: 5, wet: 3 },
      feeding: {
        averageIntervalMinutes: 180,
        breast: 2,
        count: 6,
        expressedMilk: 1,
        formula: 2,
        knownAmountCount: 4,
        mixed: 1,
        totalAmountMilliliters: 360,
      },
      noteCount: 1,
      sleepMinutes: 240,
    }, {
      diaper: { both: 0, dirty: 1, total: 3, wet: 2 },
      feeding: {
        averageIntervalMinutes: 210,
        breast: 1,
        count: 4,
        expressedMilk: 1,
        formula: 2,
        knownAmountCount: 3,
        mixed: 0,
        totalAmountMilliliters: 240,
      },
      noteCount: 2,
      sleepMinutes: 180,
    });

    expect(comparison.feeding.total.delta).toBe(2);
    expect(comparison.feeding.breast.delta).toBe(1);
    expect(comparison.feeding.mixed.delta).toBe(1);
    expect(comparison.diaper.total.delta).toBe(2);
    expect(comparison.diaper.wet.delta).toBe(1);
    expect(comparison.diaper.dirty.delta).toBe(0);
    expect(comparison.diaper.both.delta).toBe(1);
    expect(comparison.sleepMinutes.delta).toBe(60);
    expect(comparison.feedingIntervalMinutes?.delta).toBe(-30);
    expect(createCareSummaryObservations(comparison)).toEqual([
      'Se registraron 2 tomas más que en el periodo anterior: 1 toma de pecho más y 1 toma de pecho + fórmula más.',
      'Se registraron 2 cambios de pañal más que en el periodo anterior: 1 de pipí más y 1 mixto más.',
      'Se registraron 1 h de sueño más que en el periodo anterior.',
      'En las tomas con cantidad indicada se registraron 120 ml más.',
    ]);
  });

  it('describes diaper type changes when the total remains equal', () => {
    const comparison = compareCareSummaries({
      ...emptySummary,
      diaper: { both: 1, dirty: 0, total: 3, wet: 2 },
    }, {
      ...emptySummary,
      diaper: { both: 0, dirty: 2, total: 3, wet: 1 },
    });

    expect(createCareSummaryObservations(comparison)).toEqual([
      'El total de cambios de pañal se mantiene, pero cambió el tipo registrado: 1 de pipí más, 2 de caca menos y 1 mixto más.',
    ]);
  });

  it('describes feeding method changes when the total remains equal', () => {
    const comparison = compareCareSummaries({
      ...emptySummary,
      feeding: {
        ...emptySummary.feeding,
        breast: 2,
        count: 3,
        formula: 1,
      },
    }, {
      ...emptySummary,
      feeding: {
        ...emptySummary.feeding,
        count: 3,
        expressedMilk: 1,
        formula: 2,
      },
    });

    expect(createCareSummaryObservations(comparison)).toEqual([
      'El total de tomas se mantiene, pero cambió el tipo registrado: 2 tomas de pecho más, 1 toma de leche extraída menos y 1 toma de fórmula menos.',
    ]);
  });

  it('does not infer care activity when both periods are empty', () => {
    const comparison = compareCareSummaries(emptySummary, emptySummary);

    expect(createCareSummaryObservations(comparison)).toEqual([
      'Aún no hay suficientes registros en ambos periodos para compararlos.',
    ]);
  });

  it('does not compare feeding amounts when either period has no known quantities', () => {
    const comparison = compareCareSummaries({
      ...emptySummary,
      feeding: {
        ...emptySummary.feeding,
        breast: 2,
        count: 2,
      },
    }, {
      ...emptySummary,
      feeding: {
        ...emptySummary.feeding,
        breast: 2,
        count: 2,
        knownAmountCount: 2,
        totalAmountMilliliters: 120,
      },
    });

    expect(createCareSummaryObservations(comparison)).toEqual([
      'Los totales registrados se mantienen iguales al periodo anterior.',
    ]);
  });
});

import { describe, expect, it } from 'vitest';

import { createCareHistoryResult, createFeedingRhythmResult, createLatestFeedingResult, latestFeedingDescription } from '../../supabase/functions/_shared/mcp-feeding-result';
import { createFeedingRhythmEstimate } from '../../src/features/care/domain/feeding-rhythm-estimate';

const checkedAt = new Date('2026-01-21T18:00:00Z');

describe('MCP feeding context', () => {
  it('uses the same range as Relevo and distinguishes an elapsed range and insufficient data', () => {
    const latestFeedingAt = '2026-01-21T17:08:00Z';
    const row = { feeding_count: 3, average_interval_minutes: 192, latest_feeding_at: latestFeedingAt };
    const expected = createFeedingRhythmEstimate({ feedingCount: 3, averageIntervalMinutes: 192, latestFeedingAt });
    expect(createFeedingRhythmResult(row, checkedAt).structuredContent).toMatchObject({
      status: 'estimated', rangeStartAt: expected?.rangeStartAt.toISOString(), rangeEndAt: expected?.rangeEndAt.toISOString(),
    });
    expect(createFeedingRhythmResult(row, new Date('2026-01-21T21:00:00Z')).structuredContent.status).toBe('elapsed');
    expect(createFeedingRhythmResult({ ...row, feeding_count: 2 }, checkedAt).structuredContent.status).toBe('insufficient_data');
  });
  it('marks bounded history as truncated without predicting a feeding', () => {
    const items = Array.from({ length: 51 }, () => ({ event_type: 'feeding' }));
    const { structuredContent } = createCareHistoryResult(items, '2026-01-20T00:00:00Z', '2026-01-21T00:00:00Z');
    expect(structuredContent.items).toHaveLength(50);
    expect(structuredContent).toMatchObject({
      truncated: true, source: 'Niduna', nextFeedingAvailable: false, profileType: 'authorized_niduna_profile',
    });
  });

  it('keeps the original timestamp and labels it as a fictitious historical record', () => {
    const occurredAt = '2026-01-20T23:08:00+01:00';
    const result = createLatestFeedingResult({ status: 'found', occurred_at: occurredAt, babyName: 'Private name', age: 4 }, checkedAt);
    expect(result.structuredContent).toEqual({
      source: 'Niduna', profileType: 'synthetic_pilot', recordType: 'historical_feeding',
      checkedAt: checkedAt.toISOString(), status: 'found', occurredAt, nextFeedingAvailable: false,
    });
    expect(result.content[0].text).toContain(occurredAt);
    expect(result.content[0].text).not.toContain('Private name');
    expect(result.content[0].text).toContain('no calcula la siguiente toma');
  });

  it('does not imply a timestamp or forecast when there are no records', () => {
    const result = createLatestFeedingResult({ status: 'empty', occurred_at: null }, checkedAt);
    expect(result.structuredContent).not.toHaveProperty('occurredAt');
    expect(result.structuredContent.status).toBe('empty');
    expect(result.content[0].text).toContain('No hay tomas registradas');
    expect(latestFeedingDescription).toContain('No se puede atribuir');
  });
});

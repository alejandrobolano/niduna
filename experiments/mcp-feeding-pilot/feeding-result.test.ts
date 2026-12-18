import { describe, expect, it } from 'vitest';

import { createLatestFeedingResult, latestFeedingDescription } from '../../supabase/functions/_shared/mcp-feeding-result';

const checkedAt = new Date('2026-01-21T18:00:00Z');

describe('MCP feeding context', () => {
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

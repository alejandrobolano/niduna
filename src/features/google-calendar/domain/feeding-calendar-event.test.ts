import { describe, expect, it } from 'vitest';

import { getDesiredFeedingCalendarEvent } from './feeding-calendar-event';

const input = { feedingCount: 3, averageIntervalMinutes: 180, latestFeedingAt: '2026-01-21T16:05:00Z' };

describe('feeding calendar event', () => {
  it('uses the Relevo estimate and the baby label without adding reminders', () => {
    expect(getDesiredFeedingCalendarEvent(input, ' Luna ', new Date('2026-01-21T17:00:00Z'))).toMatchObject({
      summary: 'Próxima toma estimada · Luna',
      start: { dateTime: '2026-01-21T19:00:00.000Z' },
      end: { dateTime: '2026-01-21T19:15:00.000Z' },
      reminders: { useDefault: false },
    });
  });

  it('does not publish an estimate without enough records or after its end', () => {
    expect(getDesiredFeedingCalendarEvent({ ...input, feedingCount: 2 }, 'Luna', new Date('2026-01-21T17:00:00Z'))).toBeNull();
    expect(getDesiredFeedingCalendarEvent(input, 'Luna', new Date('2026-01-21T19:15:00Z'))).toBeNull();
  });
});

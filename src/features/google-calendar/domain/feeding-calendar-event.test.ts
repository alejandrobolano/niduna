import { describe, expect, it } from 'vitest';

import { getDesiredFeedingCalendarEvent, shouldRemoveFeedingCalendarEvent } from './feeding-calendar-event';

const input = { feedingCount: 3, averageIntervalMinutes: 180, latestFeedingAt: '2026-01-21T16:05:00Z' };

describe('feeding calendar event', () => {
  it('keeps a confirmed expired event only when configured and never deletes a row with a replacement', () => {
    const now = new Date('2026-01-21T19:15:00Z');
    const expired = '2026-01-21T19:15:00Z';
    expect(shouldRemoveFeedingCalendarEvent(false, true, expired, now)).toBe(false);
    expect(shouldRemoveFeedingCalendarEvent(false, false, expired, now)).toBe(true);
    expect(shouldRemoveFeedingCalendarEvent(true, false, expired, now)).toBe(false);
    expect(shouldRemoveFeedingCalendarEvent(false, true, undefined, now)).toBe(true);
    expect(shouldRemoveFeedingCalendarEvent(false, true, '2026-01-21T19:16:00Z', now)).toBe(true);
  });
  it('uses the Relevo estimate and the baby label without adding reminders', () => {
    expect(getDesiredFeedingCalendarEvent(input, ' Luna ', new Date('2026-01-21T17:00:00Z'))).toMatchObject({
      summary: 'Próxima toma estimada · Luna',
      description: expect.stringContaining('intervalo promedio de 3 h entre tomas registradas'),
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

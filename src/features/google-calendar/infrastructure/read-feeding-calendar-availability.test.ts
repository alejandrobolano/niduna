import { beforeEach, describe, expect, it, vi } from 'vitest';

import { hasCurrentFeedingCalendarEstimate } from './read-feeding-calendar-availability';

const { maybeSingle } = vi.hoisted(() => ({ maybeSingle: vi.fn() }));
vi.mock('@/shared/infrastructure/supabase/client', () => {
  const query = { maybeSingle, select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(), gte: vi.fn().mockReturnThis(), lt: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis() };
  return { supabase: { from: () => query } };
});

describe('Calendar estimate availability', () => {
  beforeEach(() => {
    maybeSingle.mockReset();
    maybeSingle.mockResolvedValueOnce({ data: { occurred_at: '2026-01-21T10:05:00Z' } });
    maybeSingle.mockResolvedValueOnce({ data: { occurred_at: '2026-01-21T16:05:00Z' }, count: 3 });
  });

  it('finds an estimate that is still in effect', async () => {
    await expect(hasCurrentFeedingCalendarEstimate(['baby'], '2026-01-21T19:14:00Z')).resolves.toBe(true);
  });

  it('excludes the estimate once its range ends', async () => {
    await expect(hasCurrentFeedingCalendarEstimate(['baby'], '2026-01-21T19:15:00Z')).resolves.toBe(false);
  });

  it('does not report missing estimates when data could not be read', async () => {
    maybeSingle.mockReset().mockResolvedValue({ error: { code: 'unavailable' } });
    await expect(hasCurrentFeedingCalendarEstimate(['baby'], '2026-01-21T19:15:00Z')).rejects.toThrow();
  });
});

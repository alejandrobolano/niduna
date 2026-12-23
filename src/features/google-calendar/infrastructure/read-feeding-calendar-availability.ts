import { supabase } from '@/shared/infrastructure/supabase/client';

import { getDesiredFeedingCalendarEvent } from '../domain/feeding-calendar-event';

export async function hasCurrentFeedingCalendarEstimate(
  babyIds: string[],
  syncedAt: string,
): Promise<boolean> {
  const now = new Date(syncedAt);
  const start = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const estimates = await Promise.all(babyIds.map(async (babyId) => {
    const readings = (ascending: boolean) => supabase.from('care_events')
      .select('occurred_at', ascending ? {} : { count: 'exact' })
      .eq('baby_id', babyId)
      .eq('event_type', 'feeding')
      .is('deleted_at', null)
      .gte('occurred_at', start)
      .lt('occurred_at', syncedAt)
      .order('occurred_at', { ascending })
      .limit(1)
      .maybeSingle();

    const [oldest, latest] = await Promise.all([readings(true), readings(false)]);
    if (oldest.error || latest.error || latest.count === null) {
      throw new Error('feeding_calendar_estimate_unavailable');
    }

    if (latest.count < 3 || !oldest.data || !latest.data) return false;
    const averageIntervalMinutes = Math.round(
      (Date.parse(latest.data.occurred_at) - Date.parse(oldest.data.occurred_at))
        / (60_000 * (latest.count - 1)),
    );
    return getDesiredFeedingCalendarEvent({
      latestFeedingAt: latest.data.occurred_at,
      averageIntervalMinutes,
      feedingCount: latest.count,
    }, '', now) !== null;
  }));
  return estimates.some(Boolean);
}

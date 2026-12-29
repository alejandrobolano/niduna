import { createFeedingRhythmEstimate, formatFeedingInterval, isFeedingRhythmEstimatePast } from './feeding-rhythm-estimate.ts';

type EstimateInput = Parameters<typeof createFeedingRhythmEstimate>[0];

export function shouldRemoveFeedingCalendarEvent(
  hasReplacement: boolean,
  keepExpired: boolean,
  confirmedEnd: string | undefined,
  now: Date,
): boolean {
  if (hasReplacement) return false;
  return !(keepExpired && confirmedEnd && Date.parse(confirmedEnd) <= now.getTime());
}

export function getDesiredFeedingCalendarEvent(
  input: EstimateInput,
  babyLabel: string,
  now: Date,
) {
  const estimate = createFeedingRhythmEstimate(input);
  if (!estimate || isFeedingRhythmEstimatePast(estimate, now)) return null;

  const label = babyLabel.trim();
  return {
    summary: label ? `Próxima toma estimada · ${label}` : 'Próxima toma estimada',
    description: `Estimación de Niduna basada en un intervalo promedio de ${formatFeedingInterval(estimate.averageIntervalMinutes)} entre tomas registradas en las últimas 24 horas. Es orientativa, no una pauta de alimentación.`,
    start: { dateTime: estimate.rangeStartAt.toISOString() },
    end: { dateTime: estimate.rangeEndAt.toISOString() },
    transparency: 'transparent',
    reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 5 }] },
  } as const;
}

type DesiredEvent = NonNullable<ReturnType<typeof getDesiredFeedingCalendarEvent>>;
type StoredEvent = Omit<DesiredEvent, 'reminders'> & {
  reminders?: { useDefault: boolean; overrides?: readonly { method: string; minutes: number }[] };
};

export function matchesFeedingCalendarEvent(stored: StoredEvent, desired: DesiredEvent): boolean {
  const overrides = stored.reminders?.overrides;
  const [reminder] = desired.reminders.overrides;
  return stored.summary === desired.summary && stored.description === desired.description &&
    stored.start.dateTime === desired.start.dateTime && stored.end.dateTime === desired.end.dateTime &&
    stored.reminders?.useDefault === desired.reminders.useDefault && overrides?.length === 1 &&
    overrides[0]?.method === reminder.method && overrides[0]?.minutes === reminder.minutes;
}

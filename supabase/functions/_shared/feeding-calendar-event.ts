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
    reminders: { useDefault: false },
  } as const;
}

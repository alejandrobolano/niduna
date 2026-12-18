import { createFeedingRhythmEstimate, isFeedingRhythmEstimatePast } from './feeding-rhythm-estimate.ts';

export const latestFeedingDescription =
  'Consulta solo la fecha y hora de la última toma registrada en el perfil ficticio autorizado de Niduna. ' +
  'Es un dato histórico, sin nombre, edad ni identidad. No se puede atribuir a alguien mencionado en el chat o en la memoria. ' +
  'No sirve para estimar la siguiente toma, recomendar intervalos ni dar pautas de alimentación.';

export const careHistoryDescription =
  'Consulta los cuidados registrados en el perfil vinculado de Niduna: tomas, pañales y sueño. ' +
  'Usa las fechas y horas del registro; no deduzcas la identidad del perfil a partir del chat o la memoria. ' +
  'Para la próxima toma, usa solo la estimación de Niduna que devuelve get_feeding_rhythm. No inventes intervalos.';

export const feedingRhythmDescription =
  'Consulta la misma franja orientativa de próxima toma que muestra Relevo para el perfil autorizado. ' +
  'Usa únicamente este resultado, sin combinarlo con memoria ni con otros perfiles. No indica cuándo se debe alimentar.';

export function createFeedingRhythmResult(row: Record<string, unknown>, checkedAt: Date) {
  const estimate = createFeedingRhythmEstimate({
    feedingCount: typeof row.feeding_count === 'number' ? row.feeding_count : 0,
    averageIntervalMinutes: typeof row.average_interval_minutes === 'number' ? row.average_interval_minutes : undefined,
    latestFeedingAt: typeof row.latest_feeding_at === 'string' ? row.latest_feeding_at : undefined,
  });
  const structuredContent = {
    source: 'Niduna',
    profileType: 'authorized_niduna_profile',
    recordType: 'feeding_rhythm_estimate',
    checkedAt: checkedAt.toISOString(),
    ...(estimate ? {
      status: isFeedingRhythmEstimatePast(estimate, checkedAt) ? 'elapsed' : 'estimated',
      rangeStartAt: estimate.rangeStartAt.toISOString(),
      rangeEndAt: estimate.rangeEndAt.toISOString(),
    } : { status: 'insufficient_data' }),
  };
  return {
    structuredContent,
    content: [{ type: 'text', text: `${JSON.stringify(structuredContent)} ${feedingRhythmDescription}` }],
  };
}

export function createCareHistoryResult(items: unknown[], fromIso?: string, toIso?: string) {
  const truncated = items.length > 50;
  const structuredContent = {
    source: 'Niduna',
    profileType: 'authorized_niduna_profile',
    recordType: 'historical_care',
    ...(fromIso && toIso ? { from: fromIso, to: toIso } : {}),
    items: items.slice(0, 50),
    truncated,
    nextFeedingAvailable: false,
  };
  return {
    structuredContent,
    content: [{
      type: 'text',
      text: `${JSON.stringify(structuredContent)} ${careHistoryDescription}` +
        (truncated ? ' Hay más registros en el periodo; consulta intervalos más pequeños.' : ''),
    }],
  };
}

export function createLatestFeedingResult(row: Record<string, unknown>, checkedAt: Date) {
  const context = {
    source: 'Niduna',
    profileType: 'synthetic_pilot',
    recordType: 'historical_feeding',
    checkedAt: checkedAt.toISOString(),
    nextFeedingAvailable: false,
  } as const;
  const found = row.status === 'found' && typeof row.occurred_at === 'string';
  const structuredContent = found
    ? { ...context, status: 'found', occurredAt: row.occurred_at }
    : { ...context, status: 'empty' };
  const text = found
    ? `Niduna · perfil ficticio autorizado. Última toma registrada (fecha y hora ISO 8601): ${row.occurred_at}.`
    : 'Niduna · perfil ficticio autorizado. No hay tomas registradas.';

  return {
    structuredContent,
    content: [{
      type: 'text',
      text: `${text} No identifica a ninguna persona del chat. Niduna no calcula la siguiente toma ni recomienda intervalos.`,
    }],
  };
}

export const latestFeedingDescription =
  'Consulta solo la fecha y hora de la última toma registrada en el perfil ficticio autorizado de Niduna. ' +
  'Es un dato histórico, sin nombre, edad ni identidad. No se puede atribuir a alguien mencionado en el chat o en la memoria. ' +
  'No sirve para estimar la siguiente toma, recomendar intervalos ni dar pautas de alimentación.';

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

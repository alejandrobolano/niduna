import type { MeasurementEvent } from '@/features/care/domain/care-event';

const measurementSourceLabels: Record<string, string> = {
  birth: 'Nacimiento',
  home: 'Casa',
  hospital: 'Hospital',
  other: 'Otro',
  pediatrician: 'Pediatría',
};

export function formatWeight(weightGrams: number): string {
  return `${new Intl.NumberFormat('es-ES', {
    maximumFractionDigits: 3,
    minimumFractionDigits: 3,
  }).format(weightGrams / 1000)} kg`;
}

export function getWeightProgressDescription(differenceGrams: number): string {
  const formattedDifference = new Intl.NumberFormat('es-ES').format(
    Math.abs(differenceGrams),
  );

  if (differenceGrams > 0) {
    return `Ha ganado ${formattedDifference} g desde el nacimiento.`;
  }

  if (differenceGrams < 0) {
    return `Está ${formattedDifference} g por debajo de su peso al nacer.`;
  }

  return 'Mantiene su peso de nacimiento.';
}

export function getMeasurementDetail(event: MeasurementEvent): string {
  const values = [
    event.weightGrams !== undefined
      ? formatWeight(event.weightGrams)
      : undefined,
    event.lengthMillimeters !== undefined
      ? `${new Intl.NumberFormat('es-ES', {
          maximumFractionDigits: 1,
        }).format(event.lengthMillimeters / 10)} cm`
      : undefined,
    event.headCircumferenceMillimeters !== undefined
      ? `PC ${new Intl.NumberFormat('es-ES', {
          maximumFractionDigits: 1,
        }).format(event.headCircumferenceMillimeters / 10)} cm`
      : undefined,
  ].filter(Boolean);

  return `${values.join(' · ')} · ${
    measurementSourceLabels[event.source] ?? event.source
  }`;
}

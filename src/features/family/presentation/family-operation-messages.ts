import { FamilyOperationError } from '@/features/family/application/family-repository';

export function formatExpiry(value: string): string {
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    month: 'short',
  }).format(new Date(value));
}

export function getOperationMessage(error: unknown): string {
  if (!(error instanceof FamilyOperationError)) {
    return 'No pudimos completar la operación. Inténtalo de nuevo.';
  }

  const messages: Record<FamilyOperationError['reason'], string> = {
    already_member: 'Ya formas parte de esta familia.',
    invalid_code: 'El código no tiene un formato válido.',
    not_allowed: 'Tu rol no permite realizar esta acción.',
    unavailable: 'El código ha caducado, fue utilizado o está revocado.',
    unknown: 'No pudimos completar la operación. Inténtalo de nuevo.',
  };

  return messages[error.reason];
}

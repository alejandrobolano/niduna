import { supabase } from '@/shared/infrastructure/supabase/client';
import type { OfflineCareOperation } from '../application/offline-care-queue';

export async function syncOfflineCare(operation: OfflineCareOperation, signal: AbortSignal) {
  const { babyId, occurredAt, ...payload } = operation.input;
  const { data, error, status } = await supabase.rpc('sync_offline_care', {
    target_actor_id: operation.userId,
    target_operation_id: operation.id,
    target_baby_id: babyId,
    target_occurred_at: occurredAt,
    target_kind: operation.kind,
    target_payload: payload,
  }).abortSignal(signal);

  if (error) {
    if (!signal.aborted && status !== 401 && /^(22|23|42501)/.test(error.code)) return 'rejected';
    return 'retry';
  }

  if (data && !signal.aborted) {
    const body = operation.kind === 'note' || operation.kind === 'measurement'
      ? { activityId: data, activityType: operation.kind }
      : { eventId: data };
    const functions = 'activityId' in body
      ? ['dispatch-activity-notification']
      : ['dispatch-care-notification', 'dispatch-web-care-notification'];
    void Promise.allSettled(functions.map((name) => supabase.functions.invoke(name, { body })));
  }

  return 'confirmed';
}

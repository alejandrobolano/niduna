import type { DiaperInput, FeedingInput, MeasurementInput, NoteInput } from './care-repository';

export type CareDraft =
  | { kind: 'feeding'; input: FeedingInput }
  | { kind: 'diaper'; input: DiaperInput }
  | { kind: 'note'; input: NoteInput }
  | { kind: 'measurement'; input: MeasurementInput };

export type OfflineCareOperation = CareDraft & { id: string; userId: string; rejected?: boolean };

export interface OfflineCareStore {
  list(userId: string): Promise<OfflineCareOperation[]>;
  put(operation: OfflineCareOperation): Promise<void>;
  remove(operation: OfflineCareOperation): Promise<void>;
}

export async function flushOfflineCare(
  userId: string,
  store: OfflineCareStore,
  send: (operation: OfflineCareOperation) => Promise<'confirmed' | 'rejected' | 'retry'>,
  signal: AbortSignal,
) {
  let confirmed = 0;
  for (const operation of await store.list(userId)) {
    if (signal.aborted) break;
    if (operation.userId !== userId || operation.rejected) continue;

    const result = await send(operation);
    if (signal.aborted || result === 'retry') break;
    if (result === 'confirmed') {
      await store.remove(operation);
      confirmed++;
    } else {
      await store.put({ ...operation, rejected: true });
    }
  }
  return confirmed;
}

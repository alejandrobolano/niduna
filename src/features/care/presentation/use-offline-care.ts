import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { publishCareDataChanged } from '../application/care-data-events';
import { flushOfflineCare, type CareDraft, type OfflineCareOperation } from '../application/offline-care-queue';
import { offlineCareStore } from '../infrastructure/offline-care-store';
import { syncOfflineCare } from '../infrastructure/sync-offline-care';

function createOperationId(): string {
  return globalThis.crypto?.randomUUID?.() ??
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (digit) => {
      const random = Math.floor(Math.random() * 16);
      return (digit === 'x' ? random : (random & 3) | 8).toString(16);
    });
}

export function useOfflineCare(userId: string) {
  const [operations, setOperations] = useState<OfflineCareOperation[]>([]);
  const requestSync = useRef<() => void>(() => {});

  useEffect(() => {
    const controller = new AbortController();
    let running = false;
    let requested = false;

    async function sync() {
      if (controller.signal.aborted) return;
      if (running) { requested = true; return; }
      running = true;
      try {
        const before = await offlineCareStore.list(userId);
        if (controller.signal.aborted) return;
        setOperations(before);
        if (Platform.OS === 'web' ? !navigator.onLine : AppState.currentState === 'background') return;

        const confirmed = await flushOfflineCare(userId, offlineCareStore, (operation) =>
          syncOfflineCare(operation, controller.signal), controller.signal);
        const after = await offlineCareStore.list(userId);
        if (!controller.signal.aborted) {
          setOperations(after);
          if (confirmed > 0) publishCareDataChanged();
        }
      } catch {
        // Keep the durable queue intact if storage or transport is temporarily unavailable.
      } finally {
        running = false;
        if (requested) { requested = false; void sync(); }
      }
    }

    const wake = () => { void sync(); };
    requestSync.current = wake;
    wake();
    const interval = setInterval(wake, 15_000);
    const appState = Platform.OS === 'web'
      ? undefined
      : AppState.addEventListener('change', (state) => { if (state === 'active') wake(); });
    if (Platform.OS === 'web') {
      window.addEventListener('online', wake);
      window.addEventListener('focus', wake);
    }
    return () => {
      controller.abort();
      clearInterval(interval);
      appState?.remove();
      if (Platform.OS === 'web') {
        window.removeEventListener('online', wake);
        window.removeEventListener('focus', wake);
      }
    };
  }, [userId]);

  const enqueue = useCallback(async (draft: CareDraft) => {
    if ((draft.kind === 'feeding' || draft.kind === 'diaper') && draft.input.finishActiveSleep) {
      throw new Error('offline_sleep_not_supported');
    }
    await offlineCareStore.put({ ...draft, id: createOperationId(), userId });
    requestSync.current();
  }, [userId]);

  return { enqueue, operations: operations.filter((item) => item.userId === userId) };
}

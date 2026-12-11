import { describe, expect, it, vi } from 'vitest';

import { flushOfflineCare, type OfflineCareOperation, type OfflineCareStore } from './offline-care-queue';

const note: OfflineCareOperation = {
  id: 'operation',
  userId: 'owner',
  kind: 'note',
  input: { babyId: 'baby', content: 'Nota de prueba', occurredAt: '2026-10-10T12:00:00Z' },
};

function createStore(...items: OfflineCareOperation[]) {
  const entries = new Map(items.map((item) => [item.id, item]));
  const store: OfflineCareStore = {
    list: async () => [...entries.values()],
    put: async (item) => { entries.set(item.id, item); },
    remove: async (item) => { entries.delete(item.id); },
  };
  return { entries, store };
}

describe('offline care queue', () => {
  it('resends an ambiguous commit with exactly the original identity, timestamp and payload', async () => {
    const { entries, store } = createStore(note);
    const send = vi.fn<(item: OfflineCareOperation) => Promise<'confirmed' | 'retry'>>()
      .mockResolvedValueOnce('retry')
      .mockResolvedValueOnce('confirmed');
    const { signal } = new AbortController();
    await flushOfflineCare(note.userId, store, send, signal);
    expect(entries.get(note.id)).toEqual(note);
    await flushOfflineCare(note.userId, store, send, signal);
    expect(send.mock.calls).toEqual([[note], [note]]);
    expect(entries.size).toBe(0);
  });

  it('ignores a different account and retains a rejected operation without retrying it', async () => {
    const foreign = { ...note, id: 'foreign', userId: 'another-account' };
    const { entries, store } = createStore(foreign, note);
    const send = vi.fn().mockResolvedValue('rejected');
    const { signal } = new AbortController();
    await flushOfflineCare(note.userId, store, send, signal);
    await flushOfflineCare(note.userId, store, send, signal);
    expect(send).toHaveBeenCalledExactlyOnceWith(note);
    expect(entries.get(note.id)).toEqual({ ...note, rejected: true });
    expect(entries.get(foreign.id)).toEqual(foreign);
  });

  it('does not consume an item if the session changed during its request', async () => {
    const { entries, store } = createStore(note);
    const controller = new AbortController();
    await flushOfflineCare(note.userId, store, async () => {
      controller.abort();
      return 'confirmed';
    }, controller.signal);
    expect(entries.get(note.id)).toEqual(note);
  });
});

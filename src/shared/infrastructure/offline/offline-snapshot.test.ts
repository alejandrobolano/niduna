import { beforeEach, describe, expect, it, vi } from 'vitest';

import { OfflineNetworkError } from './network-error';
import { clearOfflineSnapshots, loadWithOfflineSnapshot } from './offline-snapshot';

const entries = vi.hoisted(() => new Map<string, string>());
vi.mock('./local-database', () => ({
  localDatabase: {
    async getItemAsync(key: string) { return entries.get(key) ?? null; },
    async getAllKeysAsync() { return [...entries.keys()]; },
    async setItemAsync(key: string, value: string) { entries.set(key, value); },
    async removeItemAsync(key: string) { entries.delete(key); },
  },
}));

const networkUnavailable = async () => { throw new OfflineNetworkError(); };

describe('offline Relevo snapshots', () => {
  beforeEach(() => entries.clear());

  it('only serves the matching local snapshot on transport failure', async () => {
    await loadWithOfflineSnapshot('snapshot:user-a:relevo:baby-a', async () => 'recent care');
    await expect(loadWithOfflineSnapshot('snapshot:user-a:relevo:baby-a', networkUnavailable))
      .resolves.toEqual({ data: 'recent care', fromDevice: true });
    await expect(loadWithOfflineSnapshot('snapshot:user-b:relevo:baby-a', networkUnavailable))
      .rejects.toBeInstanceOf(OfflineNetworkError);
  });

  it('does not use a snapshot after a permissions failure', async () => {
    const key = 'snapshot:user-a:relevo:baby-a';
    await loadWithOfflineSnapshot(key, async () => 'recent care');
    await expect(loadWithOfflineSnapshot(key, async () => { throw new Error('not_allowed'); }))
      .rejects.toThrow('not_allowed');
    expect(entries.has(key)).toBe(false);
  });

  it('excludes expired snapshots and clears only the signed-out account snapshots', async () => {
    entries.set('snapshot:user-a:family', JSON.stringify({ data: ['family'], expiresAt: 1 }));
    entries.set('snapshot:user-a:relevo:baby-a', 'cached');
    entries.set('snapshot:user-b:family', 'cached');
    entries.set('care-v1:user-a:operation', 'pending care');
    await expect(loadWithOfflineSnapshot('snapshot:user-a:family', networkUnavailable))
      .rejects.toBeInstanceOf(OfflineNetworkError);
    await clearOfflineSnapshots('user-a');
    expect([...entries.keys()]).toEqual(['snapshot:user-b:family', 'care-v1:user-a:operation']);
  });
});

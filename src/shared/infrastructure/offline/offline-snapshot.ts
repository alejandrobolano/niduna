import { localDatabase } from './local-database';
import { OfflineNetworkError } from './network-error';

const lifetimeMs = 24 * 60 * 60 * 1000;

export async function clearOfflineSnapshots(userId: string) {
  const keys = await localDatabase.getAllKeysAsync();
  await Promise.all(keys.filter((key) => key.startsWith(`snapshot:${userId}:`))
    .map((key) => localDatabase.removeItemAsync(key)));
}

export async function loadWithOfflineSnapshot<T>(
  key: string,
  load: () => Promise<T>,
  forStorage: (data: T) => T = (data) => data,
) {
  try {
    const data = await load();
    await localDatabase.setItemAsync(key, JSON.stringify({
      data: forStorage(data),
      expiresAt: Date.now() + lifetimeMs,
    })).catch(() => undefined);
    return { data, fromDevice: false };
  } catch (error) {
    if (!(error instanceof OfflineNetworkError)) {
      await localDatabase.removeItemAsync(key).catch(() => undefined);
      throw error;
    }

    const saved = await localDatabase.getItemAsync(key).catch(() => null);
    if (saved) {
      try {
        const snapshot: { data: T; expiresAt: number } = JSON.parse(saved);
        if (snapshot.expiresAt > Date.now()) return { data: snapshot.data, fromDevice: true };
      } catch {
        // A malformed local copy must not replace the original network error.
      }
      await localDatabase.removeItemAsync(key).catch(() => undefined);
    }
    throw error;
  }
}

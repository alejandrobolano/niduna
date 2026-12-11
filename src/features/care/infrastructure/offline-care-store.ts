import { localDatabase as storage } from '@/shared/infrastructure/offline/local-database';

import type { OfflineCareOperation, OfflineCareStore } from '../application/offline-care-queue';

const prefix = (userId: string) => `care-v1:${userId}:`;
const key = (operation: OfflineCareOperation) => prefix(operation.userId) + operation.id;

export const offlineCareStore: OfflineCareStore = {
  async list(userId) {
    const keys = (await storage.getAllKeysAsync()).filter((item) => item.startsWith(prefix(userId)));
    const result: OfflineCareOperation[] = [];
    for (const item of keys) {
      const value = await storage.getItemAsync(item);
      if (value) result.push(JSON.parse(value));
    }
    return result.sort((left, right) => left.input.occurredAt.localeCompare(right.input.occurredAt));
  },
  async put(operation) { await storage.setItemAsync(key(operation), JSON.stringify(operation)); },
  async remove(operation) { await storage.removeItemAsync(key(operation)); },
};

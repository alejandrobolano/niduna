import { SQLiteStorage } from 'expo-sqlite/kv-store';

export const localDatabase = new SQLiteStorage('niduna-offline-v1.db');

let connection: Promise<IDBDatabase> | undefined;

function openDatabase() {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('niduna-offline-v1', 1);
    request.onupgradeneeded = () => { request.result.createObjectStore('records'); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((error: unknown) => {
    connection = undefined;
    throw error;
  });
  return connection;
}

async function transact<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('records', mode);
    const request = action(transaction.objectStore('records'));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error ?? new Error('offline_storage_aborted'));
  });
}

export const localDatabase = {
  getItemAsync: (key: string): Promise<string | null> =>
    transact('readonly', (store) => store.get(key)).then((value: unknown) => typeof value === 'string' ? value : null),
  getAllKeysAsync: (): Promise<string[]> =>
    transact('readonly', (store) => store.getAllKeys()).then((keys) => keys.filter((key) => typeof key === 'string')),
  async setItemAsync(key: string, value: string) {
    await transact('readwrite', (store) => store.put(value, key));
  },
  async removeItemAsync(key: string) {
    await transact('readwrite', (store) => store.delete(key));
  },
};

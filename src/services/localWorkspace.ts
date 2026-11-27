import type { Child } from '@/types';
import type { StoredMeal } from './familyData';

interface Workspace {
  children: Child[];
  meals: StoredMeal[];
}

let database: Promise<IDBDatabase> | undefined;

function openWorkspace() {
  if (!database) {
    database = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('healthkidz-workspace', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('family');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        database = undefined;
        reject(request.error);
      };
    });
  }
  return database;
}

// Keep cascades and meal/ingredient edits in the same IndexedDB transaction,
// including when two tabs are open on the same family.
export async function accessWorkspace<T>(mode: IDBTransactionMode, action: (family: Workspace) => T) {
  const db = await openWorkspace();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction('family', mode);
    const store = tx.objectStore('family');
    const read = store.get('current');
    let result: T;
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(tx.error ?? new Error('The workspace could not be saved.'));
    read.onsuccess = () => {
      try {
        const family: Workspace = read.result ?? { children: [], meals: [] };
        result = action(family);
        if (mode === 'readwrite') store.put(family, 'current');
      } catch (error) {
        tx.abort();
        reject(error);
      }
    };
  });
}

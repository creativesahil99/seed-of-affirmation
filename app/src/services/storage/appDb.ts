import { openDB, type IDBPDatabase } from 'idb';

export const APP_DB_NAME = 'seed-of-affirmation-db';
export const APP_DB_VERSION = 2;
export const APP_STATE_STORE = 'appState';
export const SYNC_OUTBOX_STORE = 'syncOutbox';

let dbPromise: Promise<IDBPDatabase> | null = null;

export function canUseIndexedDB(): boolean {
  return typeof indexedDB !== 'undefined';
}

export function getAppDb(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(APP_DB_NAME, APP_DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(APP_STATE_STORE)) {
          db.createObjectStore(APP_STATE_STORE);
        }
        if (!db.objectStoreNames.contains(SYNC_OUTBOX_STORE)) {
          db.createObjectStore(SYNC_OUTBOX_STORE, { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

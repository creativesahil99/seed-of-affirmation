import { openDB, type IDBPDatabase } from 'idb';
import {
  createFreshState,
  LEGACY_STORAGE_KEY,
  parseAndMigrateState,
} from '../../domain/migration';
import type { AppStateV2 } from '../../domain/types';

const DB_NAME = 'seed-of-affirmation-db';
const DB_VERSION = 1;
const STORE_NAME = 'appState';
const STATE_RECORD_KEY = 'current';
export const FALLBACK_STORAGE_KEY = 'seed-affirmation-v2';

export interface LoadStateResult {
  state: AppStateV2;
  migratedFromLegacy: boolean;
  storageWarning: string | null;
}

export interface SaveStateResult {
  ok: boolean;
  warning?: string;
}

let dbPromise: Promise<IDBPDatabase> | null = null;

function canUseIndexedDB(): boolean {
  return typeof indexedDB !== 'undefined';
}

function getDb(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      },
    });
  }
  return dbPromise;
}

function readLocalStorageJson(key: string): unknown | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function writeLocalStorageJson(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export async function loadPersistedState(allowDevOffset: boolean): Promise<LoadStateResult> {
  let rawV2: unknown | null = null;
  let storageWarning: string | null = null;

  if (canUseIndexedDB()) {
    try {
      const db = await getDb();
      rawV2 = (await db.get(STORE_NAME, STATE_RECORD_KEY)) ?? null;
    } catch {
      storageWarning = 'IndexedDB is unavailable; using browser storage fallback.';
    }
  }

  if (!rawV2) {
    rawV2 = readLocalStorageJson(FALLBACK_STORAGE_KEY);
  }

  if (rawV2) {
    const migrated = parseAndMigrateState(rawV2, { allowDevOffset });
    if (migrated.ok) {
      return {
        state: migrated.state,
        migratedFromLegacy: false,
        storageWarning,
      };
    }
    return {
      state: createFreshState(),
      migratedFromLegacy: false,
      storageWarning: 'Saved local data could not be validated. Started with a fresh garden.',
    };
  }

  // One-time read-only migration from prototype localStorage key (`seed-mvp-v1`)
  const legacyRaw = readLocalStorageJson(LEGACY_STORAGE_KEY);
  if (legacyRaw) {
    const migrated = parseAndMigrateState(legacyRaw, { allowDevOffset });
    if (migrated.ok) {
      await savePersistedState(migrated.state);
      return {
        state: migrated.state,
        migratedFromLegacy: true,
        storageWarning,
      };
    }
  }

  return {
    state: createFreshState(),
    migratedFromLegacy: false,
    storageWarning,
  };
}

export async function savePersistedState(state: AppStateV2): Promise<SaveStateResult> {
  let idbSaved = false;
  if (canUseIndexedDB()) {
    try {
      const db = await getDb();
      await db.put(STORE_NAME, state, STATE_RECORD_KEY);
      idbSaved = true;
    } catch {
      idbSaved = false;
    }
  }

  const lsSaved = writeLocalStorageJson(FALLBACK_STORAGE_KEY, state);

  if (!idbSaved && !lsSaved) {
    return {
      ok: false,
      warning: 'Browser storage is unavailable. Progress may not survive a reload.',
    };
  }
  return { ok: true };
}

import { clampLandIndex, GARDEN_CAPACITY_PER_LAND } from '../../domain/garden';
import type { AppStateV2, DailySession, IntentionKey, PlantRecord } from '../../domain/types';
import { canUseIndexedDB, getAppDb, SYNC_OUTBOX_STORE } from '../storage/appDb';

const OUTBOX_FALLBACK_KEY = 'seed-affirmation-outbox-v1';

export type OutboxOperation =
  | {
      id: string; // deterministic: `ritual:YYYY-MM-DD`
      type: 'complete_ritual';
      createdAtIso: string;
      payload: {
        localDate: string;
        timezone: string;
        intention: IntentionKey;
        reps: 5 | 25;
        practiceOnly: boolean;
      };
    }
  | {
      id: string; // deterministic: `prefs`
      type: 'sync_prefs';
      createdAtIso: string;
      payload: {
        displayName: string | null;
        intention: IntentionKey;
        reminder: string;
        motion: boolean;
        sound: boolean;
        lighting: 'auto' | 'morning' | 'night';
        land: number;
        watered: string | null;
        timezone: string;
      };
    }
  | {
      id: string; // deterministic: `guest-import`
      type: 'import_guest';
      createdAtIso: string;
      payload: {
        displayName: string | null;
        timezone: string;
        sessions: Array<{
          localDate: string;
          intention: IntentionKey;
          reps: number;
          hasPlant: boolean;
        }>;
      };
    };

function readFallbackOutbox(): OutboxOperation[] {
  try {
    const raw = window.localStorage.getItem(OUTBOX_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as OutboxOperation[]) : [];
  } catch {
    return [];
  }
}

function writeFallbackOutbox(items: OutboxOperation[]): void {
  try {
    window.localStorage.setItem(OUTBOX_FALLBACK_KEY, JSON.stringify(items));
  } catch {
    // Ignore fallback storage errors
  }
}

/**
 * Enqueues an idempotent offline sync operation keyed by its deterministic `id`.
 * Repeated enqueues for the same `id` overwrite in place rather than duplicating.
 */
export async function enqueueOutboxOp(op: OutboxOperation): Promise<void> {
  if (canUseIndexedDB()) {
    try {
      const db = await getAppDb();
      await db.put(SYNC_OUTBOX_STORE, op);
    } catch {
      // Fallback below
    }
  }
  const current = readFallbackOutbox().filter((item) => item.id !== op.id);
  current.push(op);
  writeFallbackOutbox(current);
}

export async function listOutboxOps(): Promise<OutboxOperation[]> {
  if (canUseIndexedDB()) {
    try {
      const db = await getAppDb();
      const all = (await db.getAll(SYNC_OUTBOX_STORE)) as OutboxOperation[];
      if (all.length > 0) {
        return all.sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));
      }
    } catch {
      // Fallback below
    }
  }
  return readFallbackOutbox().sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));
}

export async function removeOutboxOp(id: string): Promise<void> {
  if (canUseIndexedDB()) {
    try {
      const db = await getAppDb();
      await db.delete(SYNC_OUTBOX_STORE, id);
    } catch {
      // Fallback below
    }
  }
  writeFallbackOutbox(readFallbackOutbox().filter((item) => item.id !== id));
}

export async function clearOutbox(): Promise<void> {
  if (canUseIndexedDB()) {
    try {
      const db = await getAppDb();
      await db.clear(SYNC_OUTBOX_STORE);
    } catch {
      // Fallback below
    }
  }
  writeFallbackOutbox([]);
}

export interface CloudAccountSnapshot {
  displayName: string | null;
  watered: string | null;
  timezone: string;
  capacity: number;
  sessions: Record<string, DailySession>;
  plants: PlantRecord[];
  reminder?: string;
  lighting?: 'auto' | 'morning' | 'night';
  motion?: boolean;
  sound?: boolean;
}

/**
 * Pure, safe offline reconciliation between local state and server-authoritative cloud state.
 * Rules:
 * - Server-authoritative capacity and cloud sessions win on same-date conflicts.
 * - Earned plants are NEVER deleted; local unsynced sessions/plants not yet in cloud are preserved
 *   while pending outbox items flush.
 */
export function reconcileLocalAndCloudState(
  local: AppStateV2,
  cloud: CloudAccountSnapshot,
  pendingRitualDates: ReadonlySet<string> = new Set()
): AppStateV2 {
  const mergedSessions: Record<string, DailySession> = { ...cloud.sessions };

  // Preserve any locally completed sessions still waiting in the offline outbox
  for (const [dateKey, localSession] of Object.entries(local.sessions)) {
    if (!mergedSessions[dateKey] && pendingRitualDates.has(dateKey)) {
      mergedSessions[dateKey] = localSession;
    }
  }

  const plantById = new Map<string, PlantRecord>();
  for (const cloudPlant of cloud.plants) {
    plantById.set(cloudPlant.id, cloudPlant);
  }
  for (const localPlant of local.plants) {
    if (!plantById.has(localPlant.id) && pendingRitualDates.has(localPlant.date)) {
      plantById.set(localPlant.id, localPlant);
    }
  }

  const mergedPlants = Array.from(plantById.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  const authoritativeCapacity = Math.max(
    GARDEN_CAPACITY_PER_LAND,
    cloud.capacity,
    Math.ceil(Math.max(1, mergedPlants.length) / GARDEN_CAPACITY_PER_LAND) *
      GARDEN_CAPACITY_PER_LAND
  );

  const latestWatered =
    local.watered && cloud.watered
      ? local.watered > cloud.watered
        ? local.watered
        : cloud.watered
      : (cloud.watered ?? local.watered);

  return {
    ...local,
    started: local.started || mergedPlants.length > 0 || Object.keys(mergedSessions).length > 0,
    profile: cloud.displayName
      ? { name: cloud.displayName }
      : local.profile,
    sessions: mergedSessions,
    plants: mergedPlants,
    capacity: authoritativeCapacity,
    watered: latestWatered,
    reminder: cloud.reminder ?? local.reminder,
    lighting: cloud.lighting ?? local.lighting,
    motion: cloud.motion ?? local.motion,
    sound: cloud.sound ?? local.sound,
    land: clampLandIndex(local.land, authoritativeCapacity),
    timezone: local.timezone || cloud.timezone,
  };
}

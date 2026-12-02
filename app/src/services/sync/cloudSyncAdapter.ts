import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import type { AppStateV2, DailySession, IntentionKey, PlantRecord } from '../../domain/types';
import { getFirebaseServices } from '../firebase/config';
import type { CloudAccountSnapshot, OutboxOperation } from './outbox';

export interface CloudSyncAdapter {
  readonly enabled: boolean;
  executeOutboxOp(uid: string, op: OutboxOperation): Promise<void>;
  fetchAccountSnapshot(uid: string): Promise<CloudAccountSnapshot>;
  exportAccountData(): Promise<unknown>;
  deleteAccountData(): Promise<void>;
}

export function createNoopCloudSyncAdapter(): CloudSyncAdapter {
  return {
    enabled: false,
    async executeOutboxOp() {
      // No-op when Firebase is not configured
    },
    async fetchAccountSnapshot() {
      throw new Error('Cloud sync is not configured yet.');
    },
    async exportAccountData() {
      throw new Error('Cloud sync is not configured yet.');
    },
    async deleteAccountData() {
      throw new Error('Cloud sync is not configured yet.');
    },
  };
}

export function createFirebaseCloudSyncAdapter(): CloudSyncAdapter {
  const services = getFirebaseServices();
  if (!services) {
    return createNoopCloudSyncAdapter();
  }
  const { db, functions } = services;

  const callCompleteRitual = httpsCallable(functions, 'completeDailyRitual');
  const callImportGuest = httpsCallable(functions, 'importGuestProgress');
  const callExportAccount = httpsCallable(functions, 'exportAccountData');
  const callDeleteAccount = httpsCallable(functions, 'deleteAccountData');

  return {
    enabled: true,
    async executeOutboxOp(uid, op) {
      if (op.type === 'complete_ritual') {
        await callCompleteRitual({
          ...op.payload,
          clientEventId: op.id,
        });
        return;
      }

      if (op.type === 'import_guest') {
        await callImportGuest(op.payload);
        return;
      }

      if (op.type === 'sync_prefs') {
        await setDoc(
          doc(db, 'users', uid),
          {
            schemaVersion: 2,
            displayName: op.payload.displayName,
            intention: op.payload.intention,
            reminder: op.payload.reminder,
            motion: op.payload.motion,
            sound: op.payload.sound,
            lighting: op.payload.lighting,
            land: op.payload.land,
            watered: op.payload.watered,
            timezone: op.payload.timezone,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      }
    },

    async fetchAccountSnapshot(uid) {
      const userRef = doc(db, 'users', uid);
      const [userSnap, sessionsSnap, plantsSnap, entitlementsSnap] = await Promise.all([
        getDoc(userRef),
        getDocs(collection(db, 'users', uid, 'dailySessions')),
        getDocs(collection(db, 'users', uid, 'plants')),
        getDocs(collection(db, 'users', uid, 'entitlements')),
      ]);

      const userData = (userSnap.exists() ? userSnap.data() : {}) as Partial<{
        displayName: string | null;
        watered: string | null;
        timezone: string;
        reminder: string;
        lighting: 'auto' | 'morning' | 'night';
        motion: boolean;
        sound: boolean;
      }>;

      const sessions: Record<string, DailySession> = {};
      for (const sDoc of sessionsSnap.docs) {
        const raw = sDoc.data() as {
          localDate?: string;
          intention: IntentionKey;
          plant: string | null;
          reps: number;
          timezone?: string;
        };
        const dateKey = raw.localDate ?? sDoc.id;
        sessions[dateKey] = {
          intention: raw.intention,
          plant: raw.plant ?? null,
          reps: raw.reps ?? 25,
          timezone: raw.timezone,
        };
      }

      const plants: PlantRecord[] = plantsSnap.docs.map((pDoc) => {
        const raw = pDoc.data() as {
          id?: string;
          date: string;
          species: number;
          intention: IntentionKey;
        };
        return {
          id: raw.id ?? pDoc.id,
          date: raw.date,
          species: raw.species,
          intention: raw.intention,
        };
      });

      const activePlots = entitlementsSnap.docs.filter((eDoc) => {
        const e = eDoc.data() as { type?: string; status?: string };
        return e.type === 'garden_plot_30' && e.status === 'active';
      }).length;

      return {
        displayName: userData.displayName ?? null,
        watered: userData.watered ?? null,
        timezone: userData.timezone ?? 'UTC',
        capacity: 30 + activePlots * 30,
        sessions,
        plants,
        reminder: userData.reminder,
        lighting: userData.lighting,
        motion: userData.motion,
        sound: userData.sound,
      };
    },

    async exportAccountData() {
      const response = await callExportAccount();
      return response.data;
    },

    async deleteAccountData() {
      await callDeleteAccount();
    },
  };
}

export function buildGuestImportPayload(state: AppStateV2): OutboxOperation {
  return {
    id: 'guest-import',
    type: 'import_guest',
    createdAtIso: new Date().toISOString(),
    payload: {
      displayName: state.profile?.name ?? null,
      timezone: state.timezone,
      sessions: Object.entries(state.sessions).map(([localDate, session]) => ({
        localDate,
        intention: session.intention,
        reps: session.reps,
        hasPlant: Boolean(session.plant),
      })),
    },
  };
}

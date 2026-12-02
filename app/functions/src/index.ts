import * as admin from 'firebase-admin';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import {
  executeCompleteDailyRitual,
  executeDeleteAccountData,
  executeExportAccountData,
  executeImportGuestProgress,
  type CloudEntitlementDoc,
  type CloudIntention,
  type CloudPlantDoc,
  type CloudSessionDoc,
  type CloudTransactionStore,
  type CloudUserProfile,
} from './domain/rewardTransaction.js';

admin.initializeApp();
const db = admin.firestore();

function createFirestoreTransactionStore(tx: admin.firestore.Transaction): CloudTransactionStore {
  const userRef = (uid: string) => db.collection('users').doc(uid);

  return {
    async getProfile(uid) {
      const snap = await tx.get(userRef(uid));
      return snap.exists ? (snap.data() as CloudUserProfile) : null;
    },
    async setProfile(uid, profile) {
      tx.set(userRef(uid), profile, { merge: true });
    },
    async getSession(uid, localDate) {
      const snap = await tx.get(userRef(uid).collection('dailySessions').doc(localDate));
      return snap.exists ? (snap.data() as CloudSessionDoc) : null;
    },
    async setSession(uid, session) {
      tx.set(userRef(uid).collection('dailySessions').doc(session.localDate), session);
    },
    async listSessions(uid) {
      const snap = await tx.get(userRef(uid).collection('dailySessions'));
      return snap.docs.map((d) => d.data() as CloudSessionDoc);
    },
    async listPlants(uid) {
      const snap = await tx.get(userRef(uid).collection('plants'));
      return snap.docs.map((d) => d.data() as CloudPlantDoc);
    },
    async setPlant(uid, plant) {
      tx.set(userRef(uid).collection('plants').doc(plant.id), plant);
    },
    async listEntitlements(uid) {
      const snap = await tx.get(userRef(uid).collection('entitlements'));
      return snap.docs.map((d) => d.data() as CloudEntitlementDoc);
    },
    async deleteAllUserData(uid) {
      const ref = userRef(uid);
      const subcollections = ['dailySessions', 'plants', 'gardens', 'entitlements'];
      for (const name of subcollections) {
        const snap = await ref.collection(name).get();
        for (const doc of snap.docs) {
          tx.delete(doc.ref);
        }
      }
      tx.delete(ref);
    },
  };
}

function requireAuth(request: { auth?: { uid: string; token?: { firebase?: { sign_in_provider?: string } } } }) {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', 'Authentication is required.');
  }
  const provider = request.auth.token?.firebase?.sign_in_provider;
  return {
    uid: request.auth.uid,
    isAnonymous: provider === 'anonymous',
  };
}

export const completeDailyRitual = onCall({ maxInstances: 10 }, async (request) => {
  const { uid, isAnonymous } = requireAuth(request);
  const payload = request.data as {
    localDate: string;
    timezone: string;
    intention: CloudIntention;
    reps: number;
    practiceOnly?: boolean;
    clientEventId?: string;
  };

  try {
    return await db.runTransaction((tx) =>
      executeCompleteDailyRitual(createFirestoreTransactionStore(tx), {
        uid,
        isAnonymous,
        localDate: String(payload?.localDate ?? ''),
        timezone: String(payload?.timezone ?? 'UTC'),
        intention: payload?.intention,
        reps: Number(payload?.reps ?? 0),
        practiceOnly: Boolean(payload?.practiceOnly),
        clientEventId: String(payload?.clientEventId ?? `ritual:${payload?.localDate ?? ''}`),
      })
    );
  } catch (err) {
    throw new HttpsError('invalid-argument', err instanceof Error ? err.message : 'Invalid ritual payload');
  }
});

export const importGuestProgress = onCall({ maxInstances: 10 }, async (request) => {
  const { uid, isAnonymous } = requireAuth(request);
  const payload = request.data as {
    displayName?: string | null;
    timezone?: string;
    sessions?: Array<{
      localDate: string;
      intention: CloudIntention;
      reps: number;
      hasPlant: boolean;
    }>;
  };

  return db.runTransaction((tx) =>
    executeImportGuestProgress(createFirestoreTransactionStore(tx), {
      uid,
      isAnonymous,
      displayName: payload?.displayName ?? null,
      timezone: String(payload?.timezone ?? 'UTC'),
      sessions: Array.isArray(payload?.sessions) ? payload.sessions : [],
    })
  );
});

export const exportAccountData = onCall({ maxInstances: 10 }, async (request) => {
  const { uid } = requireAuth(request);
  return db.runTransaction((tx) =>
    executeExportAccountData(createFirestoreTransactionStore(tx), uid)
  );
});

export const deleteAccountData = onCall({ maxInstances: 10 }, async (request) => {
  const { uid } = requireAuth(request);
  await db.runTransaction((tx) =>
    executeDeleteAccountData(createFirestoreTransactionStore(tx), uid)
  );
  await admin.auth().deleteUser(uid);
  return { deleted: true };
});

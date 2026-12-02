import * as admin from 'firebase-admin';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import {
  createDisabledAiProvider,
  executeGenerateDailyAffirmations,
  type AiUsageDoc,
  type AiUsageStore,
} from './domain/aiAffirmations.js';
import {
  executeRestoreEntitlements,
  executeVerifyExpansionPurchase,
} from './domain/billingEntitlements.js';
import {
  executeCompleteDailyRitual,
  executeDeleteAccountData,
  executeExportAccountData,
  executeImportGuestProgress,
  isValidLocalDateKey,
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
    async getEntitlement(uid, entitlementId) {
      const snap = await tx.get(userRef(uid).collection('entitlements').doc(entitlementId));
      return snap.exists ? (snap.data() as CloudEntitlementDoc) : null;
    },
    async setEntitlement(uid, entitlement) {
      tx.set(userRef(uid).collection('entitlements').doc(entitlement.id), entitlement);
    },
    async deleteAllUserData(uid) {
      const ref = userRef(uid);
      const subcollections = ['dailySessions', 'plants', 'gardens', 'entitlements', 'aiUsage'];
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

function createFirestoreAiUsageStore(tx: admin.firestore.Transaction): AiUsageStore {
  const usageRef = (uid: string, localDate: string) =>
    db.collection('users').doc(uid).collection('aiUsage').doc(localDate);

  return {
    async getUsage(uid, localDate) {
      const snap = await tx.get(usageRef(uid, localDate));
      return snap.exists ? (snap.data() as AiUsageDoc) : null;
    },
    async incrementUsage(uid, localDate, nowIso) {
      const snap = await tx.get(usageRef(uid, localDate));
      const prev = snap.exists ? (snap.data() as AiUsageDoc).count : 0;
      const next: AiUsageDoc = {
        localDate,
        count: prev + 1,
        updatedAtIso: nowIso,
      };
      tx.set(usageRef(uid, localDate), next);
      return next;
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

export const generateDailyAffirmations = onCall({ maxInstances: 10 }, async (request) => {
  const { uid } = requireAuth(request);
  const payload = request.data as {
    localDate?: string;
    intention: CloudIntention;
    focusNote?: string;
  };
  const localDate = String(payload?.localDate ?? '');
  if (!isValidLocalDateKey(localDate)) {
    throw new HttpsError('invalid-argument', 'A valid localDate (YYYY-MM-DD) is required.');
  }

  // Paid LLM provider remains strictly disabled until explicitly enabled & approved via env/secrets.
  const provider = createDisabledAiProvider();

  try {
    return await db.runTransaction((tx) =>
      executeGenerateDailyAffirmations(createFirestoreAiUsageStore(tx), provider, {
        uid,
        localDate,
        intention: payload?.intention,
        focusNote: typeof payload?.focusNote === 'string' ? payload.focusNote : '',
      })
    );
  } catch (err) {
    throw new HttpsError(
      'invalid-argument',
      err instanceof Error ? err.message : 'Unable to generate affirmations.'
    );
  }
});

export const verifyExpansionPurchase = onCall({ maxInstances: 10 }, async (request) => {
  const { uid, isAnonymous } = requireAuth(request);
  const payload = request.data as {
    provider?: string;
    sku?: string;
    transactionId?: string;
    receiptOrToken?: string;
  };
  const liveBillingEnabled = process.env.LIVE_BILLING_ENABLED === 'true';

  try {
    return await db.runTransaction((tx) =>
      executeVerifyExpansionPurchase(createFirestoreTransactionStore(tx), {
        uid,
        isAnonymous,
        provider: String(payload?.provider ?? ''),
        sku: String(payload?.sku ?? ''),
        transactionId: String(payload?.transactionId ?? ''),
        receiptOrToken:
          typeof payload?.receiptOrToken === 'string' ? payload.receiptOrToken : undefined,
        liveBillingEnabled,
      })
    );
  } catch (err) {
    throw new HttpsError(
      'invalid-argument',
      err instanceof Error ? err.message : 'Unable to verify expansion purchase.'
    );
  }
});

export const restoreEntitlements = onCall({ maxInstances: 10 }, async (request) => {
  const { uid, isAnonymous } = requireAuth(request);
  return db.runTransaction((tx) =>
    executeRestoreEntitlements(createFirestoreTransactionStore(tx), uid, isAnonymous)
  );
});

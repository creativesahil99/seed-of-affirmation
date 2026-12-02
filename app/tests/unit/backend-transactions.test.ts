import { describe, expect, it } from 'vitest';
import {
  computeAuthoritativeCapacity,
  executeCompleteDailyRitual,
  executeDeleteAccountData,
  executeExportAccountData,
  executeImportGuestProgress,
  isLocalDateWithinServerWindow,
  type CloudEntitlementDoc,
  type CloudPlantDoc,
  type CloudSessionDoc,
  type CloudTransactionStore,
  type CloudUserProfile,
} from '../../functions/src/domain/rewardTransaction';

function createInMemoryCloudStore() {
  const profiles = new Map<string, CloudUserProfile>();
  const sessions = new Map<string, Map<string, CloudSessionDoc>>();
  const plants = new Map<string, Map<string, CloudPlantDoc>>();
  const entitlements = new Map<string, CloudEntitlementDoc[]>();

  const store: CloudTransactionStore = {
    async getProfile(uid) {
      return profiles.get(uid) ?? null;
    },
    async setProfile(uid, profile) {
      profiles.set(uid, profile);
    },
    async getSession(uid, localDate) {
      return sessions.get(uid)?.get(localDate) ?? null;
    },
    async setSession(uid, session) {
      if (!sessions.has(uid)) sessions.set(uid, new Map());
      sessions.get(uid)!.set(session.localDate, session);
    },
    async listSessions(uid) {
      return Array.from(sessions.get(uid)?.values() ?? []);
    },
    async listPlants(uid) {
      return Array.from(plants.get(uid)?.values() ?? []);
    },
    async setPlant(uid, plant) {
      if (!plants.has(uid)) plants.set(uid, new Map());
      plants.get(uid)!.set(plant.id, plant);
    },
    async listEntitlements(uid) {
      return entitlements.get(uid) ?? [];
    },
    async deleteAllUserData(uid) {
      profiles.delete(uid);
      sessions.delete(uid);
      plants.delete(uid);
      entitlements.delete(uid);
    },
  };

  return {
    store,
    grantEntitlement(uid: string, doc: CloudEntitlementDoc) {
      const current = entitlements.get(uid) ?? [];
      entitlements.set(uid, [...current, doc]);
    },
  };
}

describe('Phase 04 server-authoritative Cloud Functions transaction core', () => {
  it('enforces valid timezone local date window (-1..+1 days from server UTC)', () => {
    const serverNow = new Date('2026-12-02T12:00:00Z');
    expect(isLocalDateWithinServerWindow('2026-12-01', serverNow)).toBe(true);
    expect(isLocalDateWithinServerWindow('2026-12-02', serverNow)).toBe(true);
    expect(isLocalDateWithinServerWindow('2026-12-03', serverNow)).toBe(true);
    expect(isLocalDateWithinServerWindow('2026-11-30', serverNow)).toBe(false);
    expect(isLocalDateWithinServerWindow('2026-12-04', serverNow)).toBe(false);
    expect(isLocalDateWithinServerWindow('2026-02-30', serverNow)).toBe(false);
  });

  it('prevents duplicate collectibles across devices/retries and enforces guest 1-plant limit', async () => {
    const { store } = createInMemoryCloudStore();
    const serverNow = new Date('2026-12-02T10:00:00Z');

    // Day 1: anonymous guest earns first plant free
    const first = await executeCompleteDailyRitual(store, {
      uid: 'u1',
      isAnonymous: true,
      localDate: '2026-12-02',
      timezone: 'Asia/Kathmandu',
      intention: 'Self-love',
      reps: 25,
      practiceOnly: false,
      clientEventId: 'device-a:2026-12-02',
      serverNowUtc: serverNow,
    });
    expect(first.status).toBe('awarded');
    expect(first.totalPlants).toBe(1);

    // Duplicate retry from second device on same local date -> idempotent, zero extra plant
    const duplicate = await executeCompleteDailyRitual(store, {
      uid: 'u1',
      isAnonymous: true,
      localDate: '2026-12-02',
      timezone: 'Asia/Kathmandu',
      intention: 'Gratitude',
      reps: 25,
      practiceOnly: false,
      clientEventId: 'device-b:2026-12-02',
      serverNowUtc: serverNow,
    });
    expect(duplicate.status).toBe('already_completed');
    expect(duplicate.totalPlants).toBe(1);

    // Day 2 while still anonymous -> free practice recorded, no 2nd plant awarded until linked
    const day2Guest = await executeCompleteDailyRitual(store, {
      uid: 'u1',
      isAnonymous: true,
      localDate: '2026-12-03',
      timezone: 'Asia/Kathmandu',
      intention: 'Confidence',
      reps: 25,
      practiceOnly: false,
      clientEventId: 'device-a:2026-12-03',
      serverNowUtc: new Date('2026-12-03T10:00:00Z'),
    });
    expect(day2Guest.status).toBe('practiced');
    expect(day2Guest.awardedPlant).toBeNull();
    expect(day2Guest.totalPlants).toBe(1);

    // Day 3 after linking account -> earns 2nd plant
    const day3Linked = await executeCompleteDailyRitual(store, {
      uid: 'u1',
      isAnonymous: false,
      localDate: '2026-12-04',
      timezone: 'Asia/Kathmandu',
      intention: 'Inner peace',
      reps: 25,
      practiceOnly: false,
      clientEventId: 'device-a:2026-12-04',
      serverNowUtc: new Date('2026-12-04T10:00:00Z'),
    });
    expect(day3Linked.status).toBe('awarded');
    expect(day3Linked.totalPlants).toBe(2);
  });

  it('computes authoritative capacity from active server entitlements and permits free practice when full', async () => {
    const { store, grantEntitlement } = createInMemoryCloudStore();

    expect(
      computeAuthoritativeCapacity([
        {
          id: 'e1',
          type: 'garden_plot_30',
          status: 'active',
          provider: 'test',
          transactionId: 'tx1',
          grantedAtIso: '2026-12-01T00:00:00Z',
        },
        {
          id: 'e2',
          type: 'garden_plot_30',
          status: 'revoked',
          provider: 'test',
          transactionId: 'tx2',
          grantedAtIso: '2026-12-01T00:00:00Z',
        },
      ])
    ).toBe(60);

    // Pre-fill 30 plants on free plot
    for (let i = 0; i < 30; i += 1) {
      const date = `2026-10-${String(i + 1).padStart(2, '0')}`;
      await store.setPlant('u2', {
        id: `p-${date}`,
        date,
        species: i,
        intention: 'Self-love',
        gardenIndex: 0,
        slotIndex: i,
        plantedAtIso: '2026-10-01T00:00:00Z',
      });
    }

    // Full garden -> free practice allowed, no extra plant minted
    const fullPractice = await executeCompleteDailyRitual(store, {
      uid: 'u2',
      isAnonymous: false,
      localDate: '2026-12-02',
      timezone: 'UTC',
      intention: 'Gratitude',
      reps: 25,
      practiceOnly: false,
      clientEventId: 'ritual:2026-12-02',
      serverNowUtc: new Date('2026-12-02T12:00:00Z'),
    });
    expect(fullPractice.status).toBe('practiced');
    expect(fullPractice.totalPlants).toBe(30);
    expect(fullPractice.authoritativeCapacity).toBe(30);

    // Grant active server entitlement -> next day unlocks Garden 02 (slot 0, gardenIndex 1)
    grantEntitlement('u2', {
      id: 'ent-1',
      type: 'garden_plot_30',
      status: 'active',
      provider: 'sandbox',
      transactionId: 'tx-100',
      grantedAtIso: '2026-12-02T15:00:00Z',
    });

    const expandedDay = await executeCompleteDailyRitual(store, {
      uid: 'u2',
      isAnonymous: false,
      localDate: '2026-12-03',
      timezone: 'UTC',
      intention: 'Personal growth',
      reps: 25,
      practiceOnly: false,
      clientEventId: 'ritual:2026-12-03',
      serverNowUtc: new Date('2026-12-03T12:00:00Z'),
    });
    expect(expandedDay.status).toBe('awarded');
    expect(expandedDay.totalPlants).toBe(31);
    expect(expandedDay.awardedPlant?.gardenIndex).toBe(1);
    expect(expandedDay.awardedPlant?.slotIndex).toBe(0);
  });

  it('merges guest progress safely on account collision and supports full export + deletion', async () => {
    const { store } = createInMemoryCloudStore();

    // Existing cloud account already has Dec 01 plant
    await executeCompleteDailyRitual(store, {
      uid: 'existing-user',
      isAnonymous: false,
      localDate: '2026-12-01',
      timezone: 'UTC',
      intention: 'Self-love',
      reps: 25,
      practiceOnly: false,
      clientEventId: 'ritual:2026-12-01',
      serverNowUtc: new Date('2026-12-01T12:00:00Z'),
    });

    // Guest brings overlapping Dec 01 + new Dec 02 plant
    const merge = await executeImportGuestProgress(store, {
      uid: 'existing-user',
      isAnonymous: false,
      displayName: 'Nadia',
      timezone: 'UTC',
      sessions: [
        { localDate: '2026-12-01', intention: 'Confidence', reps: 25, hasPlant: true },
        { localDate: '2026-12-02', intention: 'Gratitude', reps: 25, hasPlant: true },
      ],
      serverNowUtc: new Date('2026-12-02T12:00:00Z'),
    });

    expect(merge.importedSessions).toBe(1); // Dec 01 skipped, Dec 02 merged
    expect(merge.importedPlants).toBe(1);
    expect(merge.totalPlants).toBe(2);

    const exported = await executeExportAccountData(store, 'existing-user');
    expect(exported.plants).toHaveLength(2);
    expect(exported.sessions).toHaveLength(2);

    await executeDeleteAccountData(store, 'existing-user');
    const afterDelete = await executeExportAccountData(store, 'existing-user');
    expect(afterDelete.profile).toBeNull();
    expect(afterDelete.plants).toHaveLength(0);
    expect(afterDelete.sessions).toHaveLength(0);
  });
});

export type CloudIntention =
  | 'Self-love'
  | 'Confidence'
  | 'Gratitude'
  | 'Inner peace'
  | 'Personal growth';

export const VALID_INTENTIONS: readonly CloudIntention[] = [
  'Self-love',
  'Confidence',
  'Gratitude',
  'Inner peace',
  'Personal growth',
] as const;

export const BASE_GARDEN_CAPACITY = 30;
export const PLOT_EXPANSION_SIZE = 30;

export interface CloudUserProfile {
  schemaVersion: 2;
  displayName: string | null;
  isAnonymous: boolean;
  watered: string | null;
  timezone: string;
  capacity: number;
  started: boolean;
  updatedAtIso: string;
}

export interface CloudSessionDoc {
  localDate: string;
  timezone: string;
  intention: CloudIntention;
  reps: 5 | 25;
  plant: string | null;
  mode: 'collectible' | 'practice';
  clientEventId: string;
  completedAtIso: string;
}

export interface CloudPlantDoc {
  id: string;
  date: string;
  species: number;
  intention: CloudIntention;
  gardenIndex: number;
  slotIndex: number;
  plantedAtIso: string;
}

export interface CloudEntitlementDoc {
  id: string;
  type: 'garden_plot_30' | 'custom_affirmations';
  status: 'active' | 'revoked';
  provider: string;
  transactionId: string;
  grantedAtIso: string;
  sku?: string;
  amountCents?: number;
  currency?: string;
  mode?: 'sandbox' | 'live';
}

export interface CloudTransactionStore {
  getProfile(uid: string): Promise<CloudUserProfile | null>;
  setProfile(uid: string, profile: CloudUserProfile): Promise<void>;
  getSession(uid: string, localDate: string): Promise<CloudSessionDoc | null>;
  setSession(uid: string, session: CloudSessionDoc): Promise<void>;
  listSessions(uid: string): Promise<CloudSessionDoc[]>;
  listPlants(uid: string): Promise<CloudPlantDoc[]>;
  setPlant(uid: string, plant: CloudPlantDoc): Promise<void>;
  listEntitlements(uid: string): Promise<CloudEntitlementDoc[]>;
  getEntitlement?(uid: string, entitlementId: string): Promise<CloudEntitlementDoc | null>;
  setEntitlement?(uid: string, entitlement: CloudEntitlementDoc): Promise<void>;
  deleteAllUserData(uid: string): Promise<void>;
}

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidLocalDateKey(dateKey: string): boolean {
  if (!DATE_KEY_RE.test(dateKey)) return false;
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/**
 * Validates that a client-supplied local date (`YYYY-MM-DD`) is plausible against server UTC.
 * Global timezones span UTC-12 to UTC+14, so any legitimate user's local calendar date
 * is always within [-1, +1] calendar days of the server UTC date.
 */
export function isLocalDateWithinServerWindow(localDate: string, serverNowUtc: Date): boolean {
  if (!isValidLocalDateKey(localDate)) return false;
  const [y, m, d] = localDate.split('-').map(Number);
  const clientMidnightUtcMs = Date.UTC(y, m - 1, d);
  const serverMidnightUtcMs = Date.UTC(
    serverNowUtc.getUTCFullYear(),
    serverNowUtc.getUTCMonth(),
    serverNowUtc.getUTCDate()
  );
  const diffDays = Math.round((clientMidnightUtcMs - serverMidnightUtcMs) / 86_400_000);
  return diffDays >= -1 && diffDays <= 1;
}

export function computeAuthoritativeCapacity(entitlements: readonly CloudEntitlementDoc[]): number {
  const activePlots = entitlements.filter(
    (e) => e.type === 'garden_plot_30' && e.status === 'active'
  ).length;
  return BASE_GARDEN_CAPACITY + activePlots * PLOT_EXPANSION_SIZE;
}

export interface CompleteRitualInput {
  uid: string;
  isAnonymous: boolean;
  localDate: string;
  timezone: string;
  intention: CloudIntention;
  reps: number;
  practiceOnly: boolean;
  clientEventId: string;
  serverNowUtc?: Date;
}

export interface CompleteRitualResult {
  status: 'awarded' | 'practiced' | 'already_completed';
  session: CloudSessionDoc;
  awardedPlant: CloudPlantDoc | null;
  totalPlants: number;
  authoritativeCapacity: number;
}

/**
 * Server-authoritative, atomic, idempotent daily ritual completion.
 * Prevents duplicate collectibles across devices/retries, validates local date bounds,
 * enforces guest first-plant rule and server-verified garden capacity, and permits free practice when full.
 */
export async function executeCompleteDailyRitual(
  store: CloudTransactionStore,
  input: CompleteRitualInput
): Promise<CompleteRitualResult> {
  const now = input.serverNowUtc ?? new Date();
  if (!isLocalDateWithinServerWindow(input.localDate, now)) {
    throw new Error('OUT_OF_WINDOW_DATE: Local date is outside the valid timezone window.');
  }
  if (input.reps !== 5 && input.reps !== 25) {
    throw new Error('INVALID_REPS: Daily ritual requires 5 completed repetitions.');
  }
  if (!(VALID_INTENTIONS as readonly string[]).includes(input.intention)) {
    throw new Error('INVALID_INTENTION: Unsupported affirmation intention.');
  }

  const [existingSession, plants, entitlements, existingProfile] = await Promise.all([
    store.getSession(input.uid, input.localDate),
    store.listPlants(input.uid),
    store.listEntitlements(input.uid),
    store.getProfile(input.uid),
  ]);

  const authoritativeCapacity = computeAuthoritativeCapacity(entitlements);

  if (existingSession) {
    // Idempotent return: never mint a second plant on the same local date
    const existingPlant = existingSession.plant
      ? (plants.find((p) => p.id === existingSession.plant) ?? null)
      : null;
    return {
      status: 'already_completed',
      session: existingSession,
      awardedPlant: existingPlant,
      totalPlants: plants.length,
      authoritativeCapacity,
    };
  }

  const canAwardCollectible =
    !input.practiceOnly &&
    plants.length < authoritativeCapacity &&
    (plants.length === 0 || !input.isAnonymous);

  let awardedPlant: CloudPlantDoc | null = null;
  let totalPlants = plants.length;

  if (canAwardCollectible) {
    const nextIndex = plants.length;
    awardedPlant = {
      id: `p-${input.localDate}`,
      date: input.localDate,
      species: nextIndex,
      intention: input.intention,
      gardenIndex: Math.floor(nextIndex / BASE_GARDEN_CAPACITY),
      slotIndex: nextIndex % BASE_GARDEN_CAPACITY,
      plantedAtIso: now.toISOString(),
    };
    await store.setPlant(input.uid, awardedPlant);
    totalPlants += 1;
  }

  const session: CloudSessionDoc = {
    localDate: input.localDate,
    timezone: input.timezone || 'UTC',
    intention: input.intention,
    reps: input.reps === 25 ? 25 : 5,
    plant: awardedPlant ? awardedPlant.id : null,
    mode: awardedPlant ? 'collectible' : 'practice',
    clientEventId: input.clientEventId,
    completedAtIso: now.toISOString(),
  };
  await store.setSession(input.uid, session);

  const nextProfile: CloudUserProfile = {
    schemaVersion: 2,
    displayName: existingProfile?.displayName ?? null,
    isAnonymous: input.isAnonymous,
    watered: input.localDate,
    timezone: input.timezone || existingProfile?.timezone || 'UTC',
    capacity: authoritativeCapacity,
    started: true,
    updatedAtIso: now.toISOString(),
  };
  await store.setProfile(input.uid, nextProfile);

  return {
    status: awardedPlant ? 'awarded' : 'practiced',
    session,
    awardedPlant,
    totalPlants,
    authoritativeCapacity,
  };
}

export interface GuestImportInput {
  uid: string;
  isAnonymous: boolean;
  displayName?: string | null;
  timezone: string;
  sessions: Array<{
    localDate: string;
    intention: CloudIntention;
    reps: number;
    hasPlant: boolean;
  }>;
  serverNowUtc?: Date;
}

export interface GuestImportResult {
  importedSessions: number;
  importedPlants: number;
  totalPlants: number;
  authoritativeCapacity: number;
}

/**
 * Safely merges guest progress into an authenticated account (including existing-provider
 * collision recovery). Preserves every existing cloud plant and never duplicates local dates.
 */
export async function executeImportGuestProgress(
  store: CloudTransactionStore,
  input: GuestImportInput
): Promise<GuestImportResult> {
  const now = input.serverNowUtc ?? new Date();
  const [existingSessions, existingPlants, entitlements, existingProfile] = await Promise.all([
    store.listSessions(input.uid),
    store.listPlants(input.uid),
    store.listEntitlements(input.uid),
    store.getProfile(input.uid),
  ]);

  const authoritativeCapacity = computeAuthoritativeCapacity(entitlements);
  const existingDateSet = new Set(existingSessions.map((s) => s.localDate));
  const existingPlantDateSet = new Set(existingPlants.map((p) => p.date));

  let plantCount = existingPlants.length;
  let importedSessions = 0;
  let importedPlants = 0;

  const sortedIncoming = [...input.sessions]
    .filter((s) => isValidLocalDateKey(s.localDate) && (s.reps === 5 || s.reps === 25))
    .sort((a, b) => a.localDate.localeCompare(b.localDate));

  for (const item of sortedIncoming) {
    if (existingDateSet.has(item.localDate)) continue;
    if (!(VALID_INTENTIONS as readonly string[]).includes(item.intention)) continue;

    let awardedPlantId: string | null = null;
    if (
      item.hasPlant &&
      !existingPlantDateSet.has(item.localDate) &&
      plantCount < authoritativeCapacity &&
      (plantCount === 0 || !input.isAnonymous)
    ) {
      const plant: CloudPlantDoc = {
        id: `p-${item.localDate}`,
        date: item.localDate,
        species: plantCount,
        intention: item.intention,
        gardenIndex: Math.floor(plantCount / BASE_GARDEN_CAPACITY),
        slotIndex: plantCount % BASE_GARDEN_CAPACITY,
        plantedAtIso: now.toISOString(),
      };
      await store.setPlant(input.uid, plant);
      awardedPlantId = plant.id;
      existingPlantDateSet.add(item.localDate);
      plantCount += 1;
      importedPlants += 1;
    }

    await store.setSession(input.uid, {
      localDate: item.localDate,
      timezone: input.timezone || 'UTC',
      intention: item.intention,
      reps: item.reps === 25 ? 25 : 5,
      plant: awardedPlantId,
      mode: awardedPlantId ? 'collectible' : 'practice',
      clientEventId: `guest-import:${item.localDate}`,
      completedAtIso: now.toISOString(),
    });
    existingDateSet.add(item.localDate);
    importedSessions += 1;
  }

  const latestDate = Array.from(existingDateSet).sort().at(-1) ?? existingProfile?.watered ?? null;
  await store.setProfile(input.uid, {
    schemaVersion: 2,
    displayName: existingProfile?.displayName ?? input.displayName ?? null,
    isAnonymous: input.isAnonymous,
    watered: latestDate,
    timezone: input.timezone || existingProfile?.timezone || 'UTC',
    capacity: authoritativeCapacity,
    started: existingProfile?.started || existingDateSet.size > 0,
    updatedAtIso: now.toISOString(),
  });

  return {
    importedSessions,
    importedPlants,
    totalPlants: plantCount,
    authoritativeCapacity,
  };
}

export async function executeExportAccountData(store: CloudTransactionStore, uid: string) {
  const [profile, sessions, plants, entitlements] = await Promise.all([
    store.getProfile(uid),
    store.listSessions(uid),
    store.listPlants(uid),
    store.listEntitlements(uid),
  ]);
  return {
    exportedAtIso: new Date().toISOString(),
    schemaVersion: 2,
    profile,
    sessions,
    plants,
    entitlements,
  };
}

export async function executeDeleteAccountData(
  store: CloudTransactionStore,
  uid: string
): Promise<{ deleted: true }> {
  await store.deleteAllUserData(uid);
  return { deleted: true };
}

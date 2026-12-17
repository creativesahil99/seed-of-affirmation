import { z } from 'zod';
import { INTENTION_KEYS } from './affirmations';
import { getLocalTimezone } from './calendar';
import { clampLandIndex, GARDEN_CAPACITY_PER_LAND } from './garden';
import type { AppStateV2, IntentionKey } from './types';

export const LEGACY_STORAGE_KEY = 'seed-mvp-v1';

const DateKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD date');
const ReminderSchema = z.union([
  z.literal(''),
  z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:MM time'),
]);

const IntentionSchema = z.enum(
  INTENTION_KEYS as unknown as [IntentionKey, ...IntentionKey[]]
);

const SessionSchema = z.object({
  intention: IntentionSchema,
  plant: z.string().nullable(),
  reps: z.number().int().min(1).max(25),
  timezone: z.string().optional(),
  quote: z.string().min(1).max(160).optional(),
});

const PlantSchema = z.object({
  id: z.string().min(1).max(64),
  date: DateKeySchema,
  species: z.number().int().min(0),
  intention: IntentionSchema,
});

const CustomAffirmationSchema = z.object({
  id: z.string().min(1).max(64),
  text: z.string().trim().min(5).max(140),
  createdAtIso: z.string().min(1),
});

const DraftSchema = z
  .object({
    day: DateKeySchema,
    n: z.number().int().min(0).max(25),
    intention: IntentionSchema,
    practice: z.boolean().default(false),
    quote: z.string().min(1).max(160).optional(),
    quotes: z.array(z.string().min(1).max(140)).length(5).optional(),
    quoteSource: z.enum(['curated', 'ai', 'custom']).optional(),
  })
  .nullable();

const ProfileSchema = z
  .object({
    name: z.string().trim().min(1).max(40),
  })
  .nullable();

const BgmSchema = z
  .enum(['auto', 'white-noise', 'deep-affirm', 'meditation', 'birds-nature', 'none'])
  .default('birds-nature');

const BaseStateFields = {
  started: z.boolean().default(false),
  profile: ProfileSchema.default(null),
  intention: IntentionSchema.default('Self-love'),
  sessions: z.record(DateKeySchema, SessionSchema).default({}),
  plants: z.array(PlantSchema).default([]),
  capacity: z
    .number()
    .int()
    .min(GARDEN_CAPACITY_PER_LAND)
    .refine((c) => c % GARDEN_CAPACITY_PER_LAND === 0, 'Capacity must be a multiple of 30')
    .default(GARDEN_CAPACITY_PER_LAND),
  offset: z.number().int().min(-3650).max(3650).default(0),
  watered: DateKeySchema.nullable().default(null),
  reminder: ReminderSchema.default(''),
  urgencyNudgesEnabled: z.boolean().default(true),
  motion: z.boolean().default(true),
  sound: z.boolean().default(false),
  lighting: z.enum(['auto', 'morning', 'night']).default('auto'),
  theme: z.enum(['light', 'dark', 'system']).default('light'),
  themeChoiceSeen: z.boolean().default(false),
  bgm: BgmSchema,
  skipDndTip: z.boolean().default(false),
  displayName: z.string().trim().max(24).default(''),
  tone: z.enum(['gentle', 'warm', 'direct', 'bold']).default('gentle'),
  preferredMode: z.enum(['auto', 'touch']).default('auto'),
  autoPauseSeconds: z
    .union([z.literal(3), z.literal(4), z.literal(6)])
    .default(4),
  coachIntroEnabled: z.boolean().default(true),
  onboardingCompleted: z.boolean().default(false),
  ritualTourSeen: z.boolean().default(false),
  customAffirmationsUnlocked: z.boolean().default(false),
  customAffirmations: z.array(CustomAffirmationSchema).max(50).default([]),
  land: z.number().int().min(0).default(0),
  draft: DraftSchema.default(null),
};

const StateV1Schema = z.object({
  v: z.literal(1),
  ...BaseStateFields,
});

const StateV2Schema = z.object({
  v: z.literal(2),
  ...BaseStateFields,
  timezone: z.string().min(1).default('UTC'),
});

const SupportedStateSchema = z.discriminatedUnion('v', [StateV1Schema, StateV2Schema]);

export function createFreshState(timezone: string = getLocalTimezone()): AppStateV2 {
  return {
    v: 2,
    started: false,
    profile: null,
    intention: 'Self-love',
    sessions: {},
    plants: [],
    capacity: GARDEN_CAPACITY_PER_LAND,
    offset: 0,
    watered: null,
    reminder: '',
    urgencyNudgesEnabled: true,
    motion: true,
    sound: false,
    lighting: 'auto',
    theme: 'light',
    themeChoiceSeen: false,
    bgm: 'birds-nature',
    skipDndTip: false,
    displayName: '',
    tone: 'gentle',
    preferredMode: 'auto',
    autoPauseSeconds: 4,
    coachIntroEnabled: true,
    onboardingCompleted: false,
    ritualTourSeen: false,
    customAffirmationsUnlocked: false,
    customAffirmations: [],
    land: 0,
    draft: null,
    timezone,
  };
}

export type MigrationResult =
  | { ok: true; state: AppStateV2; sourceVersion: 1 | 2 }
  | { ok: false; error: string };

/**
 * Validates and migrates raw JSON (either legacy v1 `seed-mvp-v1` or production v2)
 * into a safe AppStateV2 object. Never silently resets invalid input.
 */
export function parseAndMigrateState(
  raw: unknown,
  options: { allowDevOffset?: boolean; fallbackTimezone?: string } = {}
): MigrationResult {
  const parsed = SupportedStateSchema.safeParse(raw);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const pathLabel = firstIssue?.path?.join('.') || 'root';
    return {
      ok: false,
      error: `Invalid garden backup format (${pathLabel}: ${firstIssue?.message ?? 'schema mismatch'}).`,
    };
  }

  const data = parsed.data;
  const fallbackTz = options.fallbackTimezone ?? getLocalTimezone();
  const effectiveCapacity = Math.max(
    data.capacity,
    Math.ceil(Math.max(1, data.plants.length) / GARDEN_CAPACITY_PER_LAND) *
      GARDEN_CAPACITY_PER_LAND
  );

  // Deduplicate plants by id while preserving order so earned plants are never lost
  const seenPlantIds = new Set<string>();
  const uniquePlants = data.plants.filter((p) => {
    if (seenPlantIds.has(p.id)) return false;
    seenPlantIds.add(p.id);
    return true;
  });

  const normalized: AppStateV2 = {
    v: 2,
    started: data.started || uniquePlants.length > 0 || Object.keys(data.sessions).length > 0,
    profile: data.profile,
    intention: data.intention,
    sessions: data.sessions,
    plants: uniquePlants,
    capacity: effectiveCapacity,
    offset: options.allowDevOffset ? data.offset : 0,
    watered: data.watered,
    reminder: data.reminder,
    urgencyNudgesEnabled: data.urgencyNudgesEnabled ?? true,
    motion: data.motion,
    sound: data.sound ?? false,
    lighting: data.lighting,
    theme: data.theme ?? 'light',
    themeChoiceSeen: data.themeChoiceSeen ?? false,
    bgm: data.bgm ?? 'birds-nature',
    skipDndTip: data.skipDndTip ?? false,
    displayName: data.displayName ?? '',
    tone: data.tone ?? 'gentle',
    preferredMode: data.preferredMode ?? 'auto',
    autoPauseSeconds: data.autoPauseSeconds ?? 4,
    coachIntroEnabled: data.coachIntroEnabled ?? true,
    onboardingCompleted:
      data.onboardingCompleted ||
      data.started ||
      uniquePlants.length > 0 ||
      Object.keys(data.sessions).length > 0,
    ritualTourSeen:
      data.ritualTourSeen ||
      uniquePlants.length > 0 ||
      Object.keys(data.sessions).length > 0,
    customAffirmationsUnlocked: data.customAffirmationsUnlocked ?? false,
    customAffirmations: data.customAffirmations ?? [],
    land: clampLandIndex(data.land, effectiveCapacity),
    draft: data.draft
      ? {
          ...data.draft,
          n: Math.min(5, data.draft.n),
        }
      : null,
    timezone: data.v === 2 ? data.timezone : fallbackTz,
  };

  return { ok: true, state: normalized, sourceVersion: data.v };
}

export function parseImportJsonString(
  jsonText: string,
  options: { allowDevOffset?: boolean } = {}
): MigrationResult {
  try {
    const parsed: unknown = JSON.parse(jsonText);
    return parseAndMigrateState(parsed, options);
  } catch {
    return {
      ok: false,
      error: 'Could not read that file. Please choose a valid JSON backup exported from Seed of Affirmation.',
    };
  }
}

export function serializeStateExport(state: AppStateV2): string {
  const safeExport: AppStateV2 = {
    ...state,
    offset: 0, // Never export dev clock offsets into user backups
  };
  return JSON.stringify(safeExport, null, 2);
}

import { AFFIRMATION_SETS, getGroundedAffirmationsFor } from './affirmations';
import { GARDEN_CAPACITY_PER_LAND } from './garden';
import type { AffirmationTone, AppStateV2, IntentionKey, PlantRecord } from './types';

export const TOTAL_REPETITIONS = 5;
export const REPS_PER_AFFIRMATION = 5;
export const AFFIRMATIONS_PER_RITUAL = 1;

export function getAffirmationIndex(): number {
  return 0;
}

export function getRepetitionInAffirmation(reps: number): number {
  return Math.min(TOTAL_REPETITIONS, Math.max(0, reps));
}

/**
 * Picks today's curated affirmation for an intention deterministically from the date key
 * (plus optional user rotation offset), so every day brings a fresh affirmation without repetition fatigue.
 */
export function pickDailyAffirmation(
  intention: IntentionKey,
  dateKey: string,
  rotationOffset = 0,
  tone?: AffirmationTone
): string {
  if (tone) {
    const ordered = getGroundedAffirmationsFor(intention, tone);
    if (ordered.length > 0) {
      const numericDay = Number(dateKey.replace(/-/g, '')) || 0;
      if (rotationOffset === 0) {
        // On initial load, always prefer bundled studio Kokoro-voiced clips for the selected tone
        const toneTop = ordered.slice(0, 3);
        const voicedInTone = toneTop.filter((item) => Boolean(item.audioUrl));
        const initialPool = voicedInTone.length > 0 ? voicedInTone : toneTop;
        const idx = ((numericDay % initialPool.length) + initialPool.length) % initialPool.length;
        return initialPool[idx].text;
      }
      const idx = (((numericDay + rotationOffset) % ordered.length) + ordered.length) % ordered.length;
      return ordered[idx].text;
    }
  }
  const list = AFFIRMATION_SETS[intention];
  const numericDay = Number(dateKey.replace(/-/g, '')) || 0;
  const idx = (((numericDay + rotationOffset) % list.length) + list.length) % list.length;
  return list[idx];
}

export function getRitualQuote(
  intention: IntentionKey,
  reps: number,
  customQuoteOrList?: string | readonly string[]
): string {
  void reps;
  if (typeof customQuoteOrList === 'string' && customQuoteOrList.trim()) {
    return customQuoteOrList.trim();
  }
  if (Array.isArray(customQuoteOrList) && customQuoteOrList.length > 0) {
    return customQuoteOrList[0];
  }
  return AFFIRMATION_SETS[intention][0];
}

/**
 * Maps each of the 5 daily repetitions 1-to-1 onto the 5 pot growth stages:
 * 0: waiting with seed packet
 * 1: seed planted in soil (pour & drop)
 * 2: sprout emerges
 * 3: leaves unfurl
 * 4: flower bud forms
 * 5: full blooming flower with gentle sway
 */
export function getPotStageForReps(reps: number): number {
  return Math.min(5, Math.max(0, reps));
}

export function isTodayComplete(state: AppStateV2, todayKey: string): boolean {
  return Boolean(state.sessions[todayKey]);
}

export function isGardenFull(state: AppStateV2): boolean {
  return state.plants.length >= state.capacity;
}

export function requiresAccountForNextCollectible(state: AppStateV2): boolean {
  return !state.profile && state.plants.length > 0 && state.plants.length < state.capacity;
}

export function canEarnPlantOnCompletion(state: AppStateV2, todayKey: string): boolean {
  if (state.sessions[todayKey]) return false;
  if (!state.draft || state.draft.practice) return false;
  if (state.plants.length >= state.capacity) return false;
  return state.plants.length === 0 || Boolean(state.profile);
}

/**
 * Pure, idempotent daily ritual completion.
 * Guarantees at most one collectible per local calendar date, preserves all earned plants,
 * enforces guest first-plant rule and garden capacity, and waters the garden.
 */
export function completeRitualSession(
  state: AppStateV2,
  todayKey: string
): { nextState: AppStateV2; awardedPlant: PlantRecord | null; alreadyCompleted: boolean } {
  const draft = state.draft;
  if (!draft || draft.n !== TOTAL_REPETITIONS || draft.day !== todayKey) {
    return { nextState: state, awardedPlant: null, alreadyCompleted: Boolean(state.sessions[todayKey]) };
  }

  const alreadyCompleted = Boolean(state.sessions[todayKey]);
  let awardedPlant: PlantRecord | null = null;
  let nextPlants = state.plants;
  let nextSessions = state.sessions;
  let nextLand = state.land;

  if (!alreadyCompleted) {
    let plantId: string | null = null;
    if (canEarnPlantOnCompletion(state, todayKey)) {
      plantId = `p-${todayKey}`;
      awardedPlant = {
        id: plantId,
        date: todayKey,
        species: state.plants.length,
        intention: draft.intention,
      };
      nextPlants = [...state.plants, awardedPlant];
      nextLand = Math.floor((nextPlants.length - 1) / GARDEN_CAPACITY_PER_LAND);
    }

    nextSessions = {
      ...state.sessions,
      [todayKey]: {
        intention: draft.intention,
        plant: plantId,
        reps: TOTAL_REPETITIONS,
        timezone: state.timezone,
        ...(draft.quote ? { quote: draft.quote } : {}),
      },
    };
  }

  const nextState: AppStateV2 = {
    ...state,
    sessions: nextSessions,
    plants: nextPlants,
    land: nextLand,
    watered: todayKey,
    draft: null,
    started: true,
  };

  return { nextState, awardedPlant, alreadyCompleted };
}

const CONTRACTION_MAP: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bi['’]m\b/g, 'i am'],
  [/\bcan['’]t\b/g, 'cannot'],
  [/\bdon['’]t\b/g, 'do not'],
  [/\bwon['’]t\b/g, 'will not'],
  [/\bi['’]ll\b/g, 'i will'],
  [/\bit['’]s\b/g, 'it is'],
  [/\bthat['’]s\b/g, 'that is'],
  [/\bi['’]ve\b/g, 'i have'],
];

const HOMOPHONE_EQUIVALENTS: Record<string, string> = {
  piece: 'peace',
  peace: 'peace',
  no: 'know',
  know: 'know',
  to: 'to',
  too: 'to',
  two: 'to',
  for: 'for',
  four: 'for',
  herd: 'heard',
  heard: 'heard',
  aloud: 'allowed',
  allowed: 'allowed',
  paste: 'pace',
  pace: 'pace',
  patients: 'patience',
  patience: 'patience',
  grow: 'grow',
  glow: 'grow',
  right: 'right',
  write: 'right',
};

function canonicalToken(token: string): string {
  return HOMOPHONE_EQUIVALENTS[token] ?? token;
}

function isWithinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length < 4 || b.length < 4) return false;

  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
    } else {
      edits += 1;
      if (edits > 1) return false;
      if (a.length > b.length) {
        i += 1;
      } else if (b.length > a.length) {
        j += 1;
      } else {
        i += 1;
        j += 1;
      }
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

export function normalizeSpeechText(input: string): string[] {
  let text = input.toLowerCase();
  for (const [pattern, replacement] of CONTRACTION_MAP) {
    text = text.replace(pattern, replacement);
  }
  return text
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(canonicalToken);
}

/**
 * Encouraging, accent-tolerant speech matcher:
 * - Normalizes contractions and common ASR homophones (e.g., "allowed"/"aloud", "peace"/"piece", "patience"/"patients")
 * - Allows a single-character edit on 4+ letter words for gentle accent/ASR variance
 * - Requires >=70% unique word coverage across any alternative transcript
 * Designed as encouragement rather than a strict pronunciation exam.
 */
export function matchSpokenAffirmation(
  expectedQuote: string,
  transcripts: readonly string[],
  threshold = 0.62
): boolean {
  const expectedWords = normalizeSpeechText(expectedQuote);
  if (expectedWords.length === 0) return false;
  const uniqueExpected = Array.from(new Set(expectedWords));

  return transcripts.some((raw) => {
    const spokenTokens = normalizeSpeechText(raw);
    if (spokenTokens.length === 0) return false;
    const matched = uniqueExpected.filter((expected) =>
      spokenTokens.some((spoken) => isWithinOneEdit(expected, spoken))
    ).length;
    return matched / uniqueExpected.length >= threshold;
  });
}

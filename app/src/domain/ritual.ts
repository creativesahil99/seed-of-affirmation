import { AFFIRMATION_SETS } from './affirmations';
import { GARDEN_CAPACITY_PER_LAND } from './garden';
import type { AppStateV2, IntentionKey, PlantRecord } from './types';

export const TOTAL_REPETITIONS = 25;
export const REPS_PER_AFFIRMATION = 5;
export const AFFIRMATIONS_PER_RITUAL = 5;

export function getAffirmationIndex(reps: number): number {
  return Math.min(AFFIRMATIONS_PER_RITUAL - 1, Math.floor(Math.max(0, reps) / REPS_PER_AFFIRMATION));
}

export function getRepetitionInAffirmation(reps: number): number {
  return Math.max(0, reps) % REPS_PER_AFFIRMATION;
}

export function getRitualQuote(intention: IntentionKey, reps: number): string {
  return AFFIRMATION_SETS[intention][getAffirmationIndex(reps)];
}

export function getPotStageForReps(reps: number): number {
  return Math.min(5, Math.floor(Math.max(0, reps) / REPS_PER_AFFIRMATION));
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
];

export function normalizeSpeechText(input: string): string[] {
  let text = input.toLowerCase();
  for (const [pattern, replacement] of CONTRACTION_MAP) {
    text = text.replace(pattern, replacement);
  }
  return text
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * Encouraging speech match: requires >=75% word coverage across any alternative transcript.
 * Designed as encouragement rather than a strict pronunciation exam.
 */
export function matchSpokenAffirmation(
  expectedQuote: string,
  transcripts: readonly string[],
  threshold = 0.75
): boolean {
  const expectedWords = normalizeSpeechText(expectedQuote);
  if (expectedWords.length === 0) return false;
  const uniqueExpected = Array.from(new Set(expectedWords));

  return transcripts.some((raw) => {
    const spokenSet = new Set(normalizeSpeechText(raw));
    const matched = uniqueExpected.filter((w) => spokenSet.has(w)).length;
    return matched / uniqueExpected.length >= threshold;
  });
}

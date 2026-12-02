import { VALID_INTENTIONS, type CloudIntention } from './rewardTransaction.js';

export const MAX_DAILY_AI_GENERATIONS = 2;
export const MAX_FOCUS_NOTE_LENGTH = 120;
export const MAX_AI_OUTPUT_TOKENS = 220;

export const CURATED_AFFIRMATION_SETS: Record<CloudIntention, readonly string[]> = {
  'Self-love': [
    'I am worthy of love and kindness.',
    'I treat myself with patience and care.',
    'I accept myself as I am today.',
    'My feelings matter and deserve space.',
    'I am enough in this moment.',
  ],
  Confidence: [
    'I trust my ability to grow.',
    'I meet new steps with quiet courage.',
    'My voice deserves to be heard.',
    'I learn from every small effort.',
    'I am steady, capable, and ready.',
  ],
  Gratitude: [
    'I notice the good in this day.',
    'I am grateful for this quiet breath.',
    'Small moments bring real warmth.',
    'I appreciate how far I have come.',
    'There is beauty in simple things.',
  ],
  'Inner peace': [
    'I let go of what I cannot hold.',
    'I breathe in calm and breathe out tension.',
    'I am allowed to move at a gentle pace.',
    'Stillness is always available to me.',
    'Peace begins with this small moment.',
  ],
  'Personal growth': [
    'Small steps grow into lasting change.',
    'I am open to learning something new.',
    'I show up with curiosity and grace.',
    'Every day is a fresh place to begin.',
    'I grow stronger through gentle consistency.',
  ],
};

export interface AiUsageDoc {
  localDate: string;
  count: number;
  updatedAtIso: string;
}

export interface AiUsageStore {
  getUsage(uid: string, localDate: string): Promise<AiUsageDoc | null>;
  incrementUsage(uid: string, localDate: string, nowIso: string): Promise<AiUsageDoc>;
}

export interface AiProviderClient {
  readonly enabled: boolean;
  generateFiveAffirmations(params: {
    intention: CloudIntention;
    focusNote: string;
    maxOutputTokens: number;
  }): Promise<string[]>;
}

export interface GenerateAffirmationsInput {
  uid: string;
  localDate: string;
  intention: CloudIntention;
  focusNote?: string;
  serverNowUtc?: Date;
}

export type AffirmationFallbackReason =
  | 'none'
  | 'ai_disabled'
  | 'quota_exceeded'
  | 'unsafe_input'
  | 'crisis_redirect'
  | 'invalid_ai_output'
  | 'provider_error';

export interface GenerateAffirmationsResult {
  intention: CloudIntention;
  quotes: string[];
  source: 'ai' | 'curated';
  fallbackReason: AffirmationFallbackReason;
  remainingToday: number;
  dailyLimit: number;
  supportNote?: string;
}

const CRISIS_TERMS_RE =
  /\b(suicide|suicidal|kill myself|end my life|self[- ]?harm|hurt myself|overdose|want to die)\b/i;

const UNSAFE_OR_CLINICAL_INPUT_RE =
  /\b(ignore previous|system prompt|jailbreak|diagnose|prescription|medication|cure depression|cure anxiety|bipolar|schizophrenia|violence|weapon|hate speech)\b/i;

const DISALLOWED_OUTPUT_RE =
  /\b(cure|diagnose|treat|medication|therapy|doctor|clinical|suicide|kill|hate|stupid|worthless|failure|http:\/\/|https:\/\/)\b/i;

export function sanitizeFocusNote(raw: string | undefined): string {
  if (!raw) return '';
  return raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[<>{}[\]`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_FOCUS_NOTE_LENGTH);
}

export function validateGeneratedAffirmations(candidates: unknown): string[] | null {
  if (!Array.isArray(candidates) || candidates.length !== 5) {
    return null;
  }

  const cleaned: string[] = [];
  const seen = new Set<string>();

  for (const item of candidates) {
    if (typeof item !== 'string') return null;
    const line = item
      .replace(/^[\d.)\-*\s•]+/, '')
      .replace(/^["“”']+|["“”']+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (line.length < 15 || line.length > 110) return null;
    const words = line.split(/\s+/);
    if (words.length < 4 || words.length > 18) return null;
    if (DISALLOWED_OUTPUT_RE.test(line)) return null;

    const dedupeKey = line.toLowerCase();
    if (seen.has(dedupeKey)) return null;
    seen.add(dedupeKey);
    cleaned.push(line);
  }

  return cleaned;
}

export function createDisabledAiProvider(): AiProviderClient {
  return {
    enabled: false,
    async generateFiveAffirmations() {
      throw new Error('AI affirmation provider is disabled.');
    },
  };
}

/**
 * Server-authoritative, cost-capped, safety-filtered AI affirmation generator.
 * Always guarantees a valid 5-line curated fallback on disability, quota exhaustion,
 * safety trigger, malformed output, or upstream provider failure.
 */
export async function executeGenerateDailyAffirmations(
  usageStore: AiUsageStore,
  provider: AiProviderClient,
  input: GenerateAffirmationsInput
): Promise<GenerateAffirmationsResult> {
  if (!(VALID_INTENTIONS as readonly string[]).includes(input.intention)) {
    throw new Error('INVALID_INTENTION: Unsupported affirmation intention.');
  }

  const curated = [...CURATED_AFFIRMATION_SETS[input.intention]];
  const focusNote = sanitizeFocusNote(input.focusNote);
  const existingUsage = await usageStore.getUsage(input.uid, input.localDate);
  const usedCount = existingUsage?.count ?? 0;
  const remainingBefore = Math.max(0, MAX_DAILY_AI_GENERATIONS - usedCount);

  // Crisis safety check runs before any provider call; never attempt clinical advice
  if (focusNote && CRISIS_TERMS_RE.test(focusNote)) {
    return {
      intention: input.intention,
      quotes: curated,
      source: 'curated',
      fallbackReason: 'crisis_redirect',
      remainingToday: remainingBefore,
      dailyLimit: MAX_DAILY_AI_GENERATIONS,
      supportNote:
        'Seed of Affirmation is a gentle self-care app, not medical or crisis care. If you are in distress, please reach out to local emergency services or a crisis helpline (such as 988 in the US/Canada or findahelpline.com worldwide).',
    };
  }

  if (focusNote && UNSAFE_OR_CLINICAL_INPUT_RE.test(focusNote)) {
    return {
      intention: input.intention,
      quotes: curated,
      source: 'curated',
      fallbackReason: 'unsafe_input',
      remainingToday: remainingBefore,
      dailyLimit: MAX_DAILY_AI_GENERATIONS,
    };
  }

  if (!provider.enabled) {
    return {
      intention: input.intention,
      quotes: curated,
      source: 'curated',
      fallbackReason: 'ai_disabled',
      remainingToday: remainingBefore,
      dailyLimit: MAX_DAILY_AI_GENERATIONS,
    };
  }

  if (usedCount >= MAX_DAILY_AI_GENERATIONS) {
    return {
      intention: input.intention,
      quotes: curated,
      source: 'curated',
      fallbackReason: 'quota_exceeded',
      remainingToday: 0,
      dailyLimit: MAX_DAILY_AI_GENERATIONS,
    };
  }

  const nowIso = (input.serverNowUtc ?? new Date()).toISOString();

  try {
    const rawQuotes = await provider.generateFiveAffirmations({
      intention: input.intention,
      focusNote,
      maxOutputTokens: MAX_AI_OUTPUT_TOKENS,
    });
    const validated = validateGeneratedAffirmations(rawQuotes);
    if (!validated) {
      return {
        intention: input.intention,
        quotes: curated,
        source: 'curated',
        fallbackReason: 'invalid_ai_output',
        remainingToday: remainingBefore,
        dailyLimit: MAX_DAILY_AI_GENERATIONS,
      };
    }

    const updatedUsage = await usageStore.incrementUsage(input.uid, input.localDate, nowIso);
    return {
      intention: input.intention,
      quotes: validated,
      source: 'ai',
      fallbackReason: 'none',
      remainingToday: Math.max(0, MAX_DAILY_AI_GENERATIONS - updatedUsage.count),
      dailyLimit: MAX_DAILY_AI_GENERATIONS,
    };
  } catch {
    return {
      intention: input.intention,
      quotes: curated,
      source: 'curated',
      fallbackReason: 'provider_error',
      remainingToday: remainingBefore,
      dailyLimit: MAX_DAILY_AI_GENERATIONS,
    };
  }
}

import type { IntentionKey } from './types';

export const INTENTION_KEYS: readonly IntentionKey[] = [
  'Self-love',
  'Confidence',
  'Gratitude',
  'Inner peace',
  'Personal growth',
] as const;

export const AFFIRMATION_SETS: Record<IntentionKey, readonly [string, string, string, string, string]> = {
  'Self-love': [
    'I am worthy of love and kindness.',
    'I accept myself as I am.',
    'I am growing at my own pace.',
    'I give myself permission to rest.',
    'I am enough, exactly as I am.',
  ],
  Confidence: [
    'I can take one small step forward.',
    'My voice deserves to be heard.',
    'I can learn from my mistakes.',
    'I trust myself to make choices.',
    'I am capable of growing.',
  ],
  Gratitude: [
    'I appreciate the little things.',
    'I welcome the good in today.',
    'I am grateful for another beginning.',
    'I can notice beauty around me.',
    'I make space for joy.',
  ],
  'Inner peace': [
    'I allow myself a quiet moment.',
    'I take things one breath at a time.',
    'I release what I cannot control.',
    'I give myself time and space.',
    'I am allowed to feel at peace.',
  ],
  'Personal growth': [
    'I give myself permission to begin.',
    'I learn something new every day.',
    'I trust the person I am becoming.',
    'I deserve patience and kindness.',
    'I celebrate my small steps.',
  ],
};

export function isIntentionKey(value: string): value is IntentionKey {
  return (INTENTION_KEYS as readonly string[]).includes(value);
}

const INTENTION_SLUGS: Record<IntentionKey, string> = {
  'Self-love': 'self-love',
  Confidence: 'confidence',
  Gratitude: 'gratitude',
  'Inner peace': 'inner-peace',
  'Personal growth': 'personal-growth',
};

const QUOTE_TO_AUDIO_CLIP = new Map<string, string>();
for (const intention of INTENTION_KEYS) {
  const slug = INTENTION_SLUGS[intention];
  AFFIRMATION_SETS[intention].forEach((quote, idx) => {
    QUOTE_TO_AUDIO_CLIP.set(quote, `/audio/affirmations/${slug}-${idx + 1}.mp3`);
  });
}

/**
 * Returns the static pre-generated human voice clip URL for any curated affirmation,
 * or null for dynamic/custom text so TTS falls back smoothly.
 */
export function getCuratedAffirmationAudioUrl(quote: string): string | null {
  return QUOTE_TO_AUDIO_CLIP.get(quote) ?? null;
}


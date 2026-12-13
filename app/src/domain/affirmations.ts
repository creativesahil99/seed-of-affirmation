import type { AffirmationTone, IntentionKey } from './types';

export const INTENTION_KEYS: readonly IntentionKey[] = [
  'Self-love',
  'Confidence',
  'Gratitude',
  'Inner peace',
  'Personal growth',
] as const;

export interface ToneOption {
  id: AffirmationTone;
  title: string;
  description: string;
}

export const AFFIRMATION_TONES: readonly ToneOption[] = [
  {
    id: 'gentle',
    title: 'Gentle & Grounding',
    description: 'Soft, patient phrasing for quiet, low-pressure moments.',
  },
  {
    id: 'warm',
    title: 'Warm & Encouraging',
    description: 'Supportive, steady warmth you can carry into your day.',
  },
  {
    id: 'direct',
    title: 'Short & Direct',
    description: 'Crisp, memorable lines that are effortless to repeat in mind.',
  },
  {
    id: 'bold',
    title: 'Confident & Bold',
    description: 'Clear, grounded self-belief without hype or pressure.',
  },
] as const;

/**
 * Original 25 curated affirmations backed 1:1 by pre-generated Apache-2.0 Kokoro AI voice MP3s
 * at `/audio/affirmations/{slug}-{1..5}.mp3`. Preserved verbatim for audio parity.
 */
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

export interface GroundedAffirmation {
  text: string;
  intention: IntentionKey;
  tone: AffirmationTone;
  tradition: string;
  audioUrl: string | null;
}

const INTENTION_SLUGS: Record<IntentionKey, string> = {
  'Self-love': 'self-love',
  Confidence: 'confidence',
  Gratitude: 'gratitude',
  'Inner peace': 'inner-peace',
  'Personal growth': 'personal-growth',
};

/**
 * Extended 35 grounded affirmations (7 per intention) also backed 1:1 by pre-generated
 * Apache-2.0 Kokoro-82M `af_heart` MP3s at `/audio/affirmations/{slug}-{6..12}.mp3`.
 * Together with AFFIRMATION_SETS (1..5), all 60/60 built-in affirmations share the exact same voice.
 */
const EXTENDED_AUDIO_SETS: Record<IntentionKey, readonly string[]> = {
  'Self-love': [
    'I can offer myself the same patience I give someone I care about.',
    'I speak to myself with honesty and warmth today.',
    'My worth does not depend on getting everything perfect.',
    'Kindness toward myself starts right now.',
    'I choose to be a steady ally to myself.',
    'I honor my boundaries without guilt or apology.',
    'I stand firmly in my own dignity today.',
  ],
  Confidence: [
    'I do not need every answer to begin calmly.',
    'I have navigated hard days before, and I can meet today.',
    'Preparedness and patience build steady confidence in me.',
    'One clear step is enough for now.',
    'I am steady, capable, and present.',
    'I bring thoughtful clarity wherever I show up today.',
    'I meet uncertainty with calm resolve.',
  ],
  Gratitude: [
    'Even an ordinary day holds small moments worth noticing.',
    'I thank the quiet efforts that brought me this far.',
    'I celebrate the good I see in myself and others.',
    'There is something good within this hour.',
    'I pause to notice what is already enough.',
    'I choose to lead today with a thankful, open heart.',
    'I value what is in my hands right now.',
  ],
  'Inner peace': [
    'In this single breath, I have enough steadiness to begin.',
    'I can slow my pace without losing my way.',
    'I carry calm clarity into whatever today brings.',
    'Slow breath. Clear mind. Calm step.',
    'Peace begins with what I choose to let go.',
    'I place my energy in what is mine to shape, and gently release the rest.',
    'Outside noise does not decide my inner steadiness.',
  ],
  'Personal growth': [
    'Small, honest steps are still real movement forward.',
    'Curiosity helps me grow more than criticism ever could.',
    'Today is a fresh chance to practice who I want to be.',
    'Consistency matters more than intensity.',
    'Every practice plants a stronger root.',
    'I stay committed to steady progress over perfection.',
    'I turn daily reflection into lasting quiet strength.',
  ],
};

const QUOTE_TO_AUDIO_CLIP = new Map<string, string>();
for (const intention of INTENTION_KEYS) {
  const slug = INTENTION_SLUGS[intention];
  AFFIRMATION_SETS[intention].forEach((quote, idx) => {
    QUOTE_TO_AUDIO_CLIP.set(quote, `/audio/affirmations/${slug}-${idx + 1}.mp3`);
  });
  EXTENDED_AUDIO_SETS[intention].forEach((quote, idx) => {
    QUOTE_TO_AUDIO_CLIP.set(quote, `/audio/affirmations/${slug}-${idx + 6}.mp3`);
  });
}

function entry(
  intention: IntentionKey,
  tone: AffirmationTone,
  tradition: string,
  text: string
): GroundedAffirmation {
  return {
    text,
    intention,
    tone,
    tradition,
    audioUrl: QUOTE_TO_AUDIO_CLIP.get(text) ?? null,
  };
}

/**
 * 60 evidence-informed, grounded "bridge" affirmations (12 per intention across all 4 tones),
 * rooted in self-compassion, Stoic grounding, mindful presence, gratitude, and growth-mindset
 * traditions — strictly non-medical daily reflection.
 */
export const GROUNDED_AFFIRMATION_LIBRARY: readonly GroundedAffirmation[] = [
  // Self-love (12)
  entry('Self-love', 'gentle', 'Self-compassion practice', 'I give myself permission to rest.'),
  entry('Self-love', 'gentle', 'Self-compassion practice', 'I am growing at my own pace.'),
  entry('Self-love', 'gentle', 'Self-compassion practice', 'I can offer myself the same patience I give someone I care about.'),
  entry('Self-love', 'warm', 'Self-affirmation practice', 'I am worthy of love and kindness.'),
  entry('Self-love', 'warm', 'Self-compassion practice', 'I speak to myself with honesty and warmth today.'),
  entry('Self-love', 'warm', 'Mindful self-care', 'My worth does not depend on getting everything perfect.'),
  entry('Self-love', 'direct', 'Self-acceptance practice', 'I accept myself as I am.'),
  entry('Self-love', 'direct', 'Self-compassion practice', 'Kindness toward myself starts right now.'),
  entry('Self-love', 'direct', 'Self-compassion practice', 'I choose to be a steady ally to myself.'),
  entry('Self-love', 'bold', 'Self-affirmation practice', 'I am enough, exactly as I am.'),
  entry('Self-love', 'bold', 'Self-respect practice', 'I honor my boundaries without guilt or apology.'),
  entry('Self-love', 'bold', 'Self-affirmation practice', 'I stand firmly in my own dignity today.'),

  // Confidence (12)
  entry('Confidence', 'gentle', 'Growth mindset', 'I can take one small step forward.'),
  entry('Confidence', 'gentle', 'Self-compassion practice', 'I can learn from my mistakes.'),
  entry('Confidence', 'gentle', 'Quiet courage practice', 'I do not need every answer to begin calmly.'),
  entry('Confidence', 'warm', 'Growth mindset', 'I am capable of growing.'),
  entry('Confidence', 'warm', 'Self-efficacy reflection', 'I have navigated hard days before, and I can meet today.'),
  entry('Confidence', 'warm', 'Stoic grounding', 'Preparedness and patience build steady confidence in me.'),
  entry('Confidence', 'direct', 'Self-trust practice', 'I trust myself to make choices.'),
  entry('Confidence', 'direct', 'Quiet courage practice', 'One clear step is enough for now.'),
  entry('Confidence', 'direct', 'Self-efficacy reflection', 'I am steady, capable, and present.'),
  entry('Confidence', 'bold', 'Self-affirmation practice', 'My voice deserves to be heard.'),
  entry('Confidence', 'bold', 'Quiet courage practice', 'I bring thoughtful clarity wherever I show up today.'),
  entry('Confidence', 'bold', 'Stoic grounding', 'I meet uncertainty with calm resolve.'),

  // Gratitude (12)
  entry('Gratitude', 'gentle', 'Mindful gratitude', 'I appreciate the little things.'),
  entry('Gratitude', 'gentle', 'Mindful presence', 'I can notice beauty around me.'),
  entry('Gratitude', 'gentle', 'Mindful gratitude', 'Even an ordinary day holds small moments worth noticing.'),
  entry('Gratitude', 'warm', 'Gratitude practice', 'I am grateful for another beginning.'),
  entry('Gratitude', 'warm', 'Mindful gratitude', 'I thank the quiet efforts that brought me this far.'),
  entry('Gratitude', 'warm', 'Gratitude practice', 'I celebrate the good I see in myself and others.'),
  entry('Gratitude', 'direct', 'Gratitude practice', 'I make space for joy.'),
  entry('Gratitude', 'direct', 'Mindful presence', 'There is something good within this hour.'),
  entry('Gratitude', 'direct', 'Gratitude practice', 'I pause to notice what is already enough.'),
  entry('Gratitude', 'bold', 'Gratitude practice', 'I welcome the good in today.'),
  entry('Gratitude', 'bold', 'Gratitude practice', 'I choose to lead today with a thankful, open heart.'),
  entry('Gratitude', 'bold', 'Stoic gratitude', 'I value what is in my hands right now.'),

  // Inner peace (12)
  entry('Inner peace', 'gentle', 'Mindful presence', 'I allow myself a quiet moment.'),
  entry('Inner peace', 'gentle', 'Mindful presence', 'I take things one breath at a time.'),
  entry('Inner peace', 'gentle', 'Mindful presence', 'In this single breath, I have enough steadiness to begin.'),
  entry('Inner peace', 'warm', 'Mindful self-care', 'I give myself time and space.'),
  entry('Inner peace', 'warm', 'Stoic grounding', 'I can slow my pace without losing my way.'),
  entry('Inner peace', 'warm', 'Mindful presence', 'I carry calm clarity into whatever today brings.'),
  entry('Inner peace', 'direct', 'Self-compassion practice', 'I am allowed to feel at peace.'),
  entry('Inner peace', 'direct', 'Mindful presence', 'Slow breath. Clear mind. Calm step.'),
  entry('Inner peace', 'direct', 'Stoic grounding', 'Peace begins with what I choose to let go.'),
  entry('Inner peace', 'bold', 'Stoic grounding', 'I release what I cannot control.'),
  entry('Inner peace', 'bold', 'Stoic grounding', 'I place my energy in what is mine to shape, and gently release the rest.'),
  entry('Inner peace', 'bold', 'Stoic grounding', 'Outside noise does not decide my inner steadiness.'),

  // Personal growth (12)
  entry('Personal growth', 'gentle', 'Growth mindset', 'I deserve patience and kindness.'),
  entry('Personal growth', 'gentle', 'Self-compassion practice', 'I give myself permission to begin.'),
  entry('Personal growth', 'gentle', 'Growth mindset', 'Small, honest steps are still real movement forward.'),
  entry('Personal growth', 'warm', 'Growth mindset', 'I celebrate my small steps.'),
  entry('Personal growth', 'warm', 'Reflective practice', 'Curiosity helps me grow more than criticism ever could.'),
  entry('Personal growth', 'warm', 'Stoic grounding', 'Today is a fresh chance to practice who I want to be.'),
  entry('Personal growth', 'direct', 'Growth mindset', 'I learn something new every day.'),
  entry('Personal growth', 'direct', 'Habit building', 'Consistency matters more than intensity.'),
  entry('Personal growth', 'direct', 'Growth mindset', 'Every practice plants a stronger root.'),
  entry('Personal growth', 'bold', 'Growth mindset', 'I trust the person I am becoming.'),
  entry('Personal growth', 'bold', 'Growth mindset', 'I stay committed to steady progress over perfection.'),
  entry('Personal growth', 'bold', 'Reflective practice', 'I turn daily reflection into lasting quiet strength.'),
];

const QUOTE_TO_ORIGIN = new Map<string, string>();
for (const item of GROUNDED_AFFIRMATION_LIBRARY) {
  if (!QUOTE_TO_ORIGIN.has(item.text)) {
    QUOTE_TO_ORIGIN.set(item.text, item.tradition);
  }
}

export function isIntentionKey(value: string): value is IntentionKey {
  return (INTENTION_KEYS as readonly string[]).includes(value);
}

/**
 * Returns the static pre-generated human Kokoro AI voice clip URL for any of the
 * 25 bundled curated affirmations, or null so device/browser TTS handles extended or custom lines.
 */
export function getCuratedAffirmationAudioUrl(quote: string): string | null {
  return QUOTE_TO_AUDIO_CLIP.get(quote) ?? null;
}

/**
 * Returns the subtle non-medical origin/tradition note (e.g. "Stoic grounding")
 * for any curated grounded affirmation, or null for custom/AI text.
 */
export function getAffirmationOrigin(quote: string): string | null {
  return QUOTE_TO_ORIGIN.get(quote) ?? null;
}

/**
 * Returns grounded affirmations for an intention, prioritized by the user's preferred tone
 * and placing bundled Kokoro-voiced clips first within matching tones so first-time users
 * experience the calm pre-recorded AI voice right away.
 */
export function getGroundedAffirmationsFor(
  intention: IntentionKey,
  tone: AffirmationTone = 'gentle'
): GroundedAffirmation[] {
  const forIntention = GROUNDED_AFFIRMATION_LIBRARY.filter((a) => a.intention === intention);
  const exactTone = forIntention.filter((a) => a.tone === tone);
  const otherTones = forIntention.filter((a) => a.tone !== tone);

  const sortVoicedFirst = (list: GroundedAffirmation[]) =>
    [...list].sort((a, b) => Number(Boolean(b.audioUrl)) - Number(Boolean(a.audioUrl)));

  return [...sortVoicedFirst(exactTone), ...sortVoicedFirst(otherTones)];
}

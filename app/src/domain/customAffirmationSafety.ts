export interface AffirmationSafetyResult {
  allowed: boolean;
  reason?: 'profanity' | 'crisis';
  title?: string;
  message?: string;
}

/**
 * Exact whole-word profanity, slurs, and explicit vulgarity stems (English + common Hinglish)
 * matched strictly on word boundaries after de-obfuscation so benign words like
 * "compassion", "class", "hello", "grass", "assess", or "passionate" are never flagged.
 */
const PROFANITY_EXACT_WORDS = new Set([
  // English profanity & vulgarity
  'fuck',
  'fucker',
  'fuckers',
  'fucking',
  'fucked',
  'fucks',
  'motherfucker',
  'motherfucking',
  'mf',
  'wtf',
  'stfu',
  'shit',
  'shitty',
  'shitting',
  'bullshit',
  'dipshit',
  'horseshit',
  'bitch',
  'bitches',
  'bitching',
  'bitchy',
  'bastard',
  'bastards',
  'asshole',
  'assholes',
  'dumbass',
  'jackass',
  'smartass',
  'badass',
  'dick',
  'dicks',
  'dickhead',
  'cock',
  'cocks',
  'pussy',
  'pussies',
  'cunt',
  'cunts',
  'whore',
  'whores',
  'slut',
  'sluts',
  'slutty',
  'twat',
  'wanker',
  'prick',
  'pricks',
  'bollocks',
  'piss',
  'pissed',
  'pissing',
  'crap',
  'crappy',
  'damn',
  'damned',
  'goddamn',
  'hell',
  'douche',
  'douchebag',
  'scumbag',
  'jerkoff',
  'jackoff',
  'blowjob',
  'handjob',
  'porn',
  'porno',
  'boobs',
  'tits',
  'titties',
  'nude',
  'nudes',
  'orgasm',
  'rape',
  'rapist',
  // Hate speech / slurs
  'nigger',
  'nigga',
  'faggot',
  'fag',
  'retard',
  'retarded',
  'kike',
  'spic',
  'chink',
  'tranny',
  // Common Hindi / Hinglish profanity
  'chutiya',
  'chutiye',
  'chutiyapa',
  'chut',
  'choot',
  'madarchod',
  'maderchod',
  'behenchod',
  'bhenchod',
  'bhosdike',
  'bhosdi',
  'bhosda',
  'bsdk',
  'gandu',
  'gaandu',
  'gaand',
  'harami',
  'haramkhor',
  'kamina',
  'kamine',
  'kaminey',
  'kutta',
  'kutte',
  'kutiya',
  'randi',
  'lavda',
  'lauda',
  'loda',
  'lund',
  'tatti',
  'ullu',
  'saala',
  'saale',
  'bc',
  'mc',
]);

/**
 * High-confidence substring stems that only appear inside explicit profanity/slurs
 * (safe against Scunthorpe false positives).
 */
const PROFANITY_SUBSTRING_PATTERNS: RegExp[] = [
  /f+u+c+k+/i,
  /f[\W_]*u[\W_]*c[\W_]*k/i,
  /\bs[\W_]*h[\W_]*[i1!|][\W_]*t+\b/i,
  /\bb[\W_]*[i1!|][\W_]*t[\W_]*c[\W_]*h/i,
  /\ba[\W_]*s[\W_]*s[\W_]*h[\W_]*o[\W_]*l[\W_]*e/i,
  /\bc[\W_]*u[\W_]*n[\W_]*t\b/i,
  /m+a+d+a*e*r+c+h+o+d+/i,
  /b+h*e+h*e*n+c+h+o+d+/i,
  /b+h+o+s+d+/i,
  /c+h+u+t+i+y+/i,
  /\bf[*@#$%^&]+c?k/i,
  /\bfu[*@#$%^&]+k/i,
  /\bs[*@#$%^&]+t\b/i,
  /\bsh[*@#$%^&]+t\b/i,
  /\bb[*@#$%^&]+t?ch/i,
  /\bbi[*@#$%^&]+ch/i,
  /\ba[*@#$%^&]{2,}hole/i,
];

const CRISIS_PATTERNS: RegExp[] = [
  /\b(kill\s+myself|end\s+my\s+life|want\s+to\s+die|commit\s+suicide|suicid(e|al)|self[-\s]?harm|hurt\s+myself|cut\s+myself)\b/i,
];

function deobfuscateToken(raw: string): string {
  // Map common leetspeak substitutions & collapse elongated repeats (e.g. "fuuuuck" -> "fuck", "sh1t" -> "shit")
  const leet = raw
    .toLowerCase()
    .replace(/[@4]/g, 'a')
    .replace(/[3]/g, 'e')
    .replace(/[1!|]/g, 'i')
    .replace(/[0]/g, 'o')
    .replace(/[$5]/g, 's')
    .replace(/[7+]/g, 't')
    .replace(/[^a-z]/g, '');

  // Collapse 3+ identical consecutive letters down to 1 (keeps normal doubles like "hell" or "piss")
  return leet.replace(/(.)\1{2,}/g, '$1');
}

function collapseAllRepeats(word: string): string {
  return word.replace(/(.)\1+/g, '$1');
}

/**
 * Validates user-written custom affirmations before voice preview or saving.
 * Blocks profanity/cuss words, slurs, explicit content, and self-harm phrases
 * with calm, supportive Seed of Affirmation UX copy.
 */
export function validateCustomAffirmationText(rawText: string): AffirmationSafetyResult {
  const cleaned = rawText.replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return { allowed: true };
  }

  for (const pattern of CRISIS_PATTERNS) {
    if (pattern.test(cleaned)) {
      return {
        allowed: false,
        reason: 'crisis',
        title: 'You don’t have to carry this alone',
        message:
          'Seed of Affirmation is a gentle reflection tool, not crisis support. If you’re hurting, please reach out to someone you trust or free confidential support at 988 or findahelpline.com.',
      };
    }
  }

  // Check explicit obfuscated / masked patterns (e.g. "f*ck", "f u c k", "sh1t")
  for (const pattern of PROFANITY_SUBSTRING_PATTERNS) {
    if (pattern.test(cleaned)) {
      return {
        allowed: false,
        reason: 'profanity',
        title: 'Let’s keep your garden kind',
        message:
          'Affirmations work best when they lift you up. Please rephrase with gentle, respectful words so our calm voice can speak it for you.',
      };
    }
  }

  // Tokenize on whitespace and punctuation so words like "compassion" or "class" stay whole
  const rawTokens = cleaned.split(/[\s,.;:!?()[\]{}"'“”‘’/\\-]+/).filter(Boolean);
  for (const rawToken of rawTokens) {
    // Skip checking plain "hell" if user wrote "hello" (already distinct token!)
    // Only apply leet-map when token actually contains non-alpha or normal letters
    const lowerAlpha = rawToken.toLowerCase().replace(/[^a-z]/g, '');
    const normalized = deobfuscateToken(rawToken);
    const collapsed = collapseAllRepeats(normalized);

    if (
      PROFANITY_EXACT_WORDS.has(lowerAlpha) ||
      PROFANITY_EXACT_WORDS.has(normalized) ||
      (collapsed.length >= 4 && PROFANITY_EXACT_WORDS.has(collapsed))
    ) {
      return {
        allowed: false,
        reason: 'profanity',
        title: 'Let’s keep your garden kind',
        message:
          'Affirmations work best when they lift you up. Please rephrase with gentle, respectful words so our calm voice can speak it for you.',
      };
    }
  }

  // Catch spaced-out single-letter profanity like "f u c k" or "s h i t"
  if (rawTokens.length >= 4 && rawTokens.every((t) => t.length <= 2)) {
    const joined = deobfuscateToken(rawTokens.join(''));
    if (
      PROFANITY_EXACT_WORDS.has(joined) ||
      PROFANITY_SUBSTRING_PATTERNS.some((p) => p.test(joined))
    ) {
      return {
        allowed: false,
        reason: 'profanity',
        title: 'Let’s keep your garden kind',
        message:
          'Affirmations work best when they lift you up. Please rephrase with gentle, respectful words so our calm voice can speak it for you.',
      };
    }
  }

  return { allowed: true };
}

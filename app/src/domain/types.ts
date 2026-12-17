export type IntentionKey =
  | 'Self-love'
  | 'Confidence'
  | 'Gratitude'
  | 'Inner peace'
  | 'Personal growth';

export type AffirmationTone = 'gentle' | 'warm' | 'direct' | 'bold';
export type RitualMode = 'auto' | 'touch';
export type AutoPauseSeconds = 3 | 4 | 6;

export type LightingMode = 'morning' | 'night';
export type LightingPreference = 'auto' | LightingMode;
export type ThemePreference = 'light' | 'dark' | 'system';

export type BgmTrackId =
  | 'auto'
  | 'white-noise'
  | 'deep-affirm'
  | 'meditation'
  | 'birds-nature'
  | 'none';

export interface CustomAffirmation {
  id: string;
  text: string;
  createdAtIso: string;
}

export type AppView =
  | 'welcome'
  | 'intention'
  | 'ritual'
  | 'bloom'
  | 'planting'
  | 'celebrate'
  | 'garden'
  | 'growth'
  | 'profile'
  | 'expand';

export interface LocalProfile {
  name: string;
}

export interface DailySession {
  intention: IntentionKey;
  plant: string | null;
  reps: number;
  timezone?: string;
  quote?: string;
}

export interface PlantRecord {
  id: string;
  date: string; // YYYY-MM-DD local date
  species: number;
  intention: IntentionKey;
}

export interface RitualDraft {
  day: string; // YYYY-MM-DD local date
  n: number; // 0..5 (1 affirmation repeated 5 times)
  intention: IntentionKey;
  practice: boolean;
  quote?: string;
  quotes?: string[];
  quoteSource?: 'curated' | 'ai' | 'custom';
}

export interface AppStateV2 {
  v: 2;
  started: boolean;
  profile: LocalProfile | null;
  intention: IntentionKey;
  sessions: Record<string, DailySession>;
  plants: PlantRecord[];
  capacity: number;
  offset: number;
  watered: string | null;
  reminder: string;
  urgencyNudgesEnabled: boolean;
  motion: boolean;
  sound: boolean;
  lighting: LightingPreference;
  theme: ThemePreference;
  themeChoiceSeen: boolean;
  bgm: BgmTrackId;
  skipDndTip: boolean;
  displayName: string;
  tone: AffirmationTone;
  preferredMode: RitualMode;
  autoPauseSeconds: AutoPauseSeconds;
  coachIntroEnabled: boolean;
  onboardingCompleted: boolean;
  ritualTourSeen: boolean;
  customAffirmationsUnlocked: boolean;
  customAffirmations: CustomAffirmation[];
  land: number;
  draft: RitualDraft | null;
  timezone: string;
}

export type ActiveModal =
  | { type: 'account' }
  | { type: 'reminder' }
  | { type: 'dayDetail'; dateKey: string }
  | { type: 'confirmFullDemo' }
  | { type: 'confirmReset' }
  | { type: 'confirmDeleteAccount' }
  | { type: 'privacy' }
  | { type: 'dndPrep' }
  | { type: 'autoPrep' }
  | { type: 'customAffirmations' }
  | null;

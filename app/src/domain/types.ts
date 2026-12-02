export type IntentionKey =
  | 'Self-love'
  | 'Confidence'
  | 'Gratitude'
  | 'Inner peace'
  | 'Personal growth';

export type LightingMode = 'morning' | 'night';
export type LightingPreference = 'auto' | LightingMode;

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
}

export interface PlantRecord {
  id: string;
  date: string; // YYYY-MM-DD local date
  species: number;
  intention: IntentionKey;
}

export interface RitualDraft {
  day: string; // YYYY-MM-DD local date
  n: number; // 0..25
  intention: IntentionKey;
  practice: boolean;
  quotes?: string[];
  quoteSource?: 'curated' | 'ai';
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
  motion: boolean;
  sound: boolean;
  lighting: LightingPreference;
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
  | null;

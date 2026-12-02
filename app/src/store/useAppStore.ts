import { create } from 'zustand';
import {
  formatLocalDateKey,
  getEffectiveDate,
  getEffectiveDateKey,
} from '../domain/calendar';
import {
  clampLandIndex,
  GARDEN_CAPACITY_PER_LAND,
  resolveEffectiveLighting,
} from '../domain/garden';
import {
  createFreshState,
  parseImportJsonString,
  serializeStateExport,
} from '../domain/migration';
import {
  completeRitualSession,
  getRitualQuote,
  isGardenFull,
  isTodayComplete,
  matchSpokenAffirmation,
  pickDailyAffirmation,
  requiresAccountForNextCollectible,
  TOTAL_REPETITIONS,
} from '../domain/ritual';
import type {
  ActiveModal,
  AppStateV2,
  AppView,
  BgmTrackId,
  IntentionKey,
  LightingPreference,
  PlantRecord,
} from '../domain/types';
import {
  createAiAffirmationAdapter,
  type AiAffirmationAdapter,
  type DailyAffirmationResponse,
} from '../services/ai/aiAffirmationAdapter';
import {
  createWebSoundAdapter,
  GARDEN_BGM_URL,
  resolveAffirmationBgmUrl,
  type SoundAdapter,
} from '../services/audio/soundAdapter';
import {
  createFirebaseAuthAdapter,
  type AuthAdapter,
  type AuthUserSnapshot,
} from '../services/auth/authAdapter';
import {
  clearLocalEntitlementLedger,
  createPurchaseAdapter,
  type ExpansionProductInfo,
  type PurchaseAdapter,
} from '../services/billing/purchaseAdapter';
import { createHapticsAdapter, type HapticsAdapter } from '../services/native/nativeHapticsAdapter';
import {
  cancelNativeDailyReminder,
  scheduleNativeDailyReminder,
} from '../services/native/nativeNotificationsAdapter';
import {
  createNativeSpeechAdapter,
  createNativeTtsAdapter,
} from '../services/native/nativeSpeechAdapter';
import { isNativePlatform } from '../services/native/platform';
import {
  parseViewFromLocation,
  syncLocationToView,
} from '../services/navigation/router';
import {
  createWebSpeechAdapter,
  createWebTtsAdapter,
  getFriendlySpeechErrorMessage,
  type SpeechRecognitionAdapter,
  type TtsAdapter,
  type VoiceMachineState,
} from '../services/speech/speechAdapter';
import {
  loadPersistedState,
  savePersistedState,
} from '../services/storage/persistence';
import {
  buildGuestImportPayload,
  createFirebaseCloudSyncAdapter,
  type CloudSyncAdapter,
} from '../services/sync/cloudSyncAdapter';
import {
  clearOutbox,
  enqueueOutboxOp,
  listOutboxOps,
  reconcileLocalAndCloudState,
  removeOutboxOp,
} from '../services/sync/outbox';

let speechAdapter: SpeechRecognitionAdapter = isNativePlatform()
  ? createNativeSpeechAdapter()
  : createWebSpeechAdapter();
let ttsAdapter: TtsAdapter = isNativePlatform()
  ? createNativeTtsAdapter()
  : createWebTtsAdapter();
let soundAdapter: SoundAdapter = createWebSoundAdapter();
let hapticsAdapter: HapticsAdapter = createHapticsAdapter();
let authAdapter: AuthAdapter = createFirebaseAuthAdapter();
let cloudSyncAdapter: CloudSyncAdapter = createFirebaseCloudSyncAdapter();
let aiAdapter: AiAffirmationAdapter = createAiAffirmationAdapter();
let purchaseAdapter: PurchaseAdapter = createPurchaseAdapter();

/**
 * Allows Phase 03/04/06 tests and native shells
 * to inject platform-specific or simulated adapters cleanly.
 */
export function configureMediaAdapters(adapters: {
  speech?: SpeechRecognitionAdapter;
  tts?: TtsAdapter;
  sound?: SoundAdapter;
  haptics?: HapticsAdapter;
}): void {
  speechAdapter.stop();
  ttsAdapter.cancel();
  if (adapters.speech) speechAdapter = adapters.speech;
  if (adapters.tts) ttsAdapter = adapters.tts;
  if (adapters.sound) soundAdapter = adapters.sound;
  if (adapters.haptics) hapticsAdapter = adapters.haptics;
}

export function configureCloudAdapters(adapters: {
  auth?: AuthAdapter;
  sync?: CloudSyncAdapter;
}): void {
  if (adapters.auth) authAdapter = adapters.auth;
  if (adapters.sync) cloudSyncAdapter = adapters.sync;
  useAppStore.setState({ cloudConfigured: authAdapter.mode === 'firebase' || cloudSyncAdapter.enabled });
}

export function configureCommerceAdapters(adapters: {
  ai?: AiAffirmationAdapter;
  purchase?: PurchaseAdapter;
}): void {
  if (adapters.ai) aiAdapter = adapters.ai;
  if (adapters.purchase) purchaseAdapter = adapters.purchase;
}

export function resetMediaAdaptersToWeb(): void {
  configureMediaAdapters({
    speech: createWebSpeechAdapter(),
    tts: createWebTtsAdapter(),
    sound: createWebSoundAdapter(),
  });
}

let plantingTimerId: ReturnType<typeof setTimeout> | null = null;
let waterTimerId: ReturnType<typeof setTimeout> | null = null;
let toastTimerId: ReturnType<typeof setTimeout> | null = null;
let micStartTimerId: ReturnType<typeof setTimeout> | null = null;
let guidedTimerId: ReturnType<typeof setTimeout> | null = null;
let guidedRunToken = 0;

// Anti-self-count and utterance deduplication guards
let ttsGuardUntilMs = 0;
let lastAcceptedSpeechResultId = '';
let lastAcceptedSpeechAtMs = 0;
const SPEECH_DEDUPE_COOLDOWN_MS = 450;
const TTS_QUIESCENCE_MS = 250;

function clearTransientTimers(): void {
  if (plantingTimerId) {
    clearTimeout(plantingTimerId);
    plantingTimerId = null;
  }
  if (waterTimerId) {
    clearTimeout(waterTimerId);
    waterTimerId = null;
  }
  if (micStartTimerId) {
    clearTimeout(micStartTimerId);
    micStartTimerId = null;
  }
  if (guidedTimerId) {
    clearTimeout(guidedTimerId);
    guidedTimerId = null;
  }
  guidedRunToken += 1;
}

export type GuidedSessionPhase =
  | 'idle'
  | 'intro'
  | 'breath'
  | 'repeat_intro'
  | 'coach_speaking'
  | 'user_listening'
  | 'confirming'
  | 'complete';

export interface AppStore {
  hydrated: boolean;
  data: AppStateV2;
  view: AppView;
  modal: ActiveModal;
  toastMessage: string | null;
  voiceState: VoiceMachineState;
  speechStatus: string;
  listening: boolean;
  speakingTts: boolean;
  repPulse: number;
  monthShift: number;
  waterAnimation: boolean;
  pendingPractice: boolean;
  pageHidden: boolean;
  lastReminderDay: string;

  // Cloud auth & offline sync state (Phase 04)
  cloudConfigured: boolean;
  authUser: AuthUserSnapshot | null;
  syncState: 'local' | 'idle' | 'syncing' | 'offline' | 'error';
  pendingSyncCount: number;

  hydrate: () => Promise<void>;
  initCloudListeners: () => () => void;
  flushSyncOutbox: () => Promise<void>;
  linkEmailAccount: (displayName: string, email: string, password: string) => Promise<boolean>;
  signInEmailAccount: (email: string, password: string) => Promise<boolean>;
  linkOrSignInGoogle: () => Promise<boolean>;
  linkOrSignInApple: () => Promise<boolean>;
  signOutCloudAccount: () => Promise<void>;
  deleteCloudAccount: () => Promise<boolean>;
  exportCloudAccountJson: () => Promise<string>;
  setPageHidden: (hidden: boolean) => void;
  navigate: (view: AppView, options?: { replace?: boolean }) => void;
  syncFromPopState: () => void;
  openModal: (modal: ActiveModal) => void;
  closeModal: () => void;
  showToast: (message: string) => void;

  // Ritual flow
  pendingCustomQuotes: string[] | null;
  pendingQuoteSource: 'curated' | 'ai' | 'custom';
  quoteRotation: number;
  selectedCustomQuote: string | null;
  guidedActive: boolean;
  guidedPhase: GuidedSessionPhase;
  usedGuidedThisSession: boolean;
  aiAffirmationNote: string | null;
  aiSupportNote: string | null;
  beginRitual: (practiceOnly?: boolean) => void;
  selectIntention: (intention: IntentionKey) => void;
  cycleDailyAffirmation: () => void;
  requestFreshAffirmations: (focusNote?: string) => Promise<DailyAffirmationResponse>;
  startRitualDraft: () => void;
  requestGuidedSession: () => void;
  startGuidedSession: () => void;
  stopGuidedSession: () => void;
  setBgm: (bgm: BgmTrackId) => void;
  setSkipDndTip: (skip: boolean) => void;
  getCustomAffirmationsProduct: () => ExpansionProductInfo;
  unlockCustomAffirmations: () => Promise<boolean>;
  addCustomAffirmation: (text: string) => boolean;
  deleteCustomAffirmation: (id: string) => void;
  previewVoiceText: (text: string) => void;
  selectCustomAffirmationForToday: (text: string) => void;
  pauseRitual: () => void;
  countRepetition: () => void;
  toggleMic: () => void;
  stopMic: () => void;
  hearAffirmation: () => void;
  stopTts: () => void;
  triggerPlanting: () => void;
  finishPlanting: () => void;

  // Garden & Growth
  clockTick: number;
  bumpClockTick: () => void;
  syncGardenAmbience: () => void;
  setLighting: (mode: LightingPreference) => void;
  toggleLighting: () => void;
  toggleMotion: () => void;
  toggleSound: () => void;
  waterGarden: () => void;
  shiftLand: (delta: number) => void;
  shiftMonth: (delta: number) => void;
  getExpansionProduct: () => ExpansionProductInfo;
  unlockSimulatedExpansion: () => Promise<boolean>;
  restoreExpansionPurchases: () => Promise<boolean>;

  // Profile, Reminders & Backup
  saveLocalProfile: (rawName: string) => boolean;
  saveReminder: (time: string) => void;
  removeReminder: () => void;
  checkForegroundReminder: () => void;
  exportProgressJson: () => string;
  importProgressJson: (jsonText: string) => { ok: boolean; message: string };
  resetAllProgress: () => void;

  // Dev-only helpers (guarded by import.meta.env.DEV at call sites & inside methods)
  devShiftDay: (deltaDays: number) => void;
  devLoadFullGarden: () => void;
}

const IS_DEV = import.meta.env.DEV;

function effectiveOffset(data: AppStateV2): number {
  return IS_DEV ? data.offset : 0;
}

function getTodayKey(data: AppStateV2): string {
  return getEffectiveDateKey(effectiveOffset(data), 0);
}

export const useAppStore = create<AppStore>((set, get) => {
  const persistState = (nextData: AppStateV2) => {
    void savePersistedState(nextData).then((res) => {
      if (!res.ok && res.warning) {
        get().showToast(res.warning);
      }
    });
  };

  const scheduleGuided = (token: number, delayMs: number, fn: () => void) => {
    if (guidedTimerId) clearTimeout(guidedTimerId);
    guidedTimerId = setTimeout(() => {
      guidedTimerId = null;
      if (guidedRunToken !== token || !get().guidedActive) return;
      fn();
    }, delayMs);
  };

  const runGuidedRound = (token: number) => {
    const state = get();
    const draft = state.data.draft;
    if (guidedRunToken !== token || !state.guidedActive || state.view !== 'ritual' || !draft) {
      return;
    }
    if (draft.n >= TOTAL_REPETITIONS) {
      return;
    }

    const quote = getRitualQuote(draft.intention, draft.n, draft.quote ?? draft.quotes);
    const repLabel = `${draft.n + 1} of ${TOTAL_REPETITIONS}`;
    set({
      guidedPhase: 'coach_speaking',
      speakingTts: true,
      voiceState: 'speaking_tts',
      speechStatus: `Listen (${repLabel})…`,
    });
    ttsGuardUntilMs = Number.MAX_SAFE_INTEGER;

    const advanceToListening = () => {
      if (guidedRunToken !== token || !get().guidedActive) return;
      ttsGuardUntilMs = Date.now() + TTS_QUIESCENCE_MS;
      set({
        speakingTts: false,
        voiceState: 'idle',
        guidedPhase: 'user_listening',
        speechStatus: `Your turn — repeat aloud (${repLabel})…`,
      });
      scheduleGuided(token, 360, () => {
        soundAdapter.play('listen-cue', get().data.sound);
        scheduleGuided(token, 260, () => {
          startRecognitionNow();
        });
      });
    };

    const started = ttsAdapter.speak(quote, {
      onStart: () => {
        if (guidedRunToken !== token) return;
        ttsGuardUntilMs = Number.MAX_SAFE_INTEGER;
      },
      onEnd: advanceToListening,
      onError: advanceToListening,
    });

    if (!started) {
      advanceToListening();
    }
  };

  const startRecognitionNow = () => {
    const { data, countRepetition } = get();
    const draft = data.draft;
    if (!draft || get().view !== 'ritual') return;

    const expectedQuote = getRitualQuote(draft.intention, draft.n, draft.quote ?? draft.quotes);
    const activeGuidedToken = guidedRunToken;
    const started = speechAdapter.start({
      onResult: (payload) => {
        if (get().view !== 'ritual') return;
        // Strict anti-self-count: ignore results if TTS is speaking or within echo quiescence window
        if (get().speakingTts || ttsAdapter.isSpeaking() || Date.now() < ttsGuardUntilMs) {
          return;
        }

        // Deduplicate rapid/duplicate browser events for a single utterance
        const now = Date.now();
        if (
          payload.resultId === lastAcceptedSpeechResultId ||
          now - lastAcceptedSpeechAtMs < SPEECH_DEDUPE_COOLDOWN_MS
        ) {
          return;
        }

        // Fast real-time matching: accept interim transcript immediately when >=62% words match!
        // Only reject or fall back when `isFinal` arrives without a match.
        const isVadFinal = payload.mode === 'voice-activity' && payload.isFinal;
        const transcriptMatched =
          payload.mode !== 'voice-activity' &&
          matchSpokenAffirmation(expectedQuote, payload.transcripts);

        if (isVadFinal || transcriptMatched) {
          lastAcceptedSpeechResultId = payload.resultId;
          lastAcceptedSpeechAtMs = now;
          countRepetition();
          return;
        }

        if (!payload.isFinal) {
          return;
        }

        if (get().guidedActive && guidedRunToken === activeGuidedToken) {
          set({
            listening: false,
            voiceState: 'idle',
            speechStatus: 'Take your time — say it once more, or tap Count repetition.',
          });
          scheduleGuided(activeGuidedToken, 1200, () => {
            if (get().view === 'ritual' && get().guidedActive) {
              soundAdapter.play('listen-cue', get().data.sound);
              scheduleGuided(activeGuidedToken, 240, () => startRecognitionNow());
            }
          });
        } else {
          set({
            listening: false,
            voiceState: 'idle',
            speechStatus: 'We didn’t quite catch that. Try again, or count manually.',
          });
        }
      },
      onStatusHint: (message) => {
        set({ speechStatus: message });
      },
      onError: (code) => {
        const nextVoiceState: VoiceMachineState =
          code === 'not-allowed' || code === 'service-not-allowed'
            ? 'permission_denied'
            : code === 'aborted'
              ? 'idle'
              : 'error';
        const isGuidedRetryable =
          get().guidedActive &&
          guidedRunToken === activeGuidedToken &&
          code === 'no-speech';

        if (isGuidedRetryable) {
          set({
            listening: false,
            voiceState: 'idle',
            speechStatus: 'Still with you — speak gently whenever you’re ready.',
          });
          scheduleGuided(activeGuidedToken, 1100, () => {
            if (get().view === 'ritual' && get().guidedActive) {
              soundAdapter.play('listen-cue', get().data.sound);
              scheduleGuided(activeGuidedToken, 240, () => startRecognitionNow());
            }
          });
          return;
        }

        set({
          listening: false,
          voiceState: nextVoiceState,
          speechStatus: getFriendlySpeechErrorMessage(code),
          ...(nextVoiceState === 'permission_denied' || code === 'unsupported'
            ? { guidedActive: false, guidedPhase: 'idle' as const }
            : {}),
        });
      },
      onEnd: () => {
        if (get().listening) {
          set({
            listening: false,
            voiceState: 'idle',
            speechStatus: get().guidedActive
              ? 'Tap Count repetition or speak again.'
              : 'Tap to speak the next repetition.',
          });
        }
      },
    });

    if (started) {
      set({ listening: true, voiceState: 'listening', speechStatus: 'Listening…' });
    } else {
      set({
        listening: false,
        voiceState: 'error',
        guidedActive: false,
        guidedPhase: 'idle',
        speechStatus: 'Voice recognition could not start. Try manual mode.',
      });
    }
  };

  return {
    hydrated: false,
    data: createFreshState(),
    view: 'welcome',
    modal: null,
    toastMessage: null,
    voiceState: 'idle',
    speechStatus: '',
    listening: false,
    speakingTts: false,
    repPulse: 0,
    monthShift: 0,
    waterAnimation: false,
    pendingPractice: false,
    pendingCustomQuotes: null,
    pendingQuoteSource: 'curated',
    quoteRotation: 0,
    selectedCustomQuote: null,
    guidedActive: false,
    guidedPhase: 'idle',
    usedGuidedThisSession: false,
    aiAffirmationNote: null,
    aiSupportNote: null,
    pageHidden: false,
    lastReminderDay: '',
    clockTick: 0,
    cloudConfigured: authAdapter.mode === 'firebase' || cloudSyncAdapter.enabled,
    authUser: null,
    syncState: authAdapter.mode === 'firebase' ? 'idle' : 'local',
    pendingSyncCount: 0,

    hydrate: async () => {
      const [result, pendingOps] = await Promise.all([
        loadPersistedState(IS_DEV),
        listOutboxOps(),
      ]);
      const urlView = parseViewFromLocation();
      const defaultView: AppView = result.state.started ? 'garden' : 'welcome';
      let initialView: AppView = urlView ?? defaultView;

      const todayKey = getTodayKey(result.state);
      if (
        (initialView === 'ritual' || initialView === 'bloom' || initialView === 'planting') &&
        result.state.draft?.day !== todayKey
      ) {
        initialView = defaultView;
      }

      syncLocationToView(initialView, true);
      set({
        hydrated: true,
        data: result.state,
        view: initialView,
        pendingSyncCount: pendingOps.length,
        cloudConfigured: authAdapter.mode === 'firebase' || cloudSyncAdapter.enabled,
        syncState: authAdapter.mode === 'firebase' ? 'idle' : 'local',
      });

      if (result.migratedFromLegacy) {
        get().showToast('Your existing local garden was preserved and migrated.');
      } else if (result.storageWarning) {
        get().showToast(result.storageWarning);
      }
    },

    initCloudListeners: () => {
      if (authAdapter.mode !== 'firebase' && !cloudSyncAdapter.enabled) {
        return () => {};
      }
      const unsubAuth = authAdapter.subscribe((user) => {
        set({ authUser: user });
        if (user) {
          void get().flushSyncOutbox();
        }
      });
      const onOnline = () => {
        void get().flushSyncOutbox();
      };
      if (typeof window !== 'undefined') {
        window.addEventListener('online', onOnline);
      }
      return () => {
        unsubAuth();
        if (typeof window !== 'undefined') {
          window.removeEventListener('online', onOnline);
        }
      };
    },

    flushSyncOutbox: async () => {
      if (!cloudSyncAdapter.enabled) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        const ops = await listOutboxOps();
        set({ syncState: 'offline', pendingSyncCount: ops.length });
        return;
      }

      let user = get().authUser;
      if (!user) {
        try {
          user = await authAdapter.ensureGuestSession();
          if (user) set({ authUser: user });
        } catch {
          set({ syncState: 'error' });
          return;
        }
      }
      if (!user) return;

      set({ syncState: 'syncing' });
      const ops = await listOutboxOps();
      const failedDates = new Set<string>();

      for (const op of ops) {
        try {
          await cloudSyncAdapter.executeOutboxOp(user.uid, op);
          await removeOutboxOp(op.id);
        } catch {
          if (op.type === 'complete_ritual') {
            failedDates.add(op.payload.localDate);
          }
          const remaining = await listOutboxOps();
          set({
            syncState: typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error',
            pendingSyncCount: remaining.length,
          });
          return;
        }
      }

      try {
        const snapshot = await cloudSyncAdapter.fetchAccountSnapshot(user.uid);
        const reconciled = reconcileLocalAndCloudState(get().data, snapshot, failedDates);
        set({
          data: reconciled,
          syncState: 'idle',
          pendingSyncCount: 0,
        });
        persistState(reconciled);
      } catch {
        const remaining = await listOutboxOps();
        set({ syncState: 'error', pendingSyncCount: remaining.length });
      }
    },

    linkEmailAccount: async (displayName, email, password) => {
      const cleanName = displayName.trim().slice(0, 40);
      if (!cleanName || !email.trim() || password.length < 6) {
        get().showToast('Please enter your name, a valid email, and a 6+ character password.');
        return false;
      }
      try {
        const localSnapshot = get().data;
        const result = await authAdapter.linkOrCreateEmailAccount(cleanName, email, password);
        const nextData: AppStateV2 = {
          ...localSnapshot,
          profile: { name: result.user.displayName || cleanName },
        };
        set({ authUser: result.user, data: nextData, modal: { type: 'reminder' } });
        persistState(nextData);

        if (cloudSyncAdapter.enabled) {
          await enqueueOutboxOp(buildGuestImportPayload(nextData));
          await get().flushSyncOutbox();
        }
        get().navigate('garden');
        get().showToast(
          result.mergedFromCollision
            ? 'Signed into your existing account and merged your local progress.'
            : 'Your garden is now linked to your account.'
        );
        return true;
      } catch (err) {
        get().showToast(err instanceof Error ? err.message : 'Could not link account.');
        return false;
      }
    },

    signInEmailAccount: async (email, password) => {
      if (!email.trim() || !password) {
        get().showToast('Please enter your email and password.');
        return false;
      }
      try {
        const localSnapshot = get().data;
        const user = await authAdapter.signInEmailAccount(email, password);
        set({ authUser: user, modal: null });
        if (cloudSyncAdapter.enabled) {
          if (Object.keys(localSnapshot.sessions).length > 0) {
            await enqueueOutboxOp(buildGuestImportPayload(localSnapshot));
          }
          await get().flushSyncOutbox();
        }
        get().navigate('garden');
        get().showToast('Welcome back. Your garden is synced.');
        return true;
      } catch (err) {
        get().showToast(err instanceof Error ? err.message : 'Could not sign in.');
        return false;
      }
    },

    linkOrSignInGoogle: async () => {
      try {
        const localSnapshot = get().data;
        const result = await authAdapter.linkOrSignInGoogle();
        const nextData: AppStateV2 = {
          ...localSnapshot,
          profile: result.user.displayName ? { name: result.user.displayName } : localSnapshot.profile,
        };
        set({ authUser: result.user, data: nextData, modal: null });
        persistState(nextData);
        if (cloudSyncAdapter.enabled) {
          if (Object.keys(nextData.sessions).length > 0) {
            await enqueueOutboxOp(buildGuestImportPayload(nextData));
          }
          await get().flushSyncOutbox();
        }
        get().navigate('garden');
        get().showToast(
          result.mergedFromCollision
            ? 'Signed in with Google and preserved your guest progress.'
            : 'Connected with Google.'
        );
        return true;
      } catch (err) {
        get().showToast(err instanceof Error ? err.message : 'Google sign-in was cancelled.');
        return false;
      }
    },

    linkOrSignInApple: async () => {
      try {
        const localSnapshot = get().data;
        const result = await authAdapter.linkOrSignInApple();
        const nextData: AppStateV2 = {
          ...localSnapshot,
          profile: result.user.displayName ? { name: result.user.displayName } : localSnapshot.profile,
        };
        set({ authUser: result.user, data: nextData, modal: null });
        persistState(nextData);
        if (cloudSyncAdapter.enabled) {
          if (Object.keys(nextData.sessions).length > 0) {
            await enqueueOutboxOp(buildGuestImportPayload(nextData));
          }
          await get().flushSyncOutbox();
        }
        get().navigate('garden');
        get().showToast(
          result.mergedFromCollision
            ? 'Signed in with Apple and preserved your guest progress.'
            : 'Connected with Apple.'
        );
        return true;
      } catch (err) {
        get().showToast(err instanceof Error ? err.message : 'Apple sign-in was cancelled.');
        return false;
      }
    },

    signOutCloudAccount: async () => {
      try {
        await authAdapter.signOut();
        set({ authUser: null, syncState: cloudSyncAdapter.enabled ? 'idle' : 'local' });
        get().showToast('Signed out.');
      } catch {
        get().showToast('Could not sign out right now.');
      }
    },

    deleteCloudAccount: async () => {
      try {
        if (cloudSyncAdapter.enabled && get().authUser) {
          await cloudSyncAdapter.deleteAccountData();
        }
        await clearOutbox();
        clearLocalEntitlementLedger();
        const fresh = createFreshState();
        set({
          data: fresh,
          authUser: null,
          modal: null,
          pendingSyncCount: 0,
          syncState: cloudSyncAdapter.enabled ? 'idle' : 'local',
        });
        persistState(fresh);
        get().navigate('welcome');
        get().showToast('Your account and garden data have been deleted.');
        return true;
      } catch (err) {
        get().showToast(err instanceof Error ? err.message : 'Could not delete account.');
        return false;
      }
    },

    exportCloudAccountJson: async () => {
      if (cloudSyncAdapter.enabled && get().authUser) {
        try {
          const data = await cloudSyncAdapter.exportAccountData();
          return JSON.stringify(data, null, 2);
        } catch {
          // Fall back to local export if offline
        }
      }
      return serializeStateExport(get().data);
    },

    setPageHidden: (hidden) => {
      set({ pageHidden: hidden });
      if (hidden) {
        get().stopGuidedSession();
        get().stopMic();
        get().stopTts();
      }
    },

    navigate: (targetView, options) => {
      if (targetView !== 'bloom') {
        get().stopGuidedSession();
      }
      get().stopMic();
      if (targetView !== 'bloom') {
        get().stopTts();
      }
      if (plantingTimerId) {
        clearTimeout(plantingTimerId);
        plantingTimerId = null;
      }
      syncLocationToView(targetView, options?.replace ?? false);
      set({ view: targetView, speechStatus: '', voiceState: 'idle' });
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        requestAnimationFrame(() => {
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        });
      }
    },

    syncFromPopState: () => {
      const urlView = parseViewFromLocation();
      if (!urlView) return;
      const { data } = get();
      const todayKey = getTodayKey(data);
      if (
        (urlView === 'ritual' || urlView === 'bloom' || urlView === 'planting') &&
        data.draft?.day !== todayKey
      ) {
        const fallback: AppView = data.started ? 'garden' : 'welcome';
        syncLocationToView(fallback, true);
        set({ view: fallback });
        return;
      }
      get().stopMic();
      get().stopTts();
      set({ view: urlView, speechStatus: '', voiceState: 'idle' });
    },

    openModal: (modal) => set({ modal }),
    closeModal: () => set({ modal: null }),

    showToast: (message) => {
      set({ toastMessage: message });
      if (toastTimerId) clearTimeout(toastTimerId);
      toastTimerId = setTimeout(() => {
        set({ toastMessage: null });
        toastTimerId = null;
      }, 3800);
    },

    beginRitual: (practiceOnly = false) => {
      const { data, navigate, showToast, openModal } = get();
      const todayKey = getTodayKey(data);

      if (data.draft?.day === todayKey && !practiceOnly) {
        navigate(data.draft.n >= TOTAL_REPETITIONS ? 'bloom' : 'ritual');
        return;
      }
      if (isTodayComplete(data, todayKey) && !practiceOnly) {
        navigate('garden');
        showToast('Today’s ritual is complete.');
        return;
      }
      if (requiresAccountForNextCollectible(data) && !practiceOnly) {
        openModal({ type: 'account' });
        return;
      }

      const nextData: AppStateV2 = {
        ...data,
        draft: null,
        started: true,
      };
      set({ data: nextData, pendingPractice: practiceOnly });
      persistState(nextData);
      navigate('intention');
    },

    selectIntention: (intention) => {
      const { data } = get();
      const nextData: AppStateV2 = { ...data, intention };
      set({
        data: nextData,
        pendingCustomQuotes: null,
        pendingQuoteSource: 'curated',
        selectedCustomQuote: null,
        quoteRotation: 0,
        aiAffirmationNote: null,
        aiSupportNote: null,
      });
      persistState(nextData);
    },

    cycleDailyAffirmation: () => {
      set((s) => ({
        quoteRotation: s.quoteRotation + 1,
        selectedCustomQuote: null,
        pendingCustomQuotes: null,
        pendingQuoteSource: 'curated',
      }));
    },

    setBgm: (bgm: BgmTrackId) => {
      const { data } = get();
      const nextData: AppStateV2 = { ...data, bgm };
      set({ data: nextData });
      persistState(nextData);
    },

    setSkipDndTip: (skip: boolean) => {
      const { data } = get();
      const nextData: AppStateV2 = { ...data, skipDndTip: skip };
      set({ data: nextData });
      persistState(nextData);
    },

    requestFreshAffirmations: async (focusNote) => {
      const { data } = get();
      const todayKey = getTodayKey(data);
      const res = await aiAdapter.requestDailyAffirmations({
        intention: data.intention,
        localDate: todayKey,
        focusNote,
      });

      const noteByReason: Record<DailyAffirmationResponse['fallbackReason'], string> = {
        none: `Fresh personalized phrasing ready (${res.remainingToday}/${res.dailyLimit} left today).`,
        ai_disabled: 'Using curated affirmations (server AI generation is off until enabled).',
        offline_or_local: 'Using curated affirmations (cloud AI is off in local/offline mode).',
        quota_exceeded: 'Daily fresh phrasing limit reached — using our curated affirmations.',
        unsafe_input: 'Using our calm curated affirmations for this ritual.',
        crisis_redirect: 'Using our calm curated affirmations for this ritual.',
        invalid_ai_output: 'Using curated affirmations for reliable quality.',
        provider_error: 'Using curated affirmations right now.',
      };

      set({
        pendingCustomQuotes: res.source === 'ai' ? res.quotes : null,
        pendingQuoteSource: res.source,
        selectedCustomQuote: null,
        aiAffirmationNote: noteByReason[res.fallbackReason],
        aiSupportNote: res.supportNote ?? null,
      });
      return res;
    },

    startRitualDraft: () => {
      const {
        data,
        pendingPractice,
        pendingCustomQuotes,
        pendingQuoteSource,
        quoteRotation,
        selectedCustomQuote,
        navigate,
      } = get();
      const todayKey = getTodayKey(data);
      lastAcceptedSpeechResultId = '';
      lastAcceptedSpeechAtMs = 0;
      ttsGuardUntilMs = 0;

      const chosenQuote =
        selectedCustomQuote?.trim() ||
        (pendingCustomQuotes && pendingCustomQuotes.length > 0
          ? pendingCustomQuotes[0]
          : pickDailyAffirmation(data.intention, todayKey, quoteRotation));

      const chosenSource: 'curated' | 'ai' | 'custom' = selectedCustomQuote?.trim()
        ? 'custom'
        : pendingQuoteSource;

      const nextData: AppStateV2 = {
        ...data,
        draft: {
          day: todayKey,
          n: 0,
          intention: data.intention,
          practice: pendingPractice || isTodayComplete(data, todayKey),
          quote: chosenQuote,
          quoteSource: chosenSource,
          ...(pendingCustomQuotes && pendingCustomQuotes.length === 5
            ? { quotes: pendingCustomQuotes }
            : {}),
        },
      };
      set({
        data: nextData,
        pendingPractice: false,
        pendingCustomQuotes: null,
        pendingQuoteSource: 'curated',
        selectedCustomQuote: null,
        guidedActive: false,
        guidedPhase: 'idle',
        usedGuidedThisSession: false,
        aiAffirmationNote: null,
        aiSupportNote: null,
        repPulse: 0,
      });
      persistState(nextData);
      navigate('ritual');
    },

    requestGuidedSession: () => {
      const { data, startGuidedSession, openModal } = get();
      if (data.skipDndTip) {
        startGuidedSession();
      } else {
        openModal({ type: 'dndPrep' });
      }
    },

    startGuidedSession: () => {
      const { data, view, stopMic, stopTts } = get();
      if (view !== 'ritual' || !data.draft) return;

      stopMic();
      stopTts();
      if (guidedTimerId) {
        clearTimeout(guidedTimerId);
        guidedTimerId = null;
      }
      guidedRunToken += 1;
      const token = guidedRunToken;

      // Turn session audio on cleanly so coach voice, breath SFX, chimes, and subtle BGM are heard
      const nextData: AppStateV2 = data.sound ? data : { ...data, sound: true };
      if (!data.sound) {
        persistState(nextData);
      }

      set({
        data: nextData,
        modal: null,
        guidedActive: true,
        guidedPhase: 'intro',
        usedGuidedThisSession: true,
        speakingTts: true,
        voiceState: 'speaking_tts',
        speechStatus: 'Find a quiet moment, and gently close your eyes…',
      });
      ttsGuardUntilMs = Number.MAX_SAFE_INTEGER;

      const playPromptOrSkip = (
        prompt: 'intro' | 'breath' | 'repeat',
        onDone: () => void
      ) => {
        if (guidedRunToken !== token || !get().guidedActive) return;
        const cb = {
          onStart: () => {
            if (guidedRunToken !== token) return;
            ttsGuardUntilMs = Number.MAX_SAFE_INTEGER;
          },
          onEnd: () => {
            if (guidedRunToken !== token || !get().guidedActive) return;
            onDone();
          },
          onError: () => {
            if (guidedRunToken !== token || !get().guidedActive) return;
            onDone();
          },
        };
        const ok = ttsAdapter.speakCoachPrompt
          ? ttsAdapter.speakCoachPrompt(prompt, cb)
          : ttsAdapter.speak(
              prompt === 'intro'
                ? 'Find a quiet, comfortable moment, and gently close your eyes.'
                : prompt === 'breath'
                  ? 'Take a slow, deep breath in. Hold gently, and let it all go.'
                  : 'Now, repeat after me, five times.',
              cb
            );
        if (!ok) {
          scheduleGuided(token, 900, onDone);
        }
      };

      // Step 1: Close eyes -> Step 2: Deep breath (+ breath SFX) -> Step 3: Repeat after me -> 5-round loop
      playPromptOrSkip('intro', () => {
        scheduleGuided(token, 550, () => {
          set({
            guidedPhase: 'breath',
            speechStatus: 'Take a slow, deep breath in… and let it go.',
          });
          soundAdapter.play('breath', get().data.sound);
          playPromptOrSkip('breath', () => {
            scheduleGuided(token, 900, () => {
              set({
                guidedPhase: 'repeat_intro',
                speechStatus: 'Repeat after me, five times…',
              });
              playPromptOrSkip('repeat', () => {
                scheduleGuided(token, 450, () => {
                  runGuidedRound(token);
                });
              });
            });
          });
        });
      });
    },

    stopGuidedSession: () => {
      guidedRunToken += 1;
      if (guidedTimerId) {
        clearTimeout(guidedTimerId);
        guidedTimerId = null;
      }
      if (get().guidedActive) {
        speechAdapter.stop();
        ttsAdapter.cancel();
        set({
          guidedActive: false,
          guidedPhase: 'idle',
          listening: false,
          speakingTts: false,
          voiceState: 'idle',
          speechStatus: '',
        });
      }
    },

    pauseRitual: () => {
      get().stopGuidedSession();
      get().navigate('garden');
    },

    countRepetition: () => {
      const { view, data, guidedActive, navigate, showToast, stopMic } = get();
      const todayKey = getTodayKey(data);
      if (view !== 'ritual' || !data.draft || data.draft.day !== todayKey) return;

      stopMic();
      const nextCount = Math.min(TOTAL_REPETITIONS, data.draft.n + 1);
      const nextData: AppStateV2 = {
        ...data,
        draft: { ...data.draft, n: nextCount },
      };
      set((s) => ({
        data: nextData,
        speechStatus: guidedActive
          ? nextCount < TOTAL_REPETITIONS
            ? `${nextCount} of ${TOTAL_REPETITIONS} counted — beautiful.`
            : 'All 5 complete — your flower has bloomed!'
          : '',
        voiceState: 'idle',
        guidedPhase: guidedActive
          ? nextCount >= TOTAL_REPETITIONS
            ? 'complete'
            : 'confirming'
          : 'idle',
        repPulse: s.repPulse + 1,
      }));
      persistState(nextData);

      if (nextCount === TOTAL_REPETITIONS) {
        soundAdapter.play('bloom', nextData.sound, 5);
        hapticsAdapter.trigger('celebrate', nextData.motion);
        navigate('bloom');
        if (guidedActive) {
          const token = guidedRunToken;
          set({ guidedActive: false, guidedPhase: 'complete' });
          setTimeout(() => {
            if (get().view !== 'bloom') return;
            const cb = {
              onStart: () => {
                if (guidedRunToken !== token) return;
                set({ speakingTts: true });
              },
              onEnd: () => set({ speakingTts: false }),
              onError: () => set({ speakingTts: false }),
            };
            if (ttsAdapter.speakCoachPrompt) {
              ttsAdapter.speakCoachPrompt('complete', cb);
            } else {
              ttsAdapter.speak(
                'Beautiful. Open your eyes. Your flower has bloomed, ready to plant in your garden.',
                cb
              );
            }
          }, 550);
        }
      } else if (nextCount === 1) {
        soundAdapter.play('seed-drop', nextData.sound, 1);
        hapticsAdapter.trigger('stage-up', nextData.motion);
        showToast('Your seed is planted in the soil.');
        if (guidedActive) {
          const token = guidedRunToken;
          scheduleGuided(token, 950, () => runGuidedRound(token));
        }
      } else {
        soundAdapter.play('repetition', nextData.sound, nextCount);
        hapticsAdapter.trigger('repetition', nextData.motion);
        if (guidedActive) {
          const token = guidedRunToken;
          scheduleGuided(token, 850, () => runGuidedRound(token));
        }
      }
    },

    stopMic: () => {
      if (micStartTimerId) {
        clearTimeout(micStartTimerId);
        micStartTimerId = null;
      }
      speechAdapter.stop();
      set((s) => ({
        listening: false,
        voiceState: s.voiceState === 'listening' ? 'idle' : s.voiceState,
      }));
    },

    stopTts: () => {
      const wasSpeaking = get().speakingTts || ttsAdapter.isSpeaking();
      ttsAdapter.cancel();
      if (wasSpeaking) {
        ttsGuardUntilMs = Date.now() + TTS_QUIESCENCE_MS;
      }
      set((s) => ({
        speakingTts: false,
        voiceState: s.voiceState === 'speaking_tts' ? 'idle' : s.voiceState,
      }));
    },

    toggleMic: () => {
      const { listening, speakingTts, stopMic, stopTts } = get();
      if (listening) {
        stopMic();
        set({ speechStatus: 'Listening stopped.', voiceState: 'idle' });
        return;
      }
      if (!speechAdapter.isSupported()) {
        set({
          voiceState: 'unsupported',
          speechStatus: getFriendlySpeechErrorMessage('unsupported'),
        });
        return;
      }

      // If TTS read-aloud is active, stop it and wait a brief quiescence window so speaker echo cannot self-count
      if (speakingTts || ttsAdapter.isSpeaking()) {
        stopTts();
        set({
          speechStatus: 'Ready to listen…',
          voiceState: 'idle',
        });
        if (micStartTimerId) clearTimeout(micStartTimerId);
        micStartTimerId = setTimeout(() => {
          micStartTimerId = null;
          startRecognitionNow();
        }, TTS_QUIESCENCE_MS);
        return;
      }

      startRecognitionNow();
    },

    hearAffirmation: () => {
      const { stopMic, stopTts, speakingTts, data, showToast } = get();
      stopMic();
      if (speakingTts) {
        stopTts();
        set({ speechStatus: 'Audio stopped. Tap the mic or count manually.' });
        return;
      }
      if (!data.draft) return;
      const quote = getRitualQuote(
        data.draft.intention,
        data.draft.n,
        data.draft.quote ?? data.draft.quotes
      );
      const started = ttsAdapter.speak(quote, {
        onStart: () => {
          ttsGuardUntilMs = Number.MAX_SAFE_INTEGER;
          set({
            speakingTts: true,
            voiceState: 'speaking_tts',
            speechStatus: 'Listen, then repeat in your own voice.',
          });
        },
        onEnd: () => {
          ttsGuardUntilMs = Date.now() + TTS_QUIESCENCE_MS;
          set((s) => ({
            speakingTts: false,
            voiceState: s.voiceState === 'speaking_tts' ? 'idle' : s.voiceState,
            speechStatus: 'Your turn — tap the mic to speak, or count manually.',
          }));
        },
        onError: () => {
          ttsGuardUntilMs = Date.now() + TTS_QUIESCENCE_MS;
          set({
            speakingTts: false,
            voiceState: 'idle',
            speechStatus: 'Audio playback ended. Tap the mic or count manually.',
          });
        },
      });

      if (started) {
        ttsGuardUntilMs = Number.MAX_SAFE_INTEGER;
        set({
          speakingTts: true,
          voiceState: 'speaking_tts',
          speechStatus: 'Listen, then repeat in your own voice.',
        });
      } else {
        showToast('Audio playback is unavailable.');
      }
    },

    triggerPlanting: () => {
      const { data, finishPlanting, navigate } = get();
      if (data.draft?.practice || isGardenFull(data)) {
        finishPlanting();
        return;
      }
      navigate('planting');
      soundAdapter.play('planting', data.sound);
      const prefersReduced =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const delayMs = data.motion && !prefersReduced ? 2600 : 750;
      plantingTimerId = setTimeout(() => {
        plantingTimerId = null;
        get().finishPlanting();
      }, delayMs);
    },

    finishPlanting: () => {
      const { data, navigate } = get();
      if (plantingTimerId) {
        clearTimeout(plantingTimerId);
        plantingTimerId = null;
      }
      const todayKey = getTodayKey(data);
      if (!data.draft || data.draft.n !== TOTAL_REPETITIONS || data.draft.day !== todayKey) {
        navigate('garden');
        return;
      }
      const { nextState } = completeRitualSession(data, todayKey);
      const completedDraft = data.draft;
      set({ data: nextState });
      persistState(nextState);
      soundAdapter.play('celebrate', nextState.sound);
      hapticsAdapter.trigger('celebrate', nextState.motion);
      navigate('celebrate');

      if (cloudSyncAdapter.enabled && completedDraft) {
        void enqueueOutboxOp({
          id: `ritual:${todayKey}`,
          type: 'complete_ritual',
          createdAtIso: new Date().toISOString(),
          payload: {
            localDate: todayKey,
            timezone: nextState.timezone,
            intention: completedDraft.intention,
            reps: 5,
            practiceOnly: completedDraft.practice,
          },
        }).then(async () => {
          const ops = await listOutboxOps();
          set({ pendingSyncCount: ops.length });
          void get().flushSyncOutbox();
        });
      }
    },

    bumpClockTick: () => set((s) => ({ clockTick: s.clockTick + 1 })),

    syncGardenAmbience: () => {
      const { data, view, pageHidden, speakingTts, listening, guidedPhase } = get();
      if (!data.sound || pageHidden) {
        soundAdapter.stopAmbience();
        return;
      }

      if (view === 'garden' || view === 'planting') {
        if (soundAdapter.setBgm) {
          soundAdapter.setBgm({
            active: true,
            url: GARDEN_BGM_URL,
            ducked: false,
          });
        } else {
          const effective = resolveEffectiveLighting(data.lighting);
          soundAdapter.setAmbience({
            active: true,
            night: effective === 'night',
            plantCount: data.plants.length,
          });
        }
        return;
      }

      if (view === 'ritual' || view === 'bloom') {
        const activeIntention = data.draft?.intention ?? data.intention;
        const bgmUrl = resolveAffirmationBgmUrl(data.bgm, activeIntention);
        const shouldDuck =
          speakingTts ||
          listening ||
          guidedPhase === 'intro' ||
          guidedPhase === 'breath' ||
          guidedPhase === 'repeat_intro' ||
          guidedPhase === 'coach_speaking' ||
          guidedPhase === 'user_listening';
        if (soundAdapter.setBgm) {
          soundAdapter.setBgm({
            active: Boolean(bgmUrl),
            url: bgmUrl,
            ducked: shouldDuck,
          });
        }
        return;
      }

      soundAdapter.stopAmbience();
    },

    setLighting: (mode: LightingPreference) => {
      const { data, showToast } = get();
      // Clicking an already-active manual override returns cleanly to automatic local-time lighting
      const nextMode: LightingPreference =
        mode !== 'auto' && data.lighting === mode ? 'auto' : mode;
      const nextData: AppStateV2 = { ...data, lighting: nextMode };
      set({ data: nextData });
      persistState(nextData);
      if (nextMode === 'auto') {
        showToast('Lighting now follows your local time.');
      }
    },

    toggleLighting: () => {
      const { data, setLighting } = get();
      const next: LightingPreference =
        data.lighting === 'auto'
          ? 'morning'
          : data.lighting === 'morning'
            ? 'night'
            : 'auto';
      setLighting(next);
    },

    toggleMotion: () => {
      const { data } = get();
      const nextData: AppStateV2 = { ...data, motion: !data.motion };
      set({ data: nextData });
      persistState(nextData);
    },

    toggleSound: () => {
      const { data } = get();
      const nextEnabled = !data.sound;
      const nextData: AppStateV2 = { ...data, sound: nextEnabled };
      set({ data: nextData });
      persistState(nextData);
      if (nextEnabled) {
        soundAdapter.play('repetition', true);
      }
    },

    waterGarden: () => {
      const { data, showToast } = get();
      const todayKey = getTodayKey(data);
      const nextData: AppStateV2 = { ...data, watered: todayKey };
      set({ data: nextData, waterAnimation: true });
      persistState(nextData);
      soundAdapter.play('water', nextData.sound);
      hapticsAdapter.trigger('water', nextData.motion);
      showToast('Your garden is refreshed.');

      if (waterTimerId) clearTimeout(waterTimerId);
      waterTimerId = setTimeout(() => {
        set({ waterAnimation: false });
        waterTimerId = null;
      }, 1500);
    },

    shiftLand: (delta) => {
      const { data } = get();
      const nextLand = clampLandIndex(data.land + delta, data.capacity);
      const nextData: AppStateV2 = { ...data, land: nextLand };
      set({ data: nextData });
      persistState(nextData);
    },

    shiftMonth: (delta) => set((s) => ({ monthShift: s.monthShift + delta })),

    getExpansionProduct: () => purchaseAdapter.getExpansionProduct(),
    getCustomAffirmationsProduct: () => purchaseAdapter.getCustomAffirmationsProduct(),

    unlockCustomAffirmations: async () => {
      const { data, showToast } = get();
      if (data.plants.length === 0) {
        showToast('Grow your first plant first, then unlock Custom Affirmations anytime.');
        return false;
      }
      const res = await purchaseAdapter.purchaseCustomAffirmationsTest();
      if (!res.ok) {
        showToast(res.message);
        return false;
      }
      const nextData: AppStateV2 = {
        ...data,
        customAffirmationsUnlocked: true,
      };
      set({ data: nextData });
      persistState(nextData);
      showToast(res.message);
      return true;
    },

    addCustomAffirmation: (rawText) => {
      const { data, showToast } = get();
      const cleaned = rawText.replace(/\s+/g, ' ').trim().slice(0, 140);
      if (cleaned.length < 5) {
        showToast('Please write a short positive sentence (at least 5 characters).');
        return false;
      }
      if (!data.customAffirmationsUnlocked) {
        showToast('Unlock Custom Affirmations first to save your own words.');
        return false;
      }
      const entry = {
        id: `custom-${Date.now().toString(36)}`,
        text: cleaned,
        createdAtIso: new Date().toISOString(),
      };
      const nextData: AppStateV2 = {
        ...data,
        customAffirmations: [entry, ...data.customAffirmations].slice(0, 50),
      };
      set({ data: nextData });
      persistState(nextData);
      showToast('Custom affirmation saved to your library.');
      return true;
    },

    deleteCustomAffirmation: (id) => {
      const { data, showToast } = get();
      const nextData: AppStateV2 = {
        ...data,
        customAffirmations: data.customAffirmations.filter((item) => item.id !== id),
      };
      set({ data: nextData });
      persistState(nextData);
      showToast('Removed from your saved affirmations.');
    },

    previewVoiceText: (rawText) => {
      const text = rawText.trim();
      if (!text) return;
      get().stopMic();
      ttsAdapter.cancel();
      const started = ttsAdapter.speak(text, {
        onStart: () => set({ speakingTts: true }),
        onEnd: () => set({ speakingTts: false }),
        onError: () => set({ speakingTts: false }),
      });
      if (!started) {
        get().showToast('Voice preview is unavailable in this browser.');
      }
    },

    selectCustomAffirmationForToday: (text) => {
      const clean = text.trim();
      if (!clean) return;
      set({
        selectedCustomQuote: clean,
        pendingQuoteSource: 'custom',
        modal: null,
      });
      get().navigate('intention');
      get().showToast('Your custom affirmation is selected for today’s ritual.');
    },

    unlockSimulatedExpansion: async () => {
      const { data, navigate, showToast } = get();
      if (!isGardenFull(data)) return false;
      const res = await purchaseAdapter.purchaseExpansionTest();
      if (!res.ok) {
        showToast(res.message);
        return false;
      }
      const nextCapacity = Math.max(
        data.capacity + GARDEN_CAPACITY_PER_LAND,
        res.authoritativeCapacity
      );
      const nextLand = nextCapacity / GARDEN_CAPACITY_PER_LAND - 1;
      const nextData: AppStateV2 = {
        ...data,
        capacity: nextCapacity,
        land: nextLand,
        customAffirmationsUnlocked:
          data.customAffirmationsUnlocked || res.customAffirmationsUnlocked,
      };
      set({ data: nextData });
      persistState(nextData);
      navigate('garden');
      showToast(res.message);
      return true;
    },

    restoreExpansionPurchases: async () => {
      const { data, showToast } = get();
      const res = await purchaseAdapter.restorePurchases();
      if (!res.ok) {
        showToast(res.message);
        return false;
      }
      const nextCapacity = Math.max(data.capacity, res.authoritativeCapacity);
      const nextCustomUnlocked =
        data.customAffirmationsUnlocked || res.customAffirmationsUnlocked;
      if (
        nextCapacity !== data.capacity ||
        nextCustomUnlocked !== data.customAffirmationsUnlocked
      ) {
        const nextData: AppStateV2 = {
          ...data,
          capacity: nextCapacity,
          land: clampLandIndex(data.land, nextCapacity),
          customAffirmationsUnlocked: nextCustomUnlocked,
        };
        set({ data: nextData });
        persistState(nextData);
      }
      showToast(res.message);
      return true;
    },

    saveLocalProfile: (rawName) => {
      const trimmed = rawName.trim().slice(0, 40);
      if (!trimmed) {
        get().showToast('Please enter a name.');
        return false;
      }
      const { data, navigate } = get();
      const nextData: AppStateV2 = {
        ...data,
        profile: { name: trimmed },
      };
      set({ data: nextData, modal: { type: 'reminder' } });
      persistState(nextData);
      navigate('garden');
      return true;
    },

    saveReminder: (time) => {
      const { data, showToast } = get();
      const nextData: AppStateV2 = { ...data, reminder: time };
      set({ data: nextData });
      persistState(nextData);
      if (isNativePlatform()) {
        void scheduleNativeDailyReminder(time).then((res) => {
          showToast(res.message);
        });
      } else {
        showToast('Reminder preference saved.');
      }
    },

    removeReminder: () => {
      const { data, showToast } = get();
      const nextData: AppStateV2 = { ...data, reminder: '' };
      set({ data: nextData });
      persistState(nextData);
      if (isNativePlatform()) {
        void cancelNativeDailyReminder();
      }
      showToast('Reminder removed.');
    },

    checkForegroundReminder: () => {
      const { data, lastReminderDay, showToast } = get();
      const todayKey = getTodayKey(data);
      if (!data.reminder || isTodayComplete(data, todayKey)) return;
      const now = new Date();
      const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      if (currentHHMM >= data.reminder && lastReminderDay !== todayKey) {
        set({ lastReminderDay: todayKey });
        showToast('Your little moment is here. Ready to nurture a seed?');
      }
    },

    exportProgressJson: () => serializeStateExport(get().data),

    importProgressJson: (jsonText) => {
      const result = parseImportJsonString(jsonText, { allowDevOffset: IS_DEV });
      if (!result.ok) {
        get().showToast(result.error);
        return { ok: false, message: result.error };
      }
      clearTransientTimers();
      set({ data: result.state, modal: null });
      persistState(result.state);
      get().navigate(result.state.started ? 'garden' : 'welcome');
      const msg =
        result.sourceVersion === 1
          ? 'Imported and migrated prototype progress safely.'
          : 'Garden backup imported safely.';
      get().showToast(msg);
      return { ok: true, message: msg };
    },

    resetAllProgress: () => {
      clearTransientTimers();
      clearLocalEntitlementLedger();
      const fresh = createFreshState();
      set({ data: fresh, modal: null, monthShift: 0, waterAnimation: false, repPulse: 0 });
      persistState(fresh);
      get().navigate('welcome');
    },

    devShiftDay: (deltaDays) => {
      if (!IS_DEV) return;
      const { data, navigate } = get();
      const nextData: AppStateV2 = {
        ...data,
        offset: data.offset + deltaDays,
        draft: null,
        started: true,
      };
      set({ data: nextData });
      persistState(nextData);
      navigate('garden');
    },

    devLoadFullGarden: () => {
      if (!IS_DEV) return;
      clearTransientTimers();
      const fresh = createFreshState();
      const sessions: AppStateV2['sessions'] = {};
      const plants: PlantRecord[] = [];
      for (let i = 29; i >= 0; i -= 1) {
        const dKey = formatLocalDateKey(getEffectiveDate(0, -i));
        const id = `p-${dKey}`;
        sessions[dKey] = {
          intention: 'Self-love',
          plant: id,
          reps: TOTAL_REPETITIONS,
          timezone: fresh.timezone,
        };
        plants.push({
          id,
          date: dKey,
          species: 29 - i,
          intention: 'Self-love',
        });
      }
      const nextData: AppStateV2 = {
        ...fresh,
        started: true,
        profile: { name: 'Garden keeper' },
        sessions,
        plants,
        watered: formatLocalDateKey(getEffectiveDate(0, 0)),
      };
      set({ data: nextData, modal: null, monthShift: 0 });
      persistState(nextData);
      get().navigate('garden');
    },
  };
});

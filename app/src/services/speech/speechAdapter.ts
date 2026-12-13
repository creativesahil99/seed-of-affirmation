import { getCuratedAffirmationAudioUrl } from '../../domain/affirmations';
import {
  ensureCustomVoiceAudioUrl,
  getCachedCustomVoiceUrlSync,
  isCustomTtsApiAvailableSync,
} from './customVoiceCache';

export type SpeechErrorCode =
  | 'not-allowed'
  | 'service-not-allowed'
  | 'audio-capture'
  | 'network'
  | 'no-speech'
  | 'aborted'
  | 'unsupported'
  | 'unknown';

export type VoiceMachineState =
  | 'idle'
  | 'speaking_tts'
  | 'listening'
  | 'unsupported'
  | 'permission_denied'
  | 'error';

export interface SpeechRecognitionResultPayload {
  transcripts: string[];
  isFinal: boolean;
  resultId: string;
  /**
   * 'transcript': matched via browser/OS SpeechRecognition text
   * 'voice-activity': local on-device mic voice-activity fallback (used when browser blocks cloud ASR, e.g. Brave)
   */
  mode?: 'transcript' | 'voice-activity';
}

export interface SpeechRecognitionCallbacks {
  onResult: (payload: SpeechRecognitionResultPayload) => void;
  onError: (code: SpeechErrorCode) => void;
  onEnd: () => void;
  onStatusHint?: (message: string) => void;
}

export interface SpeechRecognitionAdapter {
  readonly kind: 'web' | 'native' | 'simulated';
  isSupported(): boolean;
  start(callbacks: SpeechRecognitionCallbacks): boolean;
  stop(): void;
}

export type CoachPromptKey = 'intro' | 'breath' | 'repeat' | 'complete';

export const COACH_PROMPTS: Record<CoachPromptKey, { url: string; fallbackText: string }> = {
  intro: {
    url: '/audio/coach/coach-intro.mp3',
    fallbackText: 'Find a quiet, comfortable moment, and gently close your eyes.',
  },
  breath: {
    url: '/audio/coach/coach-breath.mp3',
    fallbackText: 'Take a slow, deep breath in. Hold gently, and let it all go.',
  },
  repeat: {
    url: '/audio/coach/coach-repeat.mp3',
    fallbackText: 'Now, repeat after me, five times.',
  },
  complete: {
    url: '/audio/coach/coach-complete.mp3',
    fallbackText:
      'Beautiful. Open your eyes. Your flower has bloomed, ready to plant in your garden.',
  },
};

export interface TtsCallbacks {
  /** Fired synchronously when custom voice synthesis is being fetched/generated before audio starts */
  onPreparing?: () => void;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

export interface TtsAdapter {
  readonly kind: 'web' | 'native' | 'simulated';
  isSupported(): boolean;
  isSpeaking(): boolean;
  speak(text: string, callbacks?: TtsCallbacks): boolean;
  speakCoachPrompt?(prompt: CoachPromptKey, callbacks?: TtsCallbacks): boolean;
  /** Synchronously primes browser SpeechSynthesis during a direct tap gesture (iOS Safari custom TTS) */
  primeSynthesisForGesture?(): void;
  /** Synchronously unlocks the shared HTMLAudioElement inside a tap gesture before async `/api/tts` resolves */
  primeAudioForGesture?(): void;
  cancel(): void;
}

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
}

interface BrowserSpeechRecognitionResult {
  readonly length: number;
  readonly isFinal?: boolean;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex?: number;
  results: {
    readonly length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}

type BrowserSpeechRecognitionCtor = new () => BrowserSpeechRecognitionInstance;

function getSpeechCtor(): BrowserSpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: BrowserSpeechRecognitionCtor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function hasLocalMicApi(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof window !== 'undefined' &&
    Boolean(
      window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    )
  );
}

export function isLikelyBraveBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return Boolean((navigator as unknown as { brave?: unknown }).brave);
}

function mapBrowserSpeechError(rawError?: string): SpeechErrorCode {
  switch (rawError) {
    case 'not-allowed':
    case 'service-not-allowed':
    case 'audio-capture':
    case 'network':
    case 'no-speech':
    case 'aborted':
      return rawError;
    default:
      return 'unknown';
  }
}

export function getFriendlySpeechErrorMessage(code: SpeechErrorCode): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission was not granted. You can enable it in browser settings or use Count repetition.';
    case 'audio-capture':
      return 'No microphone was detected. Manual counting works anytime.';
    case 'network':
      if (isLikelyBraveBrowser()) {
        return 'Brave blocks Google cloud speech-to-text by default. Allow microphone access for local voice mode, or use Count repetition.';
      }
      return 'Speech recognition needs a connection in this browser. Use Count repetition for offline practice.';
    case 'no-speech':
      return 'No voice detected. Tap the microphone to try again, or count manually.';
    case 'unsupported':
      return 'Voice recognition isn’t available in this browser. Use Count repetition for silent or manual practice.';
    case 'aborted':
      return 'Listening stopped.';
    default:
      return 'Microphone or recognition unavailable right now. Manual counting still works.';
  }
}

/**
 * Web Speech adapter with transparent on-device Voice Activity fallback.
 * - On Chrome/Edge/Safari: uses native Web SpeechRecognition for transcript matching.
 * - On privacy browsers like Brave (which block Google's cloud speech endpoint) or Firefox:
 *   automatically uses local-only Web Audio microphone energy detection (ZERO audio recorded/stored,
 *   ZERO cloud calls) so speaking aloud still counts naturally while keeping manual counting ready.
 */
export function createWebSpeechAdapter(): SpeechRecognitionAdapter {
  let active: BrowserSpeechRecognitionInstance | null = null;
  let sessionCounter = 0;
  let preferLocalVoiceMode = isLikelyBraveBrowser() || getSpeechCtor() === null;
  let stopLocalVadFn: (() => void) | null = null;

  const stopLocalVad = () => {
    const fn = stopLocalVadFn;
    stopLocalVadFn = null;
    fn?.();
  };

  const startLocalVoiceActivity = (sessionId: number, callbacks: SpeechRecognitionCallbacks) => {
    if (!hasLocalMicApi()) {
      callbacks.onError('unsupported');
      return;
    }

    let cancelled = false;
    let stream: MediaStream | null = null;
    let audioCtx: AudioContext | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let maxTimeout: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      cancelled = true;
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
      if (maxTimeout) {
        clearTimeout(maxTimeout);
        maxTimeout = null;
      }
      if (stream) {
        for (const track of stream.getTracks()) {
          track.stop();
        }
        stream = null;
      }
      if (audioCtx) {
        void audioCtx.close().catch(() => {});
        audioCtx = null;
      }
      if (stopLocalVadFn === cleanup) {
        stopLocalVadFn = null;
      }
    };

    stopLocalVadFn = cleanup;
    callbacks.onStatusHint?.(
      'Listening locally with your mic (on-device voice mode)… Speak your affirmation aloud.'
    );

    void navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((mediaStream) => {
        if (cancelled) {
          for (const t of mediaStream.getTracks()) t.stop();
          return;
        }
        stream = mediaStream;
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtx = new AudioCtx();
        const source = audioCtx.createMediaStreamSource(mediaStream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 1024;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.fftSize);
        let speechAccumMs = 0;
        let silenceAfterSpeechMs = 0;
        let speechStarted = false;
        const POLL_MS = 60;
        const SPEECH_RMS_THRESHOLD = 0.022;
        const MIN_SPEECH_MS = 380;
        const END_SILENCE_MS = 460;

        pollTimer = setInterval(() => {
          if (cancelled) return;
          analyser.getByteTimeDomainData(dataArray);
          let sumSq = 0;
          for (let i = 0; i < dataArray.length; i += 1) {
            const norm = (dataArray[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / dataArray.length);

          if (rms >= SPEECH_RMS_THRESHOLD) {
            speechStarted = true;
            speechAccumMs += POLL_MS;
            silenceAfterSpeechMs = 0;
          } else if (speechStarted) {
            silenceAfterSpeechMs += POLL_MS;
            if (speechAccumMs >= MIN_SPEECH_MS && silenceAfterSpeechMs >= END_SILENCE_MS) {
              cleanup();
              callbacks.onResult({
                transcripts: [],
                isFinal: true,
                resultId: `local-vad:${sessionId}:${Date.now()}`,
                mode: 'voice-activity',
              });
            }
          }
        }, POLL_MS);

        maxTimeout = setTimeout(() => {
          if (cancelled) return;
          const hadEnoughSpeech = speechAccumMs >= MIN_SPEECH_MS;
          cleanup();
          if (hadEnoughSpeech) {
            callbacks.onResult({
              transcripts: [],
              isFinal: true,
              resultId: `local-vad:${sessionId}:${Date.now()}`,
              mode: 'voice-activity',
            });
          } else {
            callbacks.onError('no-speech');
          }
        }, 9000);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        cleanup();
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          callbacks.onError('not-allowed');
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          callbacks.onError('audio-capture');
        } else {
          callbacks.onError('unknown');
        }
      });
  };

  return {
    kind: 'web',
    isSupported() {
      return getSpeechCtor() !== null || hasLocalMicApi();
    },
    start(callbacks) {
      this.stop();
      sessionCounter += 1;
      const currentSession = sessionCounter;

      // On Brave or browsers without Web Speech API, go straight to private local mic voice detection
      if (preferLocalVoiceMode && hasLocalMicApi()) {
        startLocalVoiceActivity(currentSession, callbacks);
        return true;
      }

      const Ctor = getSpeechCtor();
      if (!Ctor) {
        if (hasLocalMicApi()) {
          startLocalVoiceActivity(currentSession, callbacks);
          return true;
        }
        return false;
      }

      try {
        const instance = new Ctor();
        active = instance;
        let deliveredFinal = false;

        instance.lang = 'en-US';
        instance.continuous = false;
        instance.interimResults = true;
        instance.maxAlternatives = 3;

        instance.onresult = (event) => {
          if (active !== instance || deliveredFinal) return;
          const idx = event.resultIndex ?? 0;
          const result = event.results[idx] ?? event.results[event.results.length - 1];
          if (!result) return;
          const isFinal = Boolean(result.isFinal);
          const transcripts: string[] = [];
          for (let i = 0; i < result.length; i += 1) {
            const item = result[i];
            if (item?.transcript) transcripts.push(item.transcript);
          }
          if (isFinal) {
            deliveredFinal = true;
            active = null;
          }
          callbacks.onResult({
            transcripts,
            isFinal,
            resultId: `${currentSession}:${idx}:${isFinal ? 'f' : 'i'}:${transcripts[0] ?? ''}`,
            mode: 'transcript',
          });
        };

        instance.onerror = (event) => {
          if (active !== instance) return;
          active = null;
          const code = mapBrowserSpeechError(event?.error);
          // If browser blocks cloud speech service (e.g. Brave network error while online), switch to local mic voice mode
          if (
            (code === 'network' || code === 'service-not-allowed') &&
            hasLocalMicApi()
          ) {
            preferLocalVoiceMode = true;
            startLocalVoiceActivity(currentSession, callbacks);
            return;
          }
          callbacks.onError(code);
        };

        instance.onend = () => {
          if (active !== instance) return;
          active = null;
          callbacks.onEnd();
        };

        instance.start();
        return true;
      } catch {
        active = null;
        if (hasLocalMicApi()) {
          preferLocalVoiceMode = true;
          startLocalVoiceActivity(currentSession, callbacks);
          return true;
        }
        return false;
      }
    },
    stop() {
      stopLocalVad();
      const prev = active;
      active = null;
      if (prev) {
        try {
          prev.abort();
        } catch {
          // Ignore abort errors on already-ended sessions
        }
      }
    },
  };
}

const PREFERRED_VOICE_PATTERNS = [
  /aria.*natural/i,
  /jenny.*natural/i,
  /ava.*(natural|enhanced|premium)/i,
  /emma.*natural/i,
  /sonia.*natural/i,
  /libby.*natural/i,
  /samantha/i,
  /google us english/i,
  /google uk english female/i,
  /andrew.*natural/i,
  /brian.*natural/i,
  /guy.*natural/i,
  /ryan.*natural/i,
  /karen|moira|tessa/i,
  /natural/i,
  /neural/i,
  /enhanced|premium/i,
  /online/i,
  /zira|hazel|susan|catherine|linda/i,
];

const ROBOTIC_VOICE_PATTERN =
  /\b(david|mark|george|richard|sean|espeak|zarvox|bubbles|bells|albert|boing|trinoids|whisper|bad news|good news|bahh|cellos|deranged|hysterical|jester|organ|superstar|wobble|fred|ralph|junior|kathy)\b/i;

function pickWarmEnglishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;
  const englishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const pool = englishVoices.length > 0 ? englishVoices : voices;

  // First pass: prefer humanized neural/natural/female voices while avoiding legacy robotic SAPI5 voices
  const nonRobotic = pool.filter((v) => !ROBOTIC_VOICE_PATTERN.test(v.name));
  const searchPool = nonRobotic.length > 0 ? nonRobotic : pool;

  for (const pattern of PREFERRED_VOICE_PATTERNS) {
    const match = searchPool.find((v) => pattern.test(v.name));
    if (match) return match;
  }
  return searchPool[0] ?? pool[0] ?? null;
}

/**
 * Clip-first humanized TTS adapter:
 * 1. Plays pre-generated Apache-2.0 Kokoro-82M human voice MP3 clip when available for curated affirmations
 *    (consistent warm studio voice across Brave, Chrome, Safari, Android, and iOS).
 * 2. Falls back seamlessly to warm neural/female OS/browser speechSynthesis (actively avoiding legacy
 *    robotic SAPI5 voices like Microsoft David) for custom or extended affirmations.
 */
export function createWebTtsAdapter(): TtsAdapter {
  let speaking = false;
  let activeUtterance: SpeechSynthesisUtterance | null = null;
  // Persist ONE shared HTMLAudioElement across the whole session:
  // On iOS Safari, once this single element is played inside the user's tap gesture,
  // reusing it (changing `src` or rewinding `currentTime = 0`) inside timers for rounds 2..5
  // stays unlocked and never hits NotAllowedError!
  let sharedAudio: HTMLAudioElement | null = null;
  let activeClipUrl: string | null = null;
  let startWatchdog: ReturnType<typeof setTimeout> | null = null;
  let maxWatchdog: ReturnType<typeof setTimeout> | null = null;
  let playToken = 0;

  const clearWatchdogs = () => {
    if (startWatchdog) {
      clearTimeout(startWatchdog);
      startWatchdog = null;
    }
    if (maxWatchdog) {
      clearTimeout(maxWatchdog);
      maxWatchdog = null;
    }
  };

  const getSharedAudio = (): HTMLAudioElement | null => {
    if (typeof Audio === 'undefined') return null;
    if (!sharedAudio) {
      sharedAudio = new Audio();
      sharedAudio.preload = 'auto';
      sharedAudio.setAttribute('playsinline', 'true');
    }
    return sharedAudio;
  };

  // Warm up browser voice list early so Chrome/Edge async Google & Natural voices are ready before first tap
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.getVoices();
    } catch {
      // Ignore environments where getVoices throws before interaction
    }
  }

  const speakWithSynthesis = (text: string, token: number, callbacks?: TtsCallbacks): boolean => {
    clearWatchdogs();
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      speaking = false;
      callbacks?.onError?.();
      return false;
    }
    try {
      // Avoid calling cancel() when idle: on iOS Safari, an unnecessary cancel() right before
      // speak() can cause WebKit to silently drop the immediately queued utterance.
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
      const utterance = new SpeechSynthesisUtterance(text);
      activeUtterance = utterance;
      const preferred = pickWarmEnglishVoice();
      if (preferred) utterance.voice = preferred;
      utterance.rate = 0.9;
      utterance.pitch = 1.02;
      utterance.lang = preferred?.lang || 'en-US';
      speaking = true;

      let didStart = false;
      let settled = false;
      const finish = (isError: boolean) => {
        if (settled || playToken !== token) return;
        settled = true;
        clearWatchdogs();
        activeUtterance = null;
        speaking = false;
        if (isError) {
          callbacks?.onError?.();
        } else {
          callbacks?.onEnd?.();
        }
      };

      utterance.onstart = () => {
        if (playToken !== token || activeUtterance !== utterance) return;
        didStart = true;
        if (startWatchdog) {
          clearTimeout(startWatchdog);
          startWatchdog = null;
        }
        speaking = true;
        callbacks?.onStart?.();
      };
      utterance.onend = () => {
        if (activeUtterance !== utterance) return;
        finish(false);
      };
      utterance.onerror = () => {
        if (activeUtterance !== utterance) return;
        finish(true);
      };

      // Safety watchdog: iOS Safari can silently drop speechSynthesis outside a direct tap
      // without firing onstart/onend/onerror. Advance cleanly instead of freezing Auto-Flow.
      startWatchdog = setTimeout(() => {
        if (!didStart && playToken === token && !settled) {
          finish(true);
        }
      }, 2800);
      maxWatchdog = setTimeout(() => {
        if (playToken === token && !settled) {
          finish(false);
        }
      }, 14000);

      window.speechSynthesis.speak(utterance);
      return true;
    } catch {
      clearWatchdogs();
      activeUtterance = null;
      speaking = false;
      return false;
    }
  };

  const playClipOnSharedAudio = (
    clipUrl: string,
    fallbackText: string,
    token: number,
    callbacks?: TtsCallbacks
  ): boolean => {
    const audio = getSharedAudio();
    if (!audio) {
      return speakWithSynthesis(fallbackText, token, callbacks);
    }

    try {
      let didStart = false;
      let settled = false;
      const finish = (isError: boolean) => {
        if (settled || playToken !== token) return;
        settled = true;
        clearWatchdogs();
        speaking = false;
        if (isError) {
          speakWithSynthesis(fallbackText, token, callbacks);
        } else {
          callbacks?.onEnd?.();
        }
      };

      audio.onplaying = () => {
        if (playToken !== token || settled) return;
        didStart = true;
        if (startWatchdog) {
          clearTimeout(startWatchdog);
          startWatchdog = null;
        }
        speaking = true;
        callbacks?.onStart?.();
      };
      audio.onended = () => {
        finish(false);
      };
      audio.onerror = () => {
        finish(true);
      };

      const isSameLoadedClip = activeClipUrl === clipUrl && audio.readyState >= 2;
      if (isSameLoadedClip) {
        // Same affirmation repeating across rounds 2..5: rewind immediately without reloading
        audio.currentTime = 0;
      } else {
        activeClipUrl = clipUrl;
        audio.src = clipUrl;
        audio.load();
      }
      speaking = true;

      // Safety watchdogs prevent Auto-Flow from ever stalling if iOS suspends audio mid-session
      startWatchdog = setTimeout(() => {
        if (!didStart && playToken === token && !settled) {
          finish(true);
        }
      }, 3500);
      maxWatchdog = setTimeout(() => {
        if (playToken === token && !settled) {
          finish(false);
        }
      }, 15000);

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          finish(true);
        });
      }
      return true;
    } catch {
      clearWatchdogs();
      return speakWithSynthesis(fallbackText, token, callbacks);
    }
  };

  return {
    kind: 'web',
    isSupported() {
      return (
        typeof window !== 'undefined' &&
        (typeof Audio !== 'undefined' || 'speechSynthesis' in window)
      );
    },
    isSpeaking() {
      return (
        speaking ||
        Boolean(sharedAudio && !sharedAudio.paused && !sharedAudio.ended) ||
        (typeof window !== 'undefined' &&
          'speechSynthesis' in window &&
          Boolean(window.speechSynthesis.speaking))
      );
    },
    speak(text, callbacks) {
      if (!this.isSupported()) return false;
      this.cancel();
      playToken += 1;
      const token = playToken;

      // 1. Pre-generated bundled Kokoro-82M af_heart MP3 for curated affirmations
      const clipUrl = getCuratedAffirmationAudioUrl(text);
      if (clipUrl) {
        return playClipOnSharedAudio(clipUrl, text, token, callbacks);
      }

      // 2. Already-cached custom Kokoro-82M af_heart clip (instant synchronous playback!)
      const cachedCustomUrl = getCachedCustomVoiceUrlSync(text);
      if (cachedCustomUrl) {
        return playClipOnSharedAudio(cachedCustomUrl, text, token, callbacks);
      }

      // 3. Synthesize custom affirmation once via `/api/tts` (Kokoro-82M af_heart, cached in IndexedDB)
      //    when studio `/api/tts` is available. When unconfigured on this host, fall back SYNCHRONOUSLY
      //    inside the user's tap gesture so iOS Safari & Android Chrome speak immediately with zero hang.
      if (
        typeof Audio !== 'undefined' &&
        import.meta.env.MODE !== 'test' &&
        isCustomTtsApiAvailableSync()
      ) {
        speaking = true;
        callbacks?.onPreparing?.();
        void ensureCustomVoiceAudioUrl(text).then((customUrl) => {
          if (playToken !== token) return;
          if (customUrl) {
            playClipOnSharedAudio(customUrl, text, token, callbacks);
          } else {
            speakWithSynthesis(text, token, callbacks);
          }
        });
        return true;
      }

      return speakWithSynthesis(text, token, callbacks);
    },
    speakCoachPrompt(prompt, callbacks) {
      if (!this.isSupported()) return false;
      const spec = COACH_PROMPTS[prompt];
      this.cancel();
      playToken += 1;
      const token = playToken;

      return playClipOnSharedAudio(spec.url, spec.fallbackText, token, callbacks);
    },
    primeSynthesisForGesture() {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.getVoices();
        const primer = new SpeechSynthesisUtterance(' ');
        primer.volume = 0;
        primer.rate = 2;
        window.speechSynthesis.speak(primer);
      } catch {
        // Ignore browsers that restrict priming
      }
    },
    primeAudioForGesture() {
      const audio = getSharedAudio();
      if (!audio || activeClipUrl) return;
      try {
        // Tiny 1-sample silent WAV data URI unlocks the shared HTMLAudioElement on iOS Safari
        audio.src =
          'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
        const p = audio.play();
        if (p && typeof p.then === 'function') {
          void p
            .then(() => {
              if (!speaking) audio.pause();
            })
            .catch(() => {});
        }
      } catch {
        // Ignore unlock errors
      }
    },
    cancel() {
      playToken += 1;
      clearWatchdogs();
      activeUtterance = null;
      speaking = false;
      if (sharedAudio) {
        try {
          sharedAudio.onplaying = null;
          sharedAudio.onended = null;
          sharedAudio.onerror = null;
          sharedAudio.pause();
          sharedAudio.currentTime = 0;
        } catch {
          // Ignore pause/seek errors when not yet loaded
        }
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
            window.speechSynthesis.cancel();
          }
        } catch {
          // Ignore cancel errors
        }
      }
    },
  };
}

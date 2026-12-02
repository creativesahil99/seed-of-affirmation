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
}

export interface SpeechRecognitionCallbacks {
  onResult: (payload: SpeechRecognitionResultPayload) => void;
  onError: (code: SpeechErrorCode) => void;
  onEnd: () => void;
}

export interface SpeechRecognitionAdapter {
  readonly kind: 'web' | 'native' | 'simulated';
  isSupported(): boolean;
  start(callbacks: SpeechRecognitionCallbacks): boolean;
  stop(): void;
}

export interface TtsCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

export interface TtsAdapter {
  readonly kind: 'web' | 'native' | 'simulated';
  isSupported(): boolean;
  isSpeaking(): boolean;
  speak(text: string, callbacks?: TtsCallbacks): boolean;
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

export function createWebSpeechAdapter(): SpeechRecognitionAdapter {
  let active: BrowserSpeechRecognitionInstance | null = null;
  let sessionCounter = 0;

  return {
    kind: 'web',
    isSupported() {
      return getSpeechCtor() !== null;
    },
    start(callbacks) {
      const Ctor = getSpeechCtor();
      if (!Ctor) return false;
      this.stop();

      try {
        const instance = new Ctor();
        active = instance;
        sessionCounter += 1;
        const currentSession = sessionCounter;
        let deliveredFinal = false;

        instance.lang = 'en-US';
        instance.continuous = false;
        instance.interimResults = false;
        instance.maxAlternatives = 3;

        instance.onresult = (event) => {
          if (active !== instance || deliveredFinal) return;
          const idx = event.resultIndex ?? 0;
          const result = event.results[idx] ?? event.results[0];
          if (!result) return;
          const isFinal = result.isFinal !== false;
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
            resultId: `${currentSession}:${idx}:${transcripts[0] ?? ''}`,
          });
        };

        instance.onerror = (event) => {
          if (active !== instance) return;
          active = null;
          callbacks.onError(mapBrowserSpeechError(event?.error));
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
        return false;
      }
    },
    stop() {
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

export function createWebTtsAdapter(): TtsAdapter {
  let speaking = false;
  let activeUtterance: SpeechSynthesisUtterance | null = null;

  return {
    kind: 'web',
    isSupported() {
      return typeof window !== 'undefined' && 'speechSynthesis' in window;
    },
    isSpeaking() {
      return speaking || (this.isSupported() && Boolean(window.speechSynthesis.speaking));
    },
    speak(text, callbacks) {
      if (!this.isSupported()) return false;
      try {
        this.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        activeUtterance = utterance;
        utterance.rate = 0.85;
        utterance.lang = 'en-US';
        speaking = true;

        utterance.onstart = () => {
          if (activeUtterance !== utterance) return;
          speaking = true;
          callbacks?.onStart?.();
        };
        utterance.onend = () => {
          if (activeUtterance !== utterance) return;
          activeUtterance = null;
          speaking = false;
          callbacks?.onEnd?.();
        };
        utterance.onerror = () => {
          if (activeUtterance !== utterance) return;
          activeUtterance = null;
          speaking = false;
          callbacks?.onError?.();
        };

        window.speechSynthesis.speak(utterance);
        return true;
      } catch {
        activeUtterance = null;
        speaking = false;
        return false;
      }
    },
    cancel() {
      activeUtterance = null;
      speaking = false;
      if (!this.isSupported()) return;
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel errors
      }
    },
  };
}

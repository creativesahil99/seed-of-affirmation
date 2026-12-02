export interface SpeechRecognitionCallbacks {
  onTranscripts: (transcripts: string[]) => void;
  onError: (reason: string) => void;
  onEnd: () => void;
}

export interface SpeechRecognitionAdapter {
  isSupported(): boolean;
  start(callbacks: SpeechRecognitionCallbacks): boolean;
  stop(): void;
}

export interface TtsAdapter {
  isSupported(): boolean;
  speak(text: string): boolean;
  cancel(): void;
}

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
}

interface BrowserSpeechRecognitionResult {
  readonly length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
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

export function createWebSpeechAdapter(): SpeechRecognitionAdapter {
  let active: BrowserSpeechRecognitionInstance | null = null;

  return {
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
        instance.lang = 'en-US';
        instance.continuous = false;
        instance.interimResults = false;
        instance.maxAlternatives = 3;

        instance.onresult = (event) => {
          if (active !== instance) return;
          const result = event.results[0];
          const transcripts: string[] = [];
          if (result) {
            for (let i = 0; i < result.length; i += 1) {
              const item = result[i];
              if (item?.transcript) transcripts.push(item.transcript);
            }
          }
          active = null;
          callbacks.onTranscripts(transcripts);
        };

        instance.onerror = (event) => {
          if (active !== instance) return;
          active = null;
          callbacks.onError(event?.error ?? 'unknown');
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
  return {
    isSupported() {
      return typeof window !== 'undefined' && 'speechSynthesis' in window;
    },
    speak(text) {
      if (!this.isSupported()) return false;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 0.85;
        utterance.lang = 'en-US';
        window.speechSynthesis.speak(utterance);
        return true;
      } catch {
        return false;
      }
    },
    cancel() {
      if (!this.isSupported()) return;
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel errors
      }
    },
  };
}

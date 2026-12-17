import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { getCuratedAffirmationAudioUrl } from '../../domain/affirmations';
import {
  ensureCustomVoiceAudioUrl,
  getCachedCustomVoiceUrlSync,
  isCustomTtsApiAvailableSync,
} from '../speech/customVoiceCache';
import {
  COACH_PROMPTS,
  type CoachPromptKey,
  type SpeechRecognitionAdapter,
  type SpeechRecognitionCallbacks,
  type TtsAdapter,
  type TtsCallbacks,
} from '../speech/speechAdapter';
import { isNativePlatform } from './platform';

export function createNativeSpeechAdapter(): SpeechRecognitionAdapter {
  let activeSession = 0;
  let running = false;

  return {
    kind: 'native',
    isSupported() {
      return isNativePlatform();
    },
    start(callbacks: SpeechRecognitionCallbacks) {
      if (!isNativePlatform()) return false;
      this.stop();

      activeSession += 1;
      const sessionId = activeSession;
      running = true;

      void (async () => {
        try {
          const { available } = await SpeechRecognition.available();
          if (activeSession !== sessionId) return;
          if (!available) {
            running = false;
            callbacks.onError('unsupported');
            return;
          }

          let perms = await SpeechRecognition.checkPermissions();
          if (perms.speechRecognition !== 'granted') {
            perms = await SpeechRecognition.requestPermissions();
          }
          if (activeSession !== sessionId) return;
          if (perms.speechRecognition !== 'granted') {
            running = false;
            callbacks.onError('not-allowed');
            return;
          }

          const result = await SpeechRecognition.start({
            language: 'en-US',
            maxResults: 3,
            prompt: 'Speak your affirmation gently',
            partialResults: false,
            popup: false,
          });
          if (activeSession !== sessionId) return;
          running = false;

          const matches = result?.matches ?? [];
          if (matches.length > 0) {
            callbacks.onResult({
              transcripts: matches,
              isFinal: true,
              resultId: `native:${sessionId}:${matches[0]}`,
            });
          } else {
            callbacks.onError('no-speech');
          }
        } catch (err) {
          if (activeSession !== sessionId) return;
          running = false;
          const message = err instanceof Error ? err.message.toLowerCase() : '';
          if (message.includes('permission') || message.includes('denied')) {
            callbacks.onError('not-allowed');
          } else if (message.includes('network')) {
            callbacks.onError('network');
          } else if (message.includes('no match') || message.includes('speech')) {
            callbacks.onError('no-speech');
          } else {
            callbacks.onError('unknown');
          }
        }
      })();

      return true;
    },
    stop() {
      activeSession += 1;
      if (running) {
        running = false;
        void SpeechRecognition.stop().catch(() => {});
      }
    },
  };
}

export function createNativeTtsAdapter(): TtsAdapter {
  let speaking = false;
  let activeToken = 0;
  let activeAudio: HTMLAudioElement | null = null;

  const speakNativeEngine = (text: string, token: number, callbacks?: TtsCallbacks) => {
    void TextToSpeech.speak({
      text,
      lang: 'en-US',
      rate: 0.88,
      pitch: 1.0,
      volume: 1.0,
      category: 'ambient',
    })
      .then(() => {
        if (activeToken !== token) return;
        speaking = false;
        callbacks?.onEnd?.();
      })
      .catch(() => {
        if (activeToken !== token) return;
        speaking = false;
        callbacks?.onError?.();
      });
  };

  return {
    kind: 'native',
    isSupported() {
      return isNativePlatform();
    },
    isSpeaking() {
      return speaking || Boolean(activeAudio && !activeAudio.paused);
    },
    speak(text: string, callbacks?: TtsCallbacks) {
      if (!isNativePlatform()) return false;
      this.cancel();

      activeToken += 1;
      const token = activeToken;
      speaking = true;

      /** Plays a studio Kokoro `af_heart` clip; falls back to the device voice only if playback fails. */
      const playStudioClip = (url: string): boolean => {
        if (typeof Audio === 'undefined') return false;
        try {
          const audio = new Audio(url);
          activeAudio = audio;
          audio.onplaying = () => {
            if (activeToken !== token) return;
            callbacks?.onStart?.();
          };
          audio.onended = () => {
            if (activeToken !== token) return;
            activeAudio = null;
            speaking = false;
            callbacks?.onEnd?.();
          };
          audio.onerror = () => {
            if (activeToken !== token) return;
            activeAudio = null;
            callbacks?.onStart?.();
            speakNativeEngine(text, token, callbacks);
          };
          void audio.play().catch(() => {
            if (activeToken !== token) return;
            activeAudio = null;
            callbacks?.onStart?.();
            speakNativeEngine(text, token, callbacks);
          });
          return true;
        } catch {
          activeAudio = null;
          return false;
        }
      };

      // 1. Bundled human studio clip for the 60 curated affirmations
      const clipUrl = getCuratedAffirmationAudioUrl(text);
      if (clipUrl && playStudioClip(clipUrl)) return true;

      // 2. Custom affirmation already synthesized & cached on this device (instant, offline)
      const cachedCustomUrl = getCachedCustomVoiceUrlSync(text);
      if (cachedCustomUrl && playStudioClip(cachedCustomUrl)) return true;

      // 3. Custom affirmation: synthesize once in the SAME Kokoro-82M `af_heart` voice as the
      //    built-in affirmations (Botanical loader shows meanwhile), cache permanently, then play.
      //    The device voice is used only when offline or the voice server is unreachable.
      if (typeof Audio !== 'undefined' && isCustomTtsApiAvailableSync()) {
        callbacks?.onPreparing?.();
        void ensureCustomVoiceAudioUrl(text).then((customUrl) => {
          if (activeToken !== token) return;
          if (customUrl && playStudioClip(customUrl)) return;
          callbacks?.onStart?.();
          speakNativeEngine(text, token, callbacks);
        });
        return true;
      }

      callbacks?.onStart?.();
      speakNativeEngine(text, token, callbacks);
      return true;
    },
    speakCoachPrompt(prompt: CoachPromptKey, callbacks?: TtsCallbacks) {
      if (!isNativePlatform()) return false;
      const spec = COACH_PROMPTS[prompt];
      this.cancel();
      activeToken += 1;
      const token = activeToken;
      speaking = true;

      if (typeof Audio !== 'undefined') {
        try {
          const audio = new Audio(spec.url);
          activeAudio = audio;
          audio.onplaying = () => {
            if (activeToken !== token) return;
            callbacks?.onStart?.();
          };
          audio.onended = () => {
            if (activeToken !== token) return;
            activeAudio = null;
            speaking = false;
            callbacks?.onEnd?.();
          };
          audio.onerror = () => {
            if (activeToken !== token) return;
            activeAudio = null;
            speakNativeEngine(spec.fallbackText, token, callbacks);
          };
          void audio.play().catch(() => {
            if (activeToken !== token) return;
            activeAudio = null;
            speakNativeEngine(spec.fallbackText, token, callbacks);
          });
          return true;
        } catch {
          activeAudio = null;
        }
      }
      callbacks?.onStart?.();
      speakNativeEngine(spec.fallbackText, token, callbacks);
      return true;
    },
    cancel() {
      activeToken += 1;
      if (activeAudio) {
        try {
          activeAudio.pause();
          activeAudio.currentTime = 0;
        } catch {
          // Ignore pause errors
        }
        activeAudio = null;
      }
      if (speaking) {
        speaking = false;
        void TextToSpeech.stop().catch(() => {});
      }
    },
  };
}

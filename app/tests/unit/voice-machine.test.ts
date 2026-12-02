import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AFFIRMATION_SETS,
  getCuratedAffirmationAudioUrl,
  INTENTION_KEYS,
} from '../../src/domain/affirmations';
import { createFreshState } from '../../src/domain/migration';
import { matchSpokenAffirmation } from '../../src/domain/ritual';
import {
  BGM_OPTIONS,
  GARDEN_BGM_URL,
  resolveAffirmationBgmUrl,
  type SoundCue,
} from '../../src/services/audio/soundAdapter';
import { getRendererModeForSlot } from '../../src/services/motion/riveBoundary';
import {
  COACH_PROMPTS,
  type SpeechRecognitionAdapter,
  type SpeechRecognitionCallbacks,
  type TtsAdapter,
  type TtsCallbacks,
} from '../../src/services/speech/speechAdapter';
import {
  configureMediaAdapters,
  resetMediaAdaptersToWeb,
  useAppStore,
} from '../../src/store/useAppStore';

function createSimulatedSpeechAdapter(supported = true) {
  let latestCallbacks: SpeechRecognitionCallbacks | null = null;
  let active = false;

  const adapter: SpeechRecognitionAdapter = {
    kind: 'simulated',
    isSupported: () => supported,
    start: (callbacks) => {
      if (!supported) return false;
      latestCallbacks = callbacks;
      active = true;
      return true;
    },
    stop: () => {
      active = false;
      latestCallbacks = null;
    },
  };

  return {
    adapter,
    isActive: () => active,
    emitResult: (
      transcripts: string[],
      resultId: string,
      isFinal = true,
      mode: 'transcript' | 'voice-activity' = 'transcript'
    ) => {
      latestCallbacks?.onResult({ transcripts, resultId, isFinal, mode });
    },
    emitError: (code: Parameters<SpeechRecognitionCallbacks['onError']>[0]) => {
      latestCallbacks?.onError(code);
    },
    emitEnd: () => {
      latestCallbacks?.onEnd();
    },
  };
}

function createSimulatedTtsAdapter(supported = true) {
  let speaking = false;
  let latestCallbacks: TtsCallbacks | undefined;

  const adapter: TtsAdapter = {
    kind: 'simulated',
    isSupported: () => supported,
    isSpeaking: () => speaking,
    speak: (_text, callbacks) => {
      if (!supported) return false;
      speaking = true;
      latestCallbacks = callbacks;
      callbacks?.onStart?.();
      return true;
    },
    cancel: () => {
      speaking = false;
      latestCallbacks = undefined;
    },
  };

  return {
    adapter,
    finishSpeaking: () => {
      speaking = false;
      latestCallbacks?.onEnd?.();
    },
  };
}

describe('Phase 03 simulated speech, anti-self-count, sound, and motion boundaries', () => {
  let playedCues: Array<{ cue: SoundCue; enabled: boolean }> = [];

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-02T09:00:00Z'));
    playedCues = [];
    window.localStorage.clear();
    useAppStore.setState({
      hydrated: true,
      data: createFreshState('UTC'),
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
      pageHidden: false,
      lastReminderDay: '',
    });
  });

  afterEach(() => {
    resetMediaAdaptersToWeb();
    vi.useRealTimers();
  });

  it('counts matching interim/final utterances quickly and deduplicates rapid duplicate events', () => {
    const speech = createSimulatedSpeechAdapter(true);
    const tts = createSimulatedTtsAdapter(true);
    configureMediaAdapters({
      speech: speech.adapter,
      tts: tts.adapter,
      sound: {
        play: (cue, enabled) => playedCues.push({ cue, enabled }),
        setAmbience: () => {},
        stopAmbience: () => {},
      },
    });

    const store = useAppStore.getState();
    store.beginRitual(false);
    store.startRitualDraft();
    const activeQuote = useAppStore.getState().data.draft!.quote!;

    useAppStore.getState().toggleMic();
    expect(useAppStore.getState().listening).toBe(true);
    expect(useAppStore.getState().voiceState).toBe('listening');

    // Early partial non-matching interim word does not count or error out
    speech.emitResult(['I am'], 'session-1:0', false);
    expect(useAppStore.getState().data.draft?.n).toBe(0);
    expect(useAppStore.getState().listening).toBe(true);

    // Matching interim result counts immediately without waiting for slow silence finalization
    speech.emitResult([activeQuote], 'session-1:1', false);
    expect(useAppStore.getState().data.draft?.n).toBe(1);
    expect(useAppStore.getState().repPulse).toBe(1);

    // Rapid duplicate event within cooldown is ignored
    useAppStore.getState().toggleMic();
    speech.emitResult([activeQuote], 'session-1:2', true);
    expect(useAppStore.getState().data.draft?.n).toBe(1);

    // After cooldown passes, next spoken utterance counts cleanly
    vi.advanceTimersByTime(600);
    speech.emitResult([activeQuote], 'session-1:3', true);
    expect(useAppStore.getState().data.draft?.n).toBe(2);
  });

  it('prevents TTS read-aloud from self-counting via mutual exclusion and quiescence guard', () => {
    const speech = createSimulatedSpeechAdapter(true);
    const tts = createSimulatedTtsAdapter(true);
    configureMediaAdapters({ speech: speech.adapter, tts: tts.adapter });

    useAppStore.getState().beginRitual(false);
    useAppStore.getState().startRitualDraft();
    const activeQuote = useAppStore.getState().data.draft!.quote!;

    // Start TTS playback
    useAppStore.getState().hearAffirmation();
    expect(useAppStore.getState().speakingTts).toBe(true);
    expect(useAppStore.getState().voiceState).toBe('speaking_tts');
    expect(speech.isActive()).toBe(false);

    // Tapping mic while TTS is speaking stops TTS and waits quiescence window before listening
    useAppStore.getState().toggleMic();
    expect(useAppStore.getState().speakingTts).toBe(false);
    expect(speech.isActive()).toBe(false);

    // After quiescence window (250ms), mic starts cleanly
    vi.advanceTimersByTime(260);
    expect(speech.isActive()).toBe(true);
    expect(useAppStore.getState().listening).toBe(true);

    // Now speaking counts normally
    vi.advanceTimersByTime(500);
    speech.emitResult([activeQuote], 'after-tts:1', true);
    expect(useAppStore.getState().data.draft?.n).toBe(1);
  });

  it('handles permission denied, offline network error, and unsupported browsers while preserving manual fallback', () => {
    const speech = createSimulatedSpeechAdapter(true);
    const tts = createSimulatedTtsAdapter(true);
    configureMediaAdapters({ speech: speech.adapter, tts: tts.adapter });

    useAppStore.getState().beginRitual(false);
    useAppStore.getState().startRitualDraft();

    useAppStore.getState().toggleMic();
    speech.emitError('not-allowed');
    expect(useAppStore.getState().voiceState).toBe('permission_denied');
    expect(useAppStore.getState().speechStatus).toMatch(/permission was not granted/i);

    useAppStore.getState().toggleMic();
    speech.emitError('network');
    expect(useAppStore.getState().voiceState).toBe('error');
    expect(useAppStore.getState().speechStatus).toMatch(/offline/i);

    // Manual fallback always works immediately regardless of speech error
    useAppStore.getState().countRepetition();
    expect(useAppStore.getState().data.draft?.n).toBe(1);

    // Unsupported browser path
    const unsupportedSpeech = createSimulatedSpeechAdapter(false);
    configureMediaAdapters({ speech: unsupportedSpeech.adapter, tts: tts.adapter });
    useAppStore.getState().toggleMic();
    expect(useAppStore.getState().voiceState).toBe('unsupported');
  });

  it('tolerates common ASR homophones and minor accent edits while rejecting unrelated speech', () => {
    expect(
      matchSpokenAffirmation('I am allowed to feel at peace.', ['I am aloud to feel at piece'])
    ).toBe(true);
    expect(
      matchSpokenAffirmation('I deserve patience and kindness.', [
        'I deserve patients and kindnes',
      ])
    ).toBe(true);
    expect(
      matchSpokenAffirmation('I am allowed to feel at peace.', ['the weather is sunny today'])
    ).toBe(false);
  });

  it('keeps optional sound muted by default and defaults motion renderer to SVG without cleared Rive files', () => {
    const speech = createSimulatedSpeechAdapter(true);
    const tts = createSimulatedTtsAdapter(true);
    configureMediaAdapters({
      speech: speech.adapter,
      tts: tts.adapter,
      sound: {
        play: (cue, enabled) => playedCues.push({ cue, enabled }),
        setAmbience: () => {},
        stopAmbience: () => {},
      },
    });

    expect(useAppStore.getState().data.sound).toBe(false);
    expect(getRendererModeForSlot('ritual-pot-growth')).toBe('svg');
    expect(getRendererModeForSlot('hand-transplant')).toBe('svg');
    expect(getRendererModeForSlot('garden-ambience')).toBe('svg');

    useAppStore.getState().beginRitual(false);
    useAppStore.getState().startRitualDraft();
    useAppStore.getState().countRepetition();
    expect(playedCues.at(-1)).toEqual({ cue: 'seed-drop', enabled: false });

    useAppStore.getState().toggleSound();
    expect(useAppStore.getState().data.sound).toBe(true);
    expect(playedCues.at(-1)).toEqual({ cue: 'repetition', enabled: true });
  });

  it('accepts local on-device voice-activity fallback results for browsers blocking cloud ASR (e.g. Brave)', () => {
    const speech = createSimulatedSpeechAdapter(true);
    const tts = createSimulatedTtsAdapter(true);
    configureMediaAdapters({ speech: speech.adapter, tts: tts.adapter });

    useAppStore.getState().beginRitual(false);
    useAppStore.getState().startRitualDraft();
    useAppStore.getState().toggleMic();

    speech.emitResult([], 'local-vad:1:100', true, 'voice-activity');
    expect(useAppStore.getState().data.draft?.n).toBe(1);
    expect(useAppStore.getState().repPulse).toBe(1);
  });

  it('maps every curated affirmation to a bundled Kokoro-82M human MP3 clip on disk', () => {
    let checked = 0;
    for (const intention of INTENTION_KEYS) {
      for (const quote of AFFIRMATION_SETS[intention]) {
        const clipUrl = getCuratedAffirmationAudioUrl(quote);
        expect(clipUrl).toMatch(/^\/audio\/affirmations\/[a-z0-9-]+\.mp3$/);
        const filePath = path.resolve(process.cwd(), 'public', clipUrl!.replace(/^\//, ''));
        expect(fs.existsSync(filePath)).toBe(true);
        expect(fs.statSync(filePath).size).toBeGreaterThan(5_000);
        checked += 1;
      }
    }
    expect(checked).toBe(25);
    expect(getCuratedAffirmationAudioUrl('A future custom AI affirmation')).toBeNull();
  });

  it('bundles all 4 meditation coach MP3s and all 5 optimized ambient BGM MP3s, plus No BGM option', () => {
    for (const spec of Object.values(COACH_PROMPTS)) {
      const p = path.resolve(process.cwd(), 'public', spec.url.replace(/^\//, ''));
      expect(fs.existsSync(p)).toBe(true);
      expect(fs.statSync(p).size).toBeGreaterThan(5_000);
    }

    const bgmPaths = [
      resolveAffirmationBgmUrl('white-noise', 'Self-love'),
      resolveAffirmationBgmUrl('deep-affirm', 'Self-love'),
      resolveAffirmationBgmUrl('meditation', 'Self-love'),
      resolveAffirmationBgmUrl('birds-nature', 'Self-love'),
      GARDEN_BGM_URL,
    ];
    for (const rel of bgmPaths) {
      expect(rel).toBeTruthy();
      const p = path.resolve(process.cwd(), 'public', rel!.replace(/^\//, ''));
      expect(fs.existsSync(p)).toBe(true);
      expect(fs.statSync(p).size).toBeGreaterThan(100_000);
    }

    expect(resolveAffirmationBgmUrl('none', 'Self-love')).toBeNull();
    expect(BGM_OPTIONS.some((o) => o.id === 'none')).toBe(true);
  });

  it('runs hands-free guided eyes-closed coach (DND modal -> intro -> breath SFX -> repeat -> listen)', () => {
    const speech = createSimulatedSpeechAdapter(true);
    const tts = createSimulatedTtsAdapter(true);
    configureMediaAdapters({
      speech: speech.adapter,
      tts: tts.adapter,
      sound: {
        play: (cue, enabled) => playedCues.push({ cue, enabled }),
        setAmbience: () => {},
        stopAmbience: () => {},
      },
    });

    useAppStore.getState().beginRitual(false);
    useAppStore.getState().startRitualDraft();
    const activeQuote = useAppStore.getState().data.draft!.quote!;

    // Request guided session -> opens DND prep modal first
    useAppStore.getState().requestGuidedSession();
    expect(useAppStore.getState().modal).toEqual({ type: 'dndPrep' });

    // Confirm start -> enters intro, turns session audio on
    useAppStore.getState().startGuidedSession();
    expect(useAppStore.getState().guidedActive).toBe(true);
    expect(useAppStore.getState().guidedPhase).toBe('intro');
    expect(useAppStore.getState().data.sound).toBe(true);

    // Finish intro -> breath phase + breath SFX
    tts.finishSpeaking();
    vi.advanceTimersByTime(600);
    expect(useAppStore.getState().guidedPhase).toBe('breath');
    expect(playedCues.some((c) => c.cue === 'breath' && c.enabled)).toBe(true);

    // Finish breath -> repeat_intro -> coach speaks affirmation -> listen cue + mic opens
    tts.finishSpeaking();
    vi.advanceTimersByTime(950);
    expect(useAppStore.getState().guidedPhase).toBe('repeat_intro');
    tts.finishSpeaking();
    vi.advanceTimersByTime(500);
    expect(useAppStore.getState().guidedPhase).toBe('coach_speaking');

    tts.finishSpeaking();
    vi.advanceTimersByTime(700);
    expect(useAppStore.getState().guidedPhase).toBe('user_listening');
    expect(playedCues.some((c) => c.cue === 'listen-cue' && c.enabled)).toBe(true);
    expect(speech.isActive()).toBe(true);

    // Speaking counts rep 1 cleanly and triggers seed-drop!
    speech.emitResult([activeQuote], 'guided-1', false);
    expect(useAppStore.getState().data.draft?.n).toBe(1);
    expect(playedCues.some((c) => c.cue === 'seed-drop' && c.enabled)).toBe(true);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const nativeSpeak = vi.fn(() => Promise.resolve());
const ensureCustomVoiceAudioUrl = vi.fn<(text: string) => Promise<string | null>>();
const getCachedCustomVoiceUrlSync = vi.fn<(text: string) => string | null>(() => null);
const isCustomTtsApiAvailableSync = vi.fn(() => true);

vi.mock('@capacitor-community/text-to-speech', () => ({
  TextToSpeech: { speak: nativeSpeak, stop: vi.fn(() => Promise.resolve()) },
}));
vi.mock('@capacitor-community/speech-recognition', () => ({ SpeechRecognition: {} }));
vi.mock('../../src/services/native/platform', () => ({
  isNativePlatform: () => true,
  getRuntimePlatform: () => 'ios',
}));
vi.mock('../../src/services/speech/customVoiceCache', () => ({
  ensureCustomVoiceAudioUrl,
  getCachedCustomVoiceUrlSync,
  isCustomTtsApiAvailableSync,
}));

const playedUrls: string[] = [];
class FakeAudio {
  src: string;
  paused = true;
  onplaying: (() => void) | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(src: string) {
    this.src = src;
  }
  play() {
    playedUrls.push(this.src);
    this.paused = false;
    this.onplaying?.();
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
  currentTime = 0;
}

describe('Native (iOS/Android) custom affirmation voice parity', () => {
  beforeEach(() => {
    playedUrls.length = 0;
    nativeSpeak.mockClear();
    ensureCustomVoiceAudioUrl.mockReset();
    getCachedCustomVoiceUrlSync.mockReset().mockReturnValue(null);
    isCustomTtsApiAvailableSync.mockReset().mockReturnValue(true);
    vi.stubGlobal('Audio', FakeAudio);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('synthesizes custom lines in the Kokoro af_heart studio voice instead of the device voice', async () => {
    ensureCustomVoiceAudioUrl.mockResolvedValue('blob:kokoro-af-heart');
    const { createNativeTtsAdapter } = await import('../../src/services/native/nativeSpeechAdapter');
    const adapter = createNativeTtsAdapter();
    const onPreparing = vi.fn();
    const onStart = vi.fn();

    expect(adapter.speak('I am the best', { onPreparing, onStart })).toBe(true);
    expect(onPreparing).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(playedUrls).toEqual(['blob:kokoro-af-heart']));
    expect(ensureCustomVoiceAudioUrl).toHaveBeenCalledWith('I am the best');
    expect(onStart).toHaveBeenCalled();
    expect(nativeSpeak).not.toHaveBeenCalled();
  });

  it('plays an already-cached custom clip instantly without a network round-trip', async () => {
    getCachedCustomVoiceUrlSync.mockReturnValue('blob:cached');
    const { createNativeTtsAdapter } = await import('../../src/services/native/nativeSpeechAdapter');
    createNativeTtsAdapter().speak('I am Universes Favourite');
    expect(playedUrls).toEqual(['blob:cached']);
    expect(ensureCustomVoiceAudioUrl).not.toHaveBeenCalled();
    expect(nativeSpeak).not.toHaveBeenCalled();
  });

  it('falls back to the device voice only when the studio voice cannot be produced (offline)', async () => {
    ensureCustomVoiceAudioUrl.mockResolvedValue(null);
    const { createNativeTtsAdapter } = await import('../../src/services/native/nativeSpeechAdapter');
    createNativeTtsAdapter().speak('I am calm today');
    await vi.waitFor(() => expect(nativeSpeak).toHaveBeenCalledTimes(1));
    expect(playedUrls).toEqual([]);
  });
});

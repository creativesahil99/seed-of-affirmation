import type { BgmTrackId, IntentionKey } from '../../domain/types';

export type SoundCue =
  | 'repetition'
  | 'crystal-chime'
  | 'seed-drop'
  | 'stage-up'
  | 'bloom'
  | 'planting'
  | 'water'
  | 'celebrate'
  | 'breath'
  | 'listen-cue';

export interface GardenAmbienceOptions {
  active: boolean;
  night: boolean;
  plantCount: number;
}

export interface BgmPlaybackOptions {
  active: boolean;
  url: string | null;
  /** Gently lowers volume while coach speaks or mic listens so ambient stays felt without competing */
  ducked?: boolean;
}

export interface SoundAdapter {
  play(cue: SoundCue, enabled: boolean, step?: number): void;
  setAmbience(options: GardenAmbienceOptions): void;
  setBgm?(options: BgmPlaybackOptions): void;
  stopAmbience(): void;
}

export const GARDEN_BGM_URL = '/audio/bgm/bgm-garden-planting.mp3';

export const BGM_OPTIONS: ReadonlyArray<{
  id: BgmTrackId;
  label: string;
  description: string;
}> = [
  { id: 'birds-nature', label: 'Birds & Nature', description: 'Gentle birds chirping (default)' },
  { id: 'auto', label: 'Auto (by intention)', description: 'Matches your chosen intention' },
  { id: 'deep-affirm', label: 'Deep Affirm', description: 'Warm grounding resonance' },
  { id: 'meditation', label: 'Meditation', description: 'Soft calm meditation pad' },
  { id: 'white-noise', label: 'White Noise', description: 'Smooth focus backdrop' },
  { id: 'none', label: 'No BGM (Voice only)', description: 'Just voice & chimes' },
];

const BGM_URLS: Record<Exclude<BgmTrackId, 'auto' | 'none'>, string> = {
  'white-noise': '/audio/bgm/bgm-white-noise.mp3',
  'deep-affirm': '/audio/bgm/bgm-deep-affirm.mp3',
  meditation: '/audio/bgm/bgm-meditation.mp3',
  'birds-nature': '/audio/bgm/bgm-birds-nature.mp3',
};

const INTENTION_DEFAULT_BGM: Record<IntentionKey, Exclude<BgmTrackId, 'auto' | 'none'>> = {
  'Self-love': 'birds-nature',
  Confidence: 'birds-nature',
  Gratitude: 'birds-nature',
  'Inner peace': 'meditation',
  'Personal growth': 'birds-nature',
};

export function resolveAffirmationBgmUrl(
  preference: BgmTrackId,
  intention: IntentionKey
): string | null {
  if (preference === 'none') return null;
  if (preference === 'auto') {
    return BGM_URLS[INTENTION_DEFAULT_BGM[intention]];
  }
  return BGM_URLS[preference] ?? null;
}

function getAudioContextCtor(): (new () => AudioContext) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: new () => AudioContext;
    webkitAudioContext?: new () => AudioContext;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

function createNoiseBuffer(audioCtx: AudioContext, seconds = 4): AudioBuffer {
  const sampleRate = audioCtx.sampleRate;
  const length = Math.floor(sampleRate * seconds);
  const buffer = audioCtx.createBuffer(1, length, sampleRate);
  const output = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    output[i] = (b0 + b1 + b2 + white * 0.02) * 0.7;
  }
  return buffer;
}

const REP_SCALE_HZ = [523.25, 587.33, 659.25, 783.99, 880.0]; // C5, D5, E5, G5, A5 (luminous soft crystal pentatonic)

/**
 * Calm, mobile-audible Web Audio SFX + real looping Ambient BGM player with smooth auto-ducking.
 * Works identically across Web, PWA (iPhone Safari / Android Chrome), and Capacitor WebViews.
 */
export function createWebSoundAdapter(): SoundAdapter {
  let ctx: AudioContext | null = null;
  let noiseBuf: AudioBuffer | null = null;

  // Real looping BGM track state
  let bgmAudio: HTMLAudioElement | null = null;
  let bgmUrl: string | null = null;
  let bgmTargetVol = 0;
  let bgmRampTimer: ReturnType<typeof setInterval> | null = null;

  const ensureContext = (): AudioContext | null => {
    const Ctor = getAudioContextCtor();
    if (!Ctor) return null;
    if (!ctx) ctx = new Ctor();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    if (!noiseBuf) {
      noiseBuf = createNoiseBuffer(ctx, 4.5);
    }
    return ctx;
  };

  const playTone = (
    audioCtx: AudioContext,
    freq: number,
    startOffset: number,
    duration: number,
    peakGain: number,
    type: OscillatorType = 'sine'
  ) => {
    const now = audioCtx.currentTime + startOffset;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  };

  /**
   * Authentic soft crystal / quartz-glass chime:
   * - Luminous pentatonic fundamental (C5 -> A5 across reps 1..5)
   * - Subtle +1.3Hz detuned shimmer sine pair + delicate 2.756x quartz-glass harmonic
   * - Gentle 22ms felt-mallet attack, low-pass warmth, and airy 2.2s decay
   */
  const playCrystalChime = (audioCtx: AudioContext, step = 1) => {
    const idx = Math.max(0, Math.min(REP_SCALE_HZ.length - 1, step - 1));
    const f = REP_SCALE_HZ[idx];
    const now = audioCtx.currentTime;

    const lp = audioCtx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3400, now);
    lp.frequency.exponentialRampToValueAtTime(1400, now + 1.8);

    const master = audioCtx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(0.085, now + 0.022);
    master.gain.exponentialRampToValueAtTime(0.0003, now + 2.2);

    const oscA = audioCtx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.setValueAtTime(f, now);

    const oscB = audioCtx.createOscillator();
    oscB.type = 'sine';
    oscB.frequency.setValueAtTime(f + 1.3, now);
    const gainB = audioCtx.createGain();
    gainB.gain.setValueAtTime(0.55, now);

    const oscGlass = audioCtx.createOscillator();
    oscGlass.type = 'sine';
    oscGlass.frequency.setValueAtTime(f * 2.756, now);
    const gainGlass = audioCtx.createGain();
    gainGlass.gain.setValueAtTime(0.0001, now);
    gainGlass.gain.linearRampToValueAtTime(0.11, now + 0.015);
    gainGlass.gain.exponentialRampToValueAtTime(0.0002, now + 0.65);

    const oscOct = audioCtx.createOscillator();
    oscOct.type = 'sine';
    oscOct.frequency.setValueAtTime(f * 2, now);
    const gainOct = audioCtx.createGain();
    gainOct.gain.setValueAtTime(0.0001, now);
    gainOct.gain.linearRampToValueAtTime(0.15, now + 0.02);
    gainOct.gain.exponentialRampToValueAtTime(0.0003, now + 1.15);

    oscA.connect(lp);
    oscB.connect(gainB);
    gainB.connect(lp);
    oscGlass.connect(gainGlass);
    gainGlass.connect(lp);
    oscOct.connect(gainOct);
    gainOct.connect(lp);
    lp.connect(master);
    master.connect(audioCtx.destination);

    [oscA, oscB, oscGlass, oscOct].forEach((osc) => {
      osc.start(now);
      osc.stop(now + 2.3);
    });
  };

  /**
   * Warm botanical Cmaj9 crystal-harp congratulation fanfare when a newly grown flower settles in the garden.
   */
  const playCelebrationFanfare = (audioCtx: AudioContext) => {
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1318.51]; // C5 E5 G5 B5 D6 E6
    const base = audioCtx.currentTime;
    notes.forEach((f, idx) => {
      const t = base + idx * 0.11;
      const isTop = idx >= 4;

      const lp = audioCtx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(isTop ? 4200 : 3200, t);
      lp.frequency.exponentialRampToValueAtTime(1500, t + 1.8);

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(isTop ? 0.055 : 0.072, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.00025, t + (isTop ? 2.2 : 1.7));

      const osc = audioCtx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);

      const shimmer = audioCtx.createOscillator();
      shimmer.type = 'sine';
      shimmer.frequency.setValueAtTime(f * 2.002, t);
      const sGain = audioCtx.createGain();
      sGain.gain.setValueAtTime(0.16, t);

      osc.connect(lp);
      shimmer.connect(sGain);
      sGain.connect(lp);
      lp.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start(t);
      shimmer.start(t);
      osc.stop(t + 2.3);
      shimmer.stop(t + 2.3);
    });
  };

  const playSoilRustle = (audioCtx: AudioContext) => {
    if (!noiseBuf) return;
    const now = audioCtx.currentTime;
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuf;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(740, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.45);
    filter.Q.setValueAtTime(1.0, now);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.07);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    src.start(now);
    src.stop(now + 0.55);
  };

  const playDeepBreathSfx = (audioCtx: AudioContext) => {
    if (!noiseBuf) return;
    const now = audioCtx.currentTime;
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuf;

    // Warm filtered air swell: gentle inhale (0 -> 1.8s), hold (1.8 -> 2.4s), soothing exhale (2.4 -> 4.2s)
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.4, now);
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.linearRampToValueAtTime(760, now + 1.8);
    filter.frequency.linearRampToValueAtTime(600, now + 2.4);
    filter.frequency.exponentialRampToValueAtTime(260, now + 4.2);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 1.5);
    gain.gain.linearRampToValueAtTime(0.06, now + 2.2);
    gain.gain.linearRampToValueAtTime(0.2, now + 2.8);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.3);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    src.start(now);
    src.stop(now + 4.4);
  };

  const stopBgmRamp = () => {
    if (bgmRampTimer) {
      clearInterval(bgmRampTimer);
      bgmRampTimer = null;
    }
  };

  const rampBgmVolume = (target: number, pauseAtZero = false) => {
    bgmTargetVol = Math.max(0, Math.min(1, target));
    stopBgmRamp();
    if (!bgmAudio) return;

    bgmRampTimer = setInterval(() => {
      if (!bgmAudio) {
        stopBgmRamp();
        return;
      }
      const current = bgmAudio.volume;
      const diff = bgmTargetVol - current;
      if (Math.abs(diff) <= 0.015) {
        bgmAudio.volume = bgmTargetVol;
        stopBgmRamp();
        if (pauseAtZero && bgmTargetVol === 0) {
          try {
            bgmAudio.pause();
          } catch {
            // Ignore pause errors
          }
        }
        return;
      }
      bgmAudio.volume = Math.max(0, Math.min(1, current + diff * 0.25));
    }, 35);
  };

  const applyBgm = ({ active, url, ducked = false }: BgmPlaybackOptions) => {
    if (typeof Audio === 'undefined') return;
    if (!active || !url) {
      if (bgmAudio) {
        rampBgmVolume(0, true);
      }
      return;
    }

    // Subtle-yet-present ambient pocket: felt clearly at 0.26, softly tucked to 0.14 during speech/listening
    const desiredVolume = ducked ? 0.14 : 0.26;

    if (bgmAudio && bgmUrl === url) {
      if (bgmAudio.paused) {
        void bgmAudio.play().catch(() => {});
      }
      rampBgmVolume(desiredVolume, false);
      return;
    }

    // Switch to a different BGM track cleanly
    if (bgmAudio) {
      stopBgmRamp();
      try {
        bgmAudio.pause();
        bgmAudio.currentTime = 0;
      } catch {
        // Ignore
      }
      bgmAudio = null;
    }

    try {
      const next = new Audio(url);
      next.loop = true;
      next.preload = 'auto';
      next.volume = 0.01;
      bgmAudio = next;
      bgmUrl = url;
      void next.play().catch(() => {});
      rampBgmVolume(desiredVolume, false);
    } catch {
      bgmAudio = null;
      bgmUrl = null;
    }
  };

  return {
    play(cue, enabled, step) {
      if (!enabled) return;
      const audioCtx = ensureContext();
      if (!audioCtx) return;
      try {
        switch (cue) {
          case 'repetition':
          case 'crystal-chime':
            playCrystalChime(audioCtx, step ?? 1);
            break;
          case 'listen-cue':
            // Soft, clear two-note marimba/harp cue telling eyes-closed user "your turn to speak"
            playTone(audioCtx, 440, 0, 0.14, 0.16, 'sine');
            playTone(audioCtx, 554.37, 0.09, 0.2, 0.18, 'sine');
            break;
          case 'breath':
            playDeepBreathSfx(audioCtx);
            break;
          case 'seed-drop':
            // Audible seed pour rustle + earthy drop + bright chime
            playSoilRustle(audioCtx);
            playTone(audioCtx, 392.0, 0.24, 0.28, 0.18, 'triangle');
            playTone(audioCtx, 523.25, 0.36, 0.42, 0.22, 'sine');
            playTone(audioCtx, 1046.5, 0.42, 0.38, 0.09, 'sine');
            break;
          case 'stage-up':
            // Clear ascending two-note growth chime + shimmer
            playTone(audioCtx, 523.25, 0, 0.34, 0.2, 'sine');
            playTone(audioCtx, 659.25, 0.1, 0.42, 0.22, 'sine');
            playTone(audioCtx, 1318.5, 0.16, 0.38, 0.08, 'triangle');
            break;
          case 'bloom':
            // Lush, happy ascending pentatonic harp + sparkling bell shimmer when flower fully blooms
            playTone(audioCtx, 523.25, 0, 0.58, 0.19, 'sine'); // C5
            playTone(audioCtx, 587.33, 0.08, 0.6, 0.19, 'sine'); // D5
            playTone(audioCtx, 659.25, 0.16, 0.65, 0.21, 'sine'); // E5
            playTone(audioCtx, 783.99, 0.25, 0.72, 0.22, 'sine'); // G5
            playTone(audioCtx, 880.0, 0.34, 0.8, 0.18, 'sine'); // A5
            playTone(audioCtx, 1046.5, 0.44, 1.05, 0.2, 'triangle'); // C6 bell
            playTone(audioCtx, 1567.98, 0.54, 0.9, 0.09, 'sine'); // G6 shimmer
            break;
          case 'planting':
            // Earthy soil rustle + warm settle tap + rippling droplets
            playSoilRustle(audioCtx);
            playTone(audioCtx, 220, 0.2, 0.24, 0.16, 'triangle');
            playTone(audioCtx, 587.33, 1.55, 0.2, 0.15, 'sine');
            playTone(audioCtx, 659.25, 1.7, 0.22, 0.17, 'sine');
            playTone(audioCtx, 783.99, 1.84, 0.28, 0.19, 'sine');
            break;
          case 'water':
            // Crisp rippling water-drop arpeggio
            playTone(audioCtx, 440, 0, 0.18, 0.17, 'sine');
            playTone(audioCtx, 587.33, 0.07, 0.22, 0.19, 'sine');
            playTone(audioCtx, 783.99, 0.15, 0.28, 0.19, 'sine');
            playTone(audioCtx, 1046.5, 0.24, 0.36, 0.14, 'sine');
            break;
          case 'celebrate':
            playCelebrationFanfare(audioCtx);
            break;
        }
      } catch {
        // Never fail UI if Web Audio is blocked
      }
    },

    setAmbience({ active }) {
      applyBgm({
        active,
        url: active ? GARDEN_BGM_URL : null,
        ducked: false,
      });
    },

    setBgm(options) {
      applyBgm(options);
    },

    stopAmbience() {
      applyBgm({ active: false, url: null, ducked: false });
    },
  };
}

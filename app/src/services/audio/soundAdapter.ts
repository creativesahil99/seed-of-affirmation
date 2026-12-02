export type SoundCue =
  | 'repetition'
  | 'seed-drop'
  | 'stage-up'
  | 'bloom'
  | 'planting'
  | 'water'
  | 'celebrate';

export interface GardenAmbienceOptions {
  active: boolean;
  night: boolean;
  plantCount: number;
}

export interface SoundAdapter {
  play(cue: SoundCue, enabled: boolean): void;
  setAmbience(options: GardenAmbienceOptions): void;
  stopAmbience(): void;
}

function getAudioContextCtor(): (new () => AudioContext) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: new () => AudioContext;
    webkitAudioContext?: new () => AudioContext;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

function createNoiseBuffer(audioCtx: AudioContext, seconds = 2): AudioBuffer {
  const sampleRate = audioCtx.sampleRate;
  const length = Math.floor(sampleRate * seconds);
  const buffer = audioCtx.createBuffer(1, length, sampleRate);
  const output = buffer.getChannelData(0);
  // Soft pink-ish filtered random noise for gentle wind & soil texture
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    output[i] = (b0 + b1 + b2 + white * 0.02) * 0.6;
  }
  return buffer;
}

/**
 * Calm, muted-by-default Web Audio soundscape and tactile SFX synthesizer.
 * Zero external audio files; works identically on Web, PWA, Android WebView, and iOS WKWebView.
 */
export function createWebSoundAdapter(): SoundAdapter {
  let ctx: AudioContext | null = null;
  let noiseBuf: AudioBuffer | null = null;

  // Continuous ambience graph handles
  let ambienceRunning = false;
  let ambienceNight = false;
  let ambiencePlants = 0;
  let windSource: AudioBufferSourceNode | null = null;
  let windLfo: OscillatorNode | null = null;
  let windMasterGain: GainNode | null = null;
  let natureIntervalId: ReturnType<typeof setInterval> | null = null;

  const ensureContext = (): AudioContext | null => {
    const Ctor = getAudioContextCtor();
    if (!Ctor) return null;
    if (!ctx) ctx = new Ctor();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    if (!noiseBuf) {
      noiseBuf = createNoiseBuffer(ctx, 3);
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
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  };

  const playSoilRustle = (audioCtx: AudioContext) => {
    if (!noiseBuf) return;
    const now = audioCtx.currentTime;
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuf;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.42);
    filter.Q.setValueAtTime(1.1, now);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    src.start(now);
    src.stop(now + 0.52);
  };

  const playGentleBirdChirp = (audioCtx: AudioContext) => {
    const now = audioCtx.currentTime;
    const base = 1850 + Math.random() * 650;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.24, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(base * 0.94, now + 0.17);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.012, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
  };

  const playGentleNightCricket = (audioCtx: AudioContext) => {
    for (let i = 0; i < 3; i += 1) {
      playTone(audioCtx, 3850 + (i % 2) * 80, i * 0.08, 0.055, 0.005, 'sine');
    }
  };

  const teardownAmbience = () => {
    ambienceRunning = false;
    if (natureIntervalId) {
      clearInterval(natureIntervalId);
      natureIntervalId = null;
    }
    const master = windMasterGain;
    const src = windSource;
    const lfo = windLfo;
    windMasterGain = null;
    windSource = null;
    windLfo = null;

    if (master && ctx) {
      try {
        const now = ctx.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
        master.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      } catch {
        // Ignore fade-out errors
      }
    }
    setTimeout(() => {
      try {
        src?.stop();
        lfo?.stop();
      } catch {
        // Ignore already-stopped nodes
      }
    }, 380);
  };

  return {
    play(cue, enabled) {
      if (!enabled) return;
      const audioCtx = ensureContext();
      if (!audioCtx) return;
      try {
        switch (cue) {
          case 'repetition':
            // Soft warm wooden kalimba pluck
            playTone(audioCtx, 523.25, 0, 0.24, 0.045, 'triangle');
            break;
          case 'seed-drop':
            // Gentle seed pour rustle + soft earthy plop into soil + warm sparkle
            playSoilRustle(audioCtx);
            playTone(audioCtx, 392.0, 0.28, 0.22, 0.04, 'triangle');
            playTone(audioCtx, 523.25, 0.42, 0.32, 0.045, 'sine');
            break;
          case 'stage-up':
            // Gentle ascending two-note bloom chime
            playTone(audioCtx, 523.25, 0, 0.26, 0.045, 'sine');
            playTone(audioCtx, 659.25, 0.1, 0.34, 0.05, 'sine');
            break;
          case 'bloom':
            // Happy, calming ascending pentatonic harp bloom arpeggio when flower fully blooms
            playTone(audioCtx, 523.25, 0, 0.48, 0.04, 'sine'); // C5
            playTone(audioCtx, 587.33, 0.09, 0.5, 0.04, 'sine'); // D5
            playTone(audioCtx, 659.25, 0.18, 0.55, 0.045, 'sine'); // E5
            playTone(audioCtx, 783.99, 0.28, 0.65, 0.045, 'sine'); // G5
            playTone(audioCtx, 880.0, 0.38, 0.72, 0.038, 'sine'); // A5
            playTone(audioCtx, 1046.5, 0.49, 0.9, 0.035, 'triangle'); // C6 warm bell shimmer
            break;
          case 'planting':
            // Soft earthy soil rustle + warm settle tap + 3 settling water droplets
            playSoilRustle(audioCtx);
            playTone(audioCtx, 196, 0.22, 0.2, 0.04, 'triangle');
            playTone(audioCtx, 587.33, 1.65, 0.15, 0.028, 'sine');
            playTone(audioCtx, 659.25, 1.78, 0.16, 0.03, 'sine');
            playTone(audioCtx, 783.99, 1.9, 0.22, 0.032, 'sine');
            break;
          case 'water':
            // Delicate rippling water-drop arpeggio
            playTone(audioCtx, 440, 0, 0.16, 0.035, 'sine');
            playTone(audioCtx, 587.33, 0.07, 0.2, 0.04, 'sine');
            playTone(audioCtx, 783.99, 0.15, 0.26, 0.038, 'sine');
            playTone(audioCtx, 880, 0.23, 0.3, 0.03, 'sine');
            break;
          case 'celebrate':
            // Peaceful warm major-9th acoustic chord ("You planted something beautiful")
            playTone(audioCtx, 392.0, 0, 0.65, 0.035, 'sine'); // G4
            playTone(audioCtx, 523.25, 0.08, 0.68, 0.045, 'sine'); // C5
            playTone(audioCtx, 659.25, 0.16, 0.72, 0.045, 'sine'); // E5
            playTone(audioCtx, 783.99, 0.24, 0.8, 0.04, 'sine'); // G5
            playTone(audioCtx, 1174.66, 0.34, 0.9, 0.026, 'sine'); // D6 shimmer
            break;
        }
      } catch {
        // Never fail UI if Web Audio is blocked
      }
    },

    setAmbience({ active, night, plantCount }) {
      ambienceNight = night;
      ambiencePlants = plantCount;

      if (!active) {
        if (ambienceRunning) teardownAmbience();
        return;
      }

      if (ambienceRunning) return;

      const audioCtx = ensureContext();
      if (!audioCtx || !noiseBuf) return;

      try {
        ambienceRunning = true;
        const src = audioCtx.createBufferSource();
        src.buffer = noiseBuf;
        src.loop = true;

        const filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(night ? 260 : 360, audioCtx.currentTime);
        filter.Q.setValueAtTime(0.7, audioCtx.currentTime);

        // Slow LFO modulates wind breeze gently
        const lfo = audioCtx.createOscillator();
        const lfoGain = audioCtx.createGain();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(0.14, audioCtx.currentTime);
        lfoGain.gain.setValueAtTime(110, audioCtx.currentTime);
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);

        const master = audioCtx.createGain();
        master.gain.setValueAtTime(0.0001, audioCtx.currentTime);
        master.gain.linearRampToValueAtTime(0.03, audioCtx.currentTime + 0.7);

        src.connect(filter);
        filter.connect(master);
        master.connect(audioCtx.destination);

        src.start();
        lfo.start();
        windSource = src;
        windLfo = lfo;
        windMasterGain = master;

        // Subtle periodic birds (daylight) or calm evening crickets (night)
        natureIntervalId = setInterval(() => {
          if (!ambienceRunning || !ctx || ctx.state !== 'running') return;
          if (ambienceNight) {
            if (Math.random() < 0.55) playGentleNightCricket(ctx);
          } else if (ambiencePlants >= 1 && Math.random() < (ambiencePlants >= 8 ? 0.65 : 0.35)) {
            playGentleBirdChirp(ctx);
          }
        }, 4800);
      } catch {
        teardownAmbience();
      }
    },

    stopAmbience() {
      if (ambienceRunning) teardownAmbience();
    },
  };
}

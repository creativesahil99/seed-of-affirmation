export type SoundCue = 'repetition' | 'stage-up' | 'water' | 'celebrate';

export interface SoundAdapter {
  play(cue: SoundCue, enabled: boolean): void;
}

function getAudioContextCtor(): (new () => AudioContext) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: new () => AudioContext;
    webkitAudioContext?: new () => AudioContext;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/**
 * Calm, muted-by-default Web Audio chime synthesizer.
 * Zero external audio files; strictly no-op when `enabled` is false.
 */
export function createWebSoundAdapter(): SoundAdapter {
  let ctx: AudioContext | null = null;

  const playTone = (
    audioCtx: AudioContext,
    freq: number,
    startOffset: number,
    duration: number,
    peakGain: number
  ) => {
    const now = audioCtx.currentTime + startOffset;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  };

  return {
    play(cue, enabled) {
      if (!enabled) return;
      const Ctor = getAudioContextCtor();
      if (!Ctor) return;
      try {
        if (!ctx) ctx = new Ctor();
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }
        switch (cue) {
          case 'repetition':
            playTone(ctx, 523.25, 0, 0.22, 0.045); // gentle C5
            break;
          case 'stage-up':
            playTone(ctx, 523.25, 0, 0.24, 0.045);
            playTone(ctx, 659.25, 0.09, 0.3, 0.05); // C5 -> E5
            break;
          case 'water':
            playTone(ctx, 440, 0, 0.16, 0.035);
            playTone(ctx, 587.33, 0.07, 0.2, 0.04);
            playTone(ctx, 783.99, 0.14, 0.28, 0.035);
            break;
          case 'celebrate':
            playTone(ctx, 523.25, 0, 0.28, 0.05);
            playTone(ctx, 659.25, 0.1, 0.28, 0.05);
            playTone(ctx, 783.99, 0.2, 0.45, 0.055);
            break;
        }
      } catch {
        // Never fail UI if Web Audio is blocked
      }
    },
  };
}

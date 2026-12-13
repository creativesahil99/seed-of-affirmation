import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFreshState } from '../../src/domain/migration';
import { AppModals } from '../../src/features/modals/AppModals';
import { RitualScreen } from '../../src/features/ritual/RitualScreen';
import {
  configureMediaAdapters,
  resetMediaAdaptersToWeb,
  useAppStore,
} from '../../src/store/useAppStore';
import type { SoundCue } from '../../src/services/audio/soundAdapter';
import type { TtsAdapter, TtsCallbacks } from '../../src/services/speech/speechAdapter';

function createMockTts(): { adapter: TtsAdapter; finish: () => void } {
  let cb: TtsCallbacks | undefined;
  return {
    adapter: {
      kind: 'simulated',
      isSupported: () => true,
      isSpeaking: () => Boolean(cb),
      speak: (_text, callbacks) => {
        cb = callbacks;
        callbacks?.onStart?.();
        return true;
      },
      speakCoachPrompt: (_prompt, callbacks) => {
        cb = callbacks;
        callbacks?.onStart?.();
        return true;
      },
      cancel: () => {
        cb = undefined;
      },
    },
    finish: () => {
      const active = cb;
      cb = undefined;
      active?.onEnd?.();
    },
  };
}

describe('V3 Batch 2 — Hands-Free Auto · Listen, Soft Crystal Chimes & Minimal Ritual Sheets', () => {
  const played: Array<{ cue: SoundCue; enabled: boolean; step?: number }> = [];

  beforeEach(() => {
    vi.useFakeTimers();
    played.length = 0;
    const fresh = createFreshState('UTC');
    useAppStore.setState({
      hydrated: true,
      data: {
        ...fresh,
        started: true,
        onboardingCompleted: true,
        preferredMode: 'auto',
        autoPauseSeconds: 4,
        coachIntroEnabled: true,
        skipDndTip: false,
        ritualTourSeen: true,
      },
      view: 'garden',
      modal: null,
      autoFlowActive: false,
      autoFlowPhase: 'idle',
      guidedActive: false,
      guidedPhase: 'idle',
      speechStatus: '',
      repPulse: 0,
    });
  });

  afterEach(() => {
    useAppStore.getState().stopAutoFlow();
    resetMediaAdaptersToWeb();
    vi.useRealTimers();
    cleanup();
  });

  it('runs hands-free Auto · Listen: one-time prep -> coach -> Kokoro AI voice -> mental pause -> ascending crystal chime 1..5 -> Bloom', () => {
    const tts = createMockTts();
    configureMediaAdapters({
      tts: tts.adapter,
      sound: {
        play: (cue, enabled, step) => played.push({ cue, enabled, step }),
        setAmbience: () => {},
        stopAmbience: () => {},
      },
    });

    // Returning user goes straight to minimal Ritual screen with active draft
    useAppStore.getState().beginRitual(false);
    expect(useAppStore.getState().view).toBe('ritual');
    expect(useAppStore.getState().data.draft?.n).toBe(0);

    // First Auto-Flow tap opens one-time compact Headphones/DND prep modal
    useAppStore.getState().requestAutoFlow();
    expect(useAppStore.getState().modal).toEqual({ type: 'autoPrep' });

    // Confirm -> plays coach intro, turns sound on, and remembers skipDndTip=true automatically
    useAppStore.getState().startAutoFlow();
    expect(useAppStore.getState().autoFlowActive).toBe(true);
    expect(useAppStore.getState().autoFlowPhase).toBe('coach');
    expect(useAppStore.getState().data.sound).toBe(true);
    expect(useAppStore.getState().data.skipDndTip).toBe(true);

    // Coach finishes -> round 1 AI voice starts
    tts.finish();
    vi.advanceTimersByTime(500);
    expect(useAppStore.getState().autoFlowPhase).toBe('ai_voice');

    // Run all 5 repetitions completely hands-free!
    for (let rep = 1; rep <= 5; rep += 1) {
      expect(useAppStore.getState().autoFlowPhase).toBe('ai_voice');
      tts.finish(); // Calm AI voice finishes speaking -> enters 4s mental-repeat pause
      expect(useAppStore.getState().autoFlowPhase).toBe('repeat');

      vi.advanceTimersByTime(4050); // Pause completes -> crystal chime + automatic count!
      expect(useAppStore.getState().data.draft?.n).toBe(rep);
      expect(played.some((p) => p.cue === 'crystal-chime' && p.step === rep && p.enabled)).toBe(true);

      if (rep < 5) {
        expect(useAppStore.getState().autoFlowPhase).toBe('chime');
        vi.advanceTimersByTime(1000); // Advances cleanly into next round
      } else {
        expect(useAppStore.getState().autoFlowPhase).toBe('complete');
        vi.advanceTimersByTime(750); // Auto-transitions into Bloom!
        expect(useAppStore.getState().view).toBe('bloom');
        expect(played.some((p) => p.cue === 'bloom' && p.enabled)).toBe(true);
      }
    }
  });

  it('skips prep sheet automatically on second session and lets users swap quotes, toggle modes & open sheets cleanly', async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    useAppStore.setState((s) => ({
      data: { ...s.data, skipDndTip: true },
    }));
    useAppStore.getState().beginRitual(false);

    render(<RitualScreen />);
    expect(screen.getByTestId('minimal-ritual')).toBeInTheDocument();

    // Swap quote in place before rep 1
    const firstQuote = useAppStore.getState().data.draft!.quote;
    await user.click(screen.getByRole('button', { name: /try another line/i }));
    expect(useAppStore.getState().data.draft!.quote).not.toBe(firstQuote);

    // Open Intention & Tone sheet and close via circular X
    await user.click(screen.getByRole('button', { name: /choose intention and tone/i }));
    expect(screen.getByRole('dialog', { name: /choose intention and tone/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Gratitude' }));
    expect(useAppStore.getState().data.draft?.intention).toBe('Gratitude');
    await user.click(screen.getByRole('button', { name: /close dialog/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Open Sliders sheet (BGM, Pause pace, Coach intro, $2 Custom Affirmations)
    await user.click(screen.getByRole('button', { name: /sound, music and custom affirmations/i }));
    expect(screen.getByRole('button', { name: '6s Slow' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '6s Slow' }));
    expect(useAppStore.getState().data.autoPauseSeconds).toBe(6);
    await user.click(screen.getByRole('button', { name: /close dialog/i }));

    // Switch cleanly from Auto · Listen to Touch Count and count 1 rep
    await user.click(screen.getByRole('tab', { name: /touch count/i }));
    expect(useAppStore.getState().data.preferredMode).toBe('touch');
    await user.click(screen.getByRole('button', { name: /tap to count/i }));
    expect(useAppStore.getState().data.draft?.n).toBe(1);
  });

  it('shows 4-step first-time ritual walkthrough, replays from Sound sheet, and supports quick one-tap mute during Auto-Flow', async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    useAppStore.setState((s) => ({
      data: { ...s.data, ritualTourSeen: false, skipDndTip: true, sound: true },
    }));
    useAppStore.getState().beginRitual(false);

    render(<RitualScreen />);

    // First-time visitor sees Step 1 of 4 -> walks through all 4 callouts cleanly
    expect(screen.getByTestId('ritual-walkthrough')).toBeInTheDocument();
    expect(screen.getByText(/step 1 of 4/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^next$/i }));
    expect(screen.getByText(/step 2 of 4/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^next$/i }));
    expect(screen.getByText(/step 3 of 4/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^next$/i }));
    expect(screen.getByText(/step 4 of 4/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /got it/i }));
    expect(screen.queryByTestId('ritual-walkthrough')).not.toBeInTheDocument();
    expect(useAppStore.getState().data.ritualTourSeen).toBe(true);

    // One-tap Mute/Unmute button on Ritual top bar toggles sound immediately
    const muteBtn = screen.getByRole('button', { name: /mute voice and sound/i });
    await user.click(muteBtn);
    expect(useAppStore.getState().data.sound).toBe(false);
    expect(screen.getByRole('button', { name: /unmute voice and sound/i })).toBeInTheDocument();
    expect(screen.getByText(/sound muted/i)).toBeInTheDocument();

    // Replay walkthrough anytime from Sound & Pace sheet
    await user.click(screen.getByRole('button', { name: /sound, music and custom affirmations/i }));
    await user.click(screen.getByRole('button', { name: /replay quick screen guide/i }));
    expect(screen.getByTestId('ritual-walkthrough')).toBeInTheDocument();
  });

  it('keeps focus inside the Sound & Pace focus-note input across every keystroke (no focus steal)', async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    useAppStore.setState((s) => ({
      data: { ...s.data, ritualTourSeen: true, skipDndTip: true },
    }));
    useAppStore.getState().beginRitual(false);

    render(<RitualScreen />);
    await user.click(screen.getByRole('button', { name: /sound, music and custom affirmations/i }));
    await user.click(screen.getByText(/personalize today’s wording/i));

    const input = screen.getByPlaceholderText(/starting a calm morning before work/i);
    await user.click(input);
    await user.type(input, 'calm focus before my presentation');

    expect(input).toHaveValue('calm focus before my presentation');
    expect(document.activeElement).toBe(input);
  });

  it('surfaces Use custom affirmation beside Try another line and recites custom text in Auto-Flow', async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    const spokenLines: string[] = [];
    const customTts: TtsAdapter = {
      kind: 'simulated',
      isSupported: () => true,
      isSpeaking: () => false,
      speak: (text, cb) => {
        spokenLines.push(text);
        cb?.onStart?.();
        return true;
      },
      cancel: () => {},
    };
    configureMediaAdapters({ tts: customTts });

    useAppStore.setState((s) => ({
      data: {
        ...s.data,
        ritualTourSeen: true,
        skipDndTip: true,
        coachIntroEnabled: false,
        customAffirmationsUnlocked: true,
      },
    }));
    useAppStore.getState().beginRitual(false);

    render(<RitualScreen />);
    const customBtn = screen.getByRole('button', { name: /use custom affirmation/i });
    expect(customBtn).toBeInTheDocument();
    await user.click(customBtn);
    expect(useAppStore.getState().modal).toEqual({ type: 'customAffirmations' });

    // Select custom affirmation and start Auto-Flow -> voice recites exact custom sentence
    useAppStore.getState().selectCustomAffirmationForToday('I am becoming the best version of myself.');
    expect(useAppStore.getState().data.draft?.quote).toBe('I am becoming the best version of myself.');
    expect(useAppStore.getState().data.draft?.quoteSource).toBe('custom');

    useAppStore.getState().startAutoFlow();
    expect(spokenLines).toContain('I am becoming the best version of myself.');
  });

  it('shows botanical loader while custom voice is crafting, transitions to playing, and clears cleanly', async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    let activeCb: TtsCallbacks | undefined;
    const asyncTts: TtsAdapter = {
      kind: 'simulated',
      isSupported: () => true,
      isSpeaking: () => Boolean(activeCb),
      speak: (_text, cb) => {
        activeCb = cb;
        cb?.onPreparing?.();
        return true;
      },
      cancel: () => {
        activeCb = undefined;
      },
    };
    configureMediaAdapters({ tts: asyncTts });

    useAppStore.setState((s) => ({
      data: {
        ...s.data,
        customAffirmationsUnlocked: true,
      },
      modal: { type: 'customAffirmations' },
    }));

    render(<AppModals />);
    const input = screen.getByPlaceholderText(/i trust my calm voice/i);
    await user.type(input, 'I am calm and ready');
    await user.click(screen.getByRole('button', { name: /preview voice/i }));

    // Immediately shows botanical preparing loader while /api/tts synthesizes
    const loader = screen.getByTestId('custom-voice-loader');
    expect(loader).toHaveTextContent(/crafting your calm voice/i);
    expect(screen.getByRole('button', { name: /preparing/i })).toBeInTheDocument();

    // Transitions cleanly into playing state when audio begins
    act(() => {
      activeCb?.onStart?.();
    });
    expect(screen.getByTestId('custom-voice-loader')).toHaveTextContent(
      /playing in calm studio voice/i
    );
    expect(screen.getByRole('button', { name: /stop voice/i })).toBeInTheDocument();

    // Dismisses loader once playback completes
    act(() => {
      activeCb?.onEnd?.();
    });
    expect(screen.queryByTestId('custom-voice-loader')).not.toBeInTheDocument();
  });
});

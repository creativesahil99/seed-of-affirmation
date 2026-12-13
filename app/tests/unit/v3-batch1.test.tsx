import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { Modal } from '../../src/components/Modal';
import {
  AFFIRMATION_SETS,
  AFFIRMATION_TONES,
  getAffirmationOrigin,
  getCuratedAffirmationAudioUrl,
  getGroundedAffirmationsFor,
  GROUNDED_AFFIRMATION_LIBRARY,
  INTENTION_KEYS,
} from '../../src/domain/affirmations';
import { createFreshState, parseAndMigrateState } from '../../src/domain/migration';
import { pickDailyAffirmation } from '../../src/domain/ritual';
import { useAppStore } from '../../src/store/useAppStore';

describe('V3 Batch 1 — Grounded 60-quote library, tone engine, migration & circular modal close', () => {
  afterEach(() => {
    cleanup();
  });

  it('ships 60 grounded affirmations (12 per intention across all 4 tones) with zero clinical claims and preserves all 25 Kokoro audio clips', () => {
    expect(GROUNDED_AFFIRMATION_LIBRARY).toHaveLength(60);

    const clinicalPattern = /\b(cure|treat|diagnos|prescription|therapy|clinical|medical|medication)\b/i;
    for (const item of GROUNDED_AFFIRMATION_LIBRARY) {
      expect(clinicalPattern.test(item.text)).toBe(false);
      expect(item.tradition.length).toBeGreaterThan(3);
      expect(getAffirmationOrigin(item.text)).toBe(item.tradition);
    }

    for (const intention of INTENTION_KEYS) {
      const forIntention = GROUNDED_AFFIRMATION_LIBRARY.filter((a) => a.intention === intention);
      expect(forIntention).toHaveLength(12);

      // Every tone has 3 curated lines per intention and ALL 60/60 lines have bundled Kokoro af_heart MP3s
      for (const tone of AFFIRMATION_TONES) {
        const toneLines = forIntention.filter((a) => a.tone === tone.id);
        expect(toneLines).toHaveLength(3);
        for (const line of toneLines) {
          expect(line.audioUrl).toMatch(/^\/audio\/affirmations\/[a-z-]+-([1-9]|1[0-2])\.mp3$/);
        }
      }

      // All 25 original Kokoro-voiced affirmations still resolve 1:1 to MP3 paths
      for (const originalQuote of AFFIRMATION_SETS[intention]) {
        expect(getCuratedAffirmationAudioUrl(originalQuote)).toMatch(
          /^\/audio\/affirmations\/[a-z-]+-[1-5]\.mp3$/
        );
      }
    }
  });

  it('prioritizes preferred tone and Kokoro-voiced clips in getGroundedAffirmationsFor & pickDailyAffirmation', () => {
    const gentlePeace = getGroundedAffirmationsFor('Inner peace', 'gentle');
    expect(gentlePeace[0].tone).toBe('gentle');
    expect(gentlePeace[0].audioUrl).toBeTruthy();

    const boldPeace = getGroundedAffirmationsFor('Inner peace', 'bold');
    expect(boldPeace[0].tone).toBe('bold');

    const picked = pickDailyAffirmation('Inner peace', '2026-12-08', 0, 'gentle');
    expect(gentlePeace.slice(0, 3).map((x) => x.text)).toContain(picked);
  });

  it('migrates legacy v2 backups safely and auto-marks returning users onboardingCompleted=true', () => {
    const legacyV2 = {
      v: 2,
      started: true,
      profile: { name: 'Sahil' },
      intention: 'Gratitude',
      sessions: {
        '2026-12-07': { intention: 'Gratitude', plant: 'p-2026-12-07', reps: 5 },
      },
      plants: [{ id: 'p-2026-12-07', date: '2026-12-07', species: 0, intention: 'Gratitude' }],
      capacity: 30,
      offset: 0,
      watered: '2026-12-07',
      reminder: '08:30',
      motion: true,
      sound: false,
      lighting: 'auto',
      bgm: 'auto',
      skipDndTip: false,
      customAffirmationsUnlocked: false,
      customAffirmations: [],
      land: 0,
      draft: null,
      timezone: 'UTC',
    };

    const res = parseAndMigrateState(legacyV2);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.state.onboardingCompleted).toBe(true);
      expect(res.state.tone).toBe('gentle');
      expect(res.state.preferredMode).toBe('auto');
      expect(res.state.autoPauseSeconds).toBe(4);
      expect(res.state.coachIntroEnabled).toBe(true);
      expect(res.state.plants).toHaveLength(1);
    }
  });

  it('persists onboarding choices via completeOnboarding and starts a ritual draft with the chosen intention and tone', () => {
    useAppStore.setState({
      hydrated: true,
      data: createFreshState('UTC'),
      view: 'welcome',
      modal: null,
    });

    useAppStore.getState().completeOnboarding({
      displayName: 'Sahil',
      intention: 'Inner peace',
      tone: 'direct',
      preferredMode: 'auto',
      reminder: '08:30',
    });

    const state = useAppStore.getState();
    expect(state.view).toBe('ritual');
    expect(state.data.onboardingCompleted).toBe(true);
    expect(state.data.displayName).toBe('Sahil');
    expect(state.data.intention).toBe('Inner peace');
    expect(state.data.tone).toBe('direct');
    expect(state.data.preferredMode).toBe('auto');
    expect(state.data.reminder).toBe('08:30');
    expect(state.data.draft?.intention).toBe('Inner peace');
    expect(state.data.draft?.n).toBe(0);
  });

  it('renders a consistent circular close icon button inside Modal and dismisses cleanly', async () => {
    const user = userEvent.setup();
    let closed = false;
    render(
      <Modal
        isOpen
        ariaLabel="Test dialog"
        onClose={() => {
          closed = true;
        }}
      >
        <h2>Hello</h2>
      </Modal>
    );

    const closeBtn = screen.getByRole('button', { name: /close dialog/i });
    expect(closeBtn).toHaveClass('modal-close');
    await user.click(closeBtn);
    expect(closed).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { createFreshState } from '../../src/domain/migration';
import {
  completeRitualSession,
  getPotStageForReps,
  getRepetitionInAffirmation,
  matchSpokenAffirmation,
  pickDailyAffirmation,
  requiresAccountForNextCollectible,
} from '../../src/domain/ritual';
import type { AppStateV2 } from '../../src/domain/types';

describe('ritual domain rules (1 affirmation × 5 repetitions)', () => {
  it('maps each of the 5 daily repetitions 1-to-1 onto pot growth stages 1..5', () => {
    expect(getRepetitionInAffirmation(0)).toBe(0);
    expect(getPotStageForReps(0)).toBe(0);

    expect(getRepetitionInAffirmation(1)).toBe(1);
    expect(getPotStageForReps(1)).toBe(1);

    expect(getRepetitionInAffirmation(3)).toBe(3);
    expect(getPotStageForReps(3)).toBe(3);

    expect(getRepetitionInAffirmation(5)).toBe(5);
    expect(getPotStageForReps(5)).toBe(5);

    const day1 = pickDailyAffirmation('Self-love', '2026-12-01', 0);
    const day2 = pickDailyAffirmation('Self-love', '2026-12-02', 0);
    expect(day1).not.toBe(day2);
  });

  it('awards first plant to guest without registration after 5 reps and is idempotent per day', () => {
    const base = createFreshState('UTC');
    const ready: AppStateV2 = {
      ...base,
      draft: {
        day: '2026-12-02',
        n: 5,
        intention: 'Self-love',
        practice: false,
        quote: 'I am worthy of love and kindness.',
      },
    };

    const first = completeRitualSession(ready, '2026-12-02');
    expect(first.awardedPlant).not.toBeNull();
    expect(first.nextState.plants).toHaveLength(1);
    expect(first.nextState.sessions['2026-12-02']?.plant).toBe('p-2026-12-02');
    expect(first.nextState.sessions['2026-12-02']?.reps).toBe(5);
    expect(first.nextState.sessions['2026-12-02']?.quote).toBe('I am worthy of love and kindness.');
    expect(first.nextState.watered).toBe('2026-12-02');
    expect(first.nextState.draft).toBeNull();

    // Re-running completion on the same day never mints a second plant
    const duplicateAttempt = completeRitualSession(
      {
        ...first.nextState,
        draft: { day: '2026-12-02', n: 5, intention: 'Gratitude', practice: false },
      },
      '2026-12-02'
    );
    expect(duplicateAttempt.alreadyCompleted).toBe(true);
    expect(duplicateAttempt.awardedPlant).toBeNull();
    expect(duplicateAttempt.nextState.plants).toHaveLength(1);
  });

  it('requires profile for 2nd collectible plant while allowing free practice when full', () => {
    const guestWithOne: AppStateV2 = {
      ...createFreshState('UTC'),
      plants: [{ id: 'p-2026-12-01', date: '2026-12-01', species: 0, intention: 'Self-love' }],
      sessions: { '2026-12-01': { intention: 'Self-love', plant: 'p-2026-12-01', reps: 5 } },
    };
    expect(requiresAccountForNextCollectible(guestWithOne)).toBe(true);

    // Full garden with profile allows free practice -> counts toward sessions but awards no extra plant
    const fullGarden: AppStateV2 = {
      ...createFreshState('UTC'),
      profile: { name: 'Maya' },
      capacity: 30,
      plants: Array.from({ length: 30 }, (_, i) => ({
        id: `p-${i}`,
        date: '2026-11-01',
        species: i,
        intention: 'Self-love',
      })),
      draft: { day: '2026-12-02', n: 5, intention: 'Inner peace', practice: false },
    };

    const fullResult = completeRitualSession(fullGarden, '2026-12-02');
    expect(fullResult.awardedPlant).toBeNull();
    expect(fullResult.nextState.plants).toHaveLength(30);
    expect(fullResult.nextState.sessions['2026-12-02']?.plant).toBeNull();
    expect(fullResult.nextState.sessions['2026-12-02']?.reps).toBe(5);
  });

  it('matches spoken affirmations encouragingly including contractions', () => {
    expect(
      matchSpokenAffirmation('I am worthy of love and kindness.', [
        "I'm worthy of love and kindness",
      ])
    ).toBe(true);
    expect(
      matchSpokenAffirmation('I release what I cannot control.', [
        "I release what I can't control",
      ])
    ).toBe(true);
    expect(
      matchSpokenAffirmation('I am worthy of love and kindness.', ['hello world testing'])
    ).toBe(false);
  });
});

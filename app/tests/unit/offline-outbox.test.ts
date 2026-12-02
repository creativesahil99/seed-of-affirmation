import { beforeEach, describe, expect, it } from 'vitest';
import { createFreshState } from '../../src/domain/migration';
import type { AppStateV2 } from '../../src/domain/types';
import {
  clearOutbox,
  enqueueOutboxOp,
  listOutboxOps,
  reconcileLocalAndCloudState,
  removeOutboxOp,
} from '../../src/services/sync/outbox';

describe('Phase 04 offline outbox and cloud reconciliation', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await clearOutbox();
  });

  it('deduplicates enqueued offline operations by deterministic ID and replays in FIFO order', async () => {
    await enqueueOutboxOp({
      id: 'ritual:2026-12-01',
      type: 'complete_ritual',
      createdAtIso: '2026-12-01T08:00:00Z',
      payload: {
        localDate: '2026-12-01',
        timezone: 'UTC',
        intention: 'Self-love',
        reps: 25,
        practiceOnly: false,
      },
    });
    await enqueueOutboxOp({
      id: 'ritual:2026-12-02',
      type: 'complete_ritual',
      createdAtIso: '2026-12-02T08:00:00Z',
      payload: {
        localDate: '2026-12-02',
        timezone: 'UTC',
        intention: 'Gratitude',
        reps: 25,
        practiceOnly: false,
      },
    });
    // Duplicate enqueue for Dec 01 must overwrite in place rather than duplicate
    await enqueueOutboxOp({
      id: 'ritual:2026-12-01',
      type: 'complete_ritual',
      createdAtIso: '2026-12-01T08:05:00Z',
      payload: {
        localDate: '2026-12-01',
        timezone: 'UTC',
        intention: 'Self-love',
        reps: 25,
        practiceOnly: false,
      },
    });

    const ops = await listOutboxOps();
    expect(ops).toHaveLength(2);
    expect(ops[0].id).toBe('ritual:2026-12-01');
    expect(ops[1].id).toBe('ritual:2026-12-02');

    await removeOutboxOp('ritual:2026-12-01');
    const remaining = await listOutboxOps();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe('ritual:2026-12-02');
  });

  it('reconciles cloud snapshot with pending offline completions without losing earned plants', () => {
    const local: AppStateV2 = {
      ...createFreshState('UTC'),
      started: true,
      profile: { name: 'Maya' },
      sessions: {
        '2026-12-01': { intention: 'Confidence', plant: 'p-2026-12-01', reps: 25 },
        '2026-12-02': { intention: 'Gratitude', plant: 'p-2026-12-02', reps: 25 },
      },
      plants: [
        { id: 'p-2026-12-01', date: '2026-12-01', species: 0, intention: 'Confidence' },
        { id: 'p-2026-12-02', date: '2026-12-02', species: 1, intention: 'Gratitude' },
      ],
      watered: '2026-12-02',
    };

    // Cloud has authoritative Dec 01 (Self-love) and an expanded capacity of 60; Dec 02 is still pending offline
    const merged = reconcileLocalAndCloudState(
      local,
      {
        displayName: 'Maya',
        watered: '2026-12-01',
        timezone: 'UTC',
        capacity: 60,
        sessions: {
          '2026-12-01': { intention: 'Self-love', plant: 'p-2026-12-01', reps: 25 },
        },
        plants: [{ id: 'p-2026-12-01', date: '2026-12-01', species: 0, intention: 'Self-love' }],
      },
      new Set(['2026-12-02'])
    );

    // Server wins on same-date conflict (Dec 01 = Self-love), pending Dec 02 preserved, capacity 60 applied
    expect(merged.sessions['2026-12-01']?.intention).toBe('Self-love');
    expect(merged.sessions['2026-12-02']?.intention).toBe('Gratitude');
    expect(merged.plants).toHaveLength(2);
    expect(merged.capacity).toBe(60);
    expect(merged.watered).toBe('2026-12-02');
  });
});

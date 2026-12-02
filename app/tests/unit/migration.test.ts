import { describe, expect, it } from 'vitest';
import {
  createFreshState,
  parseAndMigrateState,
  parseImportJsonString,
  serializeStateExport,
} from '../../src/domain/migration';

describe('schema validation and v1 -> v2 migration', () => {
  it('migrates legacy seed-mvp-v1 data without losing earned plants or sessions', () => {
    const legacyV1 = {
      v: 1,
      started: true,
      profile: { name: 'Asha' },
      intention: 'Gratitude',
      sessions: {
        '2026-12-01': { intention: 'Gratitude', plant: 'p-2026-12-01', reps: 25 },
      },
      plants: [
        { id: 'p-2026-12-01', date: '2026-12-01', species: 0, intention: 'Gratitude' },
      ],
      capacity: 30,
      offset: 5,
      watered: '2026-12-01',
      reminder: '07:00',
      motion: false,
      lighting: 'night',
      land: 0,
      draft: null,
    };

    const result = parseAndMigrateState(legacyV1, {
      allowDevOffset: false,
      fallbackTimezone: 'Asia/Kathmandu',
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.sourceVersion).toBe(1);
      expect(result.state.v).toBe(2);
      expect(result.state.profile?.name).toBe('Asha');
      expect(result.state.plants).toHaveLength(1);
      expect(result.state.offset).toBe(0); // stripped in production mode
      expect(result.state.timezone).toBe('Asia/Kathmandu');
      expect(result.state.lighting).toBe('night');
      expect(result.state.motion).toBe(false);
    }
  });

  it('rejects malformed JSON and invalid schemas safely instead of resetting silently', () => {
    const badJson = parseImportJsonString('{not-valid-json');
    expect(badJson.ok).toBe(false);

    const wrongVersion = parseImportJsonString(JSON.stringify({ v: 99, plants: [] }));
    expect(wrongVersion.ok).toBe(false);

    const badCapacity = parseImportJsonString(
      JSON.stringify({ ...createFreshState('UTC'), capacity: 15 })
    );
    expect(badCapacity.ok).toBe(false);
  });

  it('never exports dev offsets in user JSON backups', () => {
    const state = { ...createFreshState('UTC'), offset: 12 };
    const exported = JSON.parse(serializeStateExport(state)) as { offset: number; v: number };
    expect(exported.v).toBe(2);
    expect(exported.offset).toBe(0);
  });
});

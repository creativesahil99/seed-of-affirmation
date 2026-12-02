import { describe, expect, it } from 'vitest';
import {
  clampLandIndex,
  GARDEN_SLOT_COORDS,
  getGardenRichnessTier,
  getGardenStageLabel,
  getPlantsForLand,
  isGardenThirsty,
  resolveEffectiveLighting,
} from '../../src/domain/garden';
import type { PlantRecord } from '../../src/domain/types';

describe('garden domain logic', () => {
  it('maps richness tiers accurately across 0/1/7/8/20/21/30 thresholds', () => {
    expect(getGardenRichnessTier(0)).toBe('new-beginnings');
    expect(getGardenRichnessTier(1)).toBe('new-beginnings');
    expect(getGardenRichnessTier(7)).toBe('new-beginnings');
    expect(getGardenStageLabel(7)).toBe('New beginnings');

    expect(getGardenRichnessTier(8)).toBe('growing-together');
    expect(getGardenRichnessTier(20)).toBe('growing-together');
    expect(getGardenStageLabel(20)).toBe('Growing together');

    expect(getGardenRichnessTier(21)).toBe('in-full-bloom');
    expect(getGardenRichnessTier(30)).toBe('in-full-bloom');
    expect(getGardenStageLabel(30)).toBe('In full bloom');
  });

  it('defines 30 deterministic stable slots inside the meadow viewBox', () => {
    expect(GARDEN_SLOT_COORDS).toHaveLength(30);
    const coordKeys = new Set(GARDEN_SLOT_COORDS.map((c) => `${c.x},${c.y}`));
    expect(coordKeys.size).toBe(30);
    for (const coord of GARDEN_SLOT_COORDS) {
      expect(coord.x).toBeGreaterThan(20);
      expect(coord.x).toBeLessThan(680);
      expect(coord.y).toBeGreaterThan(250);
      expect(coord.y).toBeLessThan(405);
      expect(coord.scale).toBeGreaterThanOrEqual(0.5);
      expect(coord.scale).toBeLessThanOrEqual(0.95);
    }
  });

  it('calculates reversible thirsty state without losing plants', () => {
    expect(isGardenThirsty(0, null, '2026-12-02')).toBe(false);
    expect(isGardenThirsty(3, '2026-12-02', '2026-12-02')).toBe(false);
    expect(isGardenThirsty(3, '2026-12-01', '2026-12-02')).toBe(false);
    expect(isGardenThirsty(3, '2026-11-30', '2026-12-02')).toBe(true);
    expect(isGardenThirsty(3, null, '2026-12-02')).toBe(true);
  });

  it('slices plants cleanly across multiple 30-space gardens', () => {
    const plants: PlantRecord[] = Array.from({ length: 32 }, (_, i) => ({
      id: `p-${i}`,
      date: '2026-12-01',
      species: i,
      intention: 'Self-love',
    }));

    expect(clampLandIndex(5, 60)).toBe(1);
    expect(clampLandIndex(-1, 60)).toBe(0);
    expect(getPlantsForLand(plants, 0)).toHaveLength(30);
    expect(getPlantsForLand(plants, 1)).toHaveLength(2);
  });

  it('resolves auto day/night lighting from the user local clock and honors manual overrides', () => {
    expect(resolveEffectiveLighting('auto', new Date(2026, 11, 2, 5, 59))).toBe('night');
    expect(resolveEffectiveLighting('auto', new Date(2026, 11, 2, 6, 0))).toBe('morning');
    expect(resolveEffectiveLighting('auto', new Date(2026, 11, 2, 18, 59))).toBe('morning');
    expect(resolveEffectiveLighting('auto', new Date(2026, 11, 2, 19, 0))).toBe('night');
    expect(resolveEffectiveLighting('auto', new Date(2026, 11, 2, 23, 30))).toBe('night');
    expect(resolveEffectiveLighting('morning', new Date(2026, 11, 2, 22, 0))).toBe('morning');
    expect(resolveEffectiveLighting('night', new Date(2026, 11, 2, 10, 0))).toBe('night');
  });
});

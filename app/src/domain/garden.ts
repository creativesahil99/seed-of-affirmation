import { addDaysToDateKey } from './calendar';
import type { LightingMode, LightingPreference, PlantRecord } from './types';

export const GARDEN_CAPACITY_PER_LAND = 30;
export const DAYLIGHT_START_HOUR = 6; // 06:00 local time
export const NIGHT_START_HOUR = 19; // 19:00 (7:00 PM) local time

/**
 * Resolves the effective garden lighting using the user's local timezone clock when set to 'auto'
 * (06:00-18:59 -> morning, 19:00-05:59 -> night), while honoring explicit manual overrides.
 */
export function resolveEffectiveLighting(
  preference: LightingPreference,
  now: Date = new Date()
): LightingMode {
  if (preference === 'morning' || preference === 'night') {
    return preference;
  }
  const localHour = now.getHours();
  return localHour >= DAYLIGHT_START_HOUR && localHour < NIGHT_START_HOUR ? 'morning' : 'night';
}

export const FLOWER_COLORS: readonly string[] = [
  '#ef5680',
  '#f3bf43',
  '#778de3',
  '#ef914b',
  '#ad83cf',
  '#faf6e9',
] as const;

export type GardenRichnessTier = 'new-beginnings' | 'growing-together' | 'in-full-bloom';

export interface GardenSlotCoord {
  slotIndex: number;
  x: number;
  y: number;
  scale: number;
}

export function getGardenRichnessTier(landPlantCount: number): GardenRichnessTier {
  if (landPlantCount < 8) return 'new-beginnings';
  if (landPlantCount < 21) return 'growing-together';
  return 'in-full-bloom';
}

export function getGardenStageLabel(landPlantCount: number): string {
  const tier = getGardenRichnessTier(landPlantCount);
  if (tier === 'new-beginnings') return 'New beginnings';
  if (tier === 'growing-together') return 'Growing together';
  return 'In full bloom';
}

/**
 * Deterministic natural scatter matching the approved MVP coordinates.
 * Stable per plant slot index across sessions and devices.
 */
export const GARDEN_SLOT_COORDS: readonly GardenSlotCoord[] = Array.from(
  { length: GARDEN_CAPACITY_PER_LAND },
  (_, i) => {
    const j = (i * 17 + 15) % 30;
    const row = Math.floor(j / 6);
    const col = j % 6;
    return {
      slotIndex: i,
      x: 54 + col * 104 + (row % 2) * 40 + ((j * 13) % 23) - 11,
      y: 269 + row * 30 + ((j * 7) % 13) - 6,
      scale: Number((0.5 + row * 0.1).toFixed(2)),
    };
  }
);

export function clampLandIndex(land: number, capacity: number): number {
  const maxLand = Math.max(0, Math.floor(capacity / GARDEN_CAPACITY_PER_LAND) - 1);
  return Math.min(maxLand, Math.max(0, land));
}

export function getMaxLandIndex(capacity: number): number {
  return Math.max(0, Math.floor(capacity / GARDEN_CAPACITY_PER_LAND) - 1);
}

export function getPlantsForLand(plants: readonly PlantRecord[], landIndex: number): PlantRecord[] {
  const start = landIndex * GARDEN_CAPACITY_PER_LAND;
  return plants.slice(start, start + GARDEN_CAPACITY_PER_LAND);
}

export function isGardenThirsty(
  totalPlants: number,
  wateredDateKey: string | null,
  todayKey: string
): boolean {
  if (totalPlants <= 0) return false;
  const yesterdayKey = addDaysToDateKey(todayKey, -1);
  return !wateredDateKey || wateredDateKey < yesterdayKey;
}

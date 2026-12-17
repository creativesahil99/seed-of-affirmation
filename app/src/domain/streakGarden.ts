import { addDaysToDateKey, computeBestStreak, computeCurrentStreak } from './calendar';
import type { DailySession, PlantRecord } from './types';

export type StreakStageId = 'seedling' | 'sprout' | 'bud' | 'bloom' | 'tree';

export interface StreakStageInfo {
  id: StreakStageId;
  label: string;
  nextMilestone: number | null;
  daysToNext: number;
}

export interface WeekSeedDay {
  dateKey: string;
  shortLabel: string;
  status: 'practiced' | 'today-done' | 'today-open' | 'open' | 'missed';
}

export interface BotanicalBadge {
  id: string;
  label: string;
  requirement: string;
  unlocked: boolean;
  icon: 'seed' | 'sprout' | 'bud' | 'bloom' | 'garden';
}

export type UrgencyLevel = 'safe' | 'ready' | 'evening' | 'critical';

export interface StreakUrgencyInfo {
  level: UrgencyLevel;
  atRisk: boolean;
  hoursLeft: number;
  minutesLeft: number;
  countdownLabel: string;
}

export interface ProtectedStreakInfo {
  currentStreak: number;
  bestStreak: number;
  rainShieldsAvailable: number;
  maxRainShields: number;
  shieldProtectedYesterday: boolean;
  daysUntilNextShield: number;
}

export const MAX_RAIN_SHIELDS = 2;
const DAYS_PER_SHIELD = 7;

export function getStreakStage(streak: number): StreakStageInfo {
  if (streak >= 30) {
    return { id: 'tree', label: 'Garden Tree', nextMilestone: null, daysToNext: 0 };
  }
  if (streak >= 14) {
    return { id: 'bloom', label: 'Full Bloom', nextMilestone: 30, daysToNext: 30 - streak };
  }
  if (streak >= 7) {
    return { id: 'bud', label: 'Budding', nextMilestone: 14, daysToNext: 14 - streak };
  }
  if (streak >= 3) {
    return { id: 'sprout', label: 'Sprout', nextMilestone: 7, daysToNext: 7 - streak };
  }
  return {
    id: 'seedling',
    label: 'Seedling',
    nextMilestone: 3,
    daysToNext: Math.max(0, 3 - streak),
  };
}

/**
 * Computes current streak with automatic Rain Shield protection:
 * - Users earn 1 Rain Shield for every 7 days in their best/current streak (up to 2).
 * - If yesterday was missed while holding at least 1 Rain Shield AND the day before yesterday
 *   had a session, the Rain Shield bridges that 1-day gap so the user can save their streak today.
 */
export function computeProtectedStreak(
  sessions: Record<string, DailySession>,
  todayKey: string
): ProtectedStreakInfo {
  const rawCurrent = computeCurrentStreak(sessions, todayKey);
  const bestStreak = computeBestStreak(sessions);
  const earnedShields = Math.min(MAX_RAIN_SHIELDS, Math.floor(bestStreak / DAYS_PER_SHIELD));

  let currentStreak = rawCurrent;
  let shieldProtectedYesterday = false;
  let rainShieldsAvailable = earnedShields;

  const doneToday = Boolean(sessions[todayKey]);
  const yesterdayKey = addDaysToDateKey(todayKey, -1);
  const twoDaysAgoKey = addDaysToDateKey(todayKey, -2);

  if (!doneToday && !sessions[yesterdayKey] && sessions[twoDaysAgoKey] && earnedShields > 0) {
    // Count the consecutive run ending 2 days ago
    let cursor = twoDaysAgoKey;
    let bridged = 0;
    while (sessions[cursor]) {
      bridged += 1;
      cursor = addDaysToDateKey(cursor, -1);
    }
    if (bridged > 0) {
      currentStreak = bridged;
      shieldProtectedYesterday = true;
      rainShieldsAvailable = Math.max(0, earnedShields - 1);
    }
  }

  const remainder = currentStreak % DAYS_PER_SHIELD;
  const daysUntilNextShield =
    rainShieldsAvailable >= MAX_RAIN_SHIELDS
      ? 0
      : remainder === 0
        ? DAYS_PER_SHIELD
        : DAYS_PER_SHIELD - remainder;

  return {
    currentStreak,
    bestStreak: Math.max(bestStreak, currentStreak),
    rainShieldsAvailable,
    maxRainShields: MAX_RAIN_SHIELDS,
    shieldProtectedYesterday,
    daysUntilNextShield,
  };
}

const WEEKDAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

/**
 * Builds the Monday–Sunday seed row for the week containing `todayKey`.
 */
export function buildWeekSeedStrip(
  sessions: Record<string, DailySession>,
  todayKey: string
): WeekSeedDay[] {
  const [y, m, d] = todayKey.split('-').map(Number);
  const todayDate = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
  const mondayOffset = (todayDate.getDay() + 6) % 7; // 0 = Mon .. 6 = Sun
  const mondayKey = addDaysToDateKey(todayKey, -mondayOffset);

  const sortedKeys = Object.keys(sessions).sort();
  const earliestKey = sortedKeys[0] ?? null;

  return WEEKDAY_LABELS.map((shortLabel, idx) => {
    const dateKey = addDaysToDateKey(mondayKey, idx);
    const hasSession = Boolean(sessions[dateKey]);
    if (dateKey === todayKey) {
      return { dateKey, shortLabel, status: hasSession ? 'today-done' : 'today-open' };
    }
    if (hasSession) {
      return { dateKey, shortLabel, status: 'practiced' };
    }
    if (dateKey < todayKey && earliestKey && dateKey >= earliestKey) {
      return { dateKey, shortLabel, status: 'missed' };
    }
    return { dateKey, shortLabel, status: 'open' };
  });
}

export function computeBotanicalBadges(
  plants: readonly PlantRecord[],
  bestStreak: number
): BotanicalBadge[] {
  return [
    {
      id: 'first-seed',
      label: 'First Seed',
      requirement: 'Plant 1 flower',
      unlocked: plants.length >= 1,
      icon: 'seed',
    },
    {
      id: 'sprout-3',
      label: '3-Day Sprout',
      requirement: '3-day streak',
      unlocked: bestStreak >= 3,
      icon: 'sprout',
    },
    {
      id: 'bud-7',
      label: '7-Day Bud',
      requirement: '7-day streak',
      unlocked: bestStreak >= 7,
      icon: 'bud',
    },
    {
      id: 'bloom-14',
      label: '14-Day Bloom',
      requirement: '14-day streak',
      unlocked: bestStreak >= 14,
      icon: 'bloom',
    },
    {
      id: 'full-garden',
      label: 'Full Garden',
      requirement: '30 plants grown',
      unlocked: plants.length >= 30,
      icon: 'garden',
    },
  ];
}

export function formatMidnightCountdown(hoursLeft: number, minutesLeft: number): string {
  if (hoursLeft <= 0) {
    return `${Math.max(1, minutesLeft)}m left`;
  }
  return `${hoursLeft}h ${String(minutesLeft).padStart(2, '0')}m left`;
}

/**
 * Evaluates live streak urgency for the current local time.
 * Never punishes or deletes plants; highlights real midnight cutoff when today's ritual is unfinished.
 */
export function computeStreakUrgency(
  doneToday: boolean,
  currentStreak: number,
  now: Date = new Date()
): StreakUrgencyInfo {
  const hour = now.getHours();
  const minute = now.getMinutes();
  const totalMinutesRemaining = Math.max(1, 24 * 60 - (hour * 60 + minute));
  const hoursLeft = Math.floor(totalMinutesRemaining / 60);
  const minutesLeft = totalMinutesRemaining % 60;
  const countdownLabel = formatMidnightCountdown(hoursLeft, minutesLeft);

  if (doneToday) {
    return { level: 'safe', atRisk: false, hoursLeft, minutesLeft, countdownLabel };
  }

  if (currentStreak > 0 && (hour > 21 || (hour === 21 && minute >= 30))) {
    return { level: 'critical', atRisk: true, hoursLeft, minutesLeft, countdownLabel };
  }

  if (currentStreak > 0 && hour >= 18) {
    return { level: 'evening', atRisk: true, hoursLeft, minutesLeft, countdownLabel };
  }

  return { level: 'ready', atRisk: false, hoursLeft, minutesLeft, countdownLabel };
}

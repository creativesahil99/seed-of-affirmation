import { describe, expect, it } from 'vitest';
import { addDaysToDateKey } from '../../src/domain/calendar';
import {
  buildWeekSeedStrip,
  computeBotanicalBadges,
  computeProtectedStreak,
  computeStreakUrgency,
  getStreakStage,
} from '../../src/domain/streakGarden';
import type { DailySession } from '../../src/domain/types';
import {
  buildUrgencyNotificationPlan,
  URGENCY_EVENING_NOTIFICATION_ID,
  URGENCY_LAST_CALL_NOTIFICATION_ID,
  URGENCY_MORNING_REVIVE_NOTIFICATION_ID,
} from '../../src/services/native/nativeNotificationsAdapter';

function makeSessions(keys: string[]): Record<string, DailySession> {
  const out: Record<string, DailySession> = {};
  for (const key of keys) {
    out[key] = { intention: 'Self-love', plant: `p-${key}`, reps: 5 };
  }
  return out;
}

describe('Batch D — Gamified Streak Garden, Rain Shield & Urgency Notifications', () => {
  it('progresses flat 2D botanical stages accurately across milestones', () => {
    expect(getStreakStage(0).id).toBe('seedling');
    expect(getStreakStage(3).id).toBe('sprout');
    expect(getStreakStage(7).id).toBe('bud');
    expect(getStreakStage(14).id).toBe('bloom');
    expect(getStreakStage(30).id).toBe('tree');
  });

  it('earns Rain Shields every 7 days (max 2) and automatically protects a single missed day', () => {
    const today = '2026-12-17';
    // 7 consecutive days ending 2 days ago (yesterday was missed)
    const keys = Array.from({ length: 7 }, (_, i) => addDaysToDateKey(today, -(i + 2)));
    const info = computeProtectedStreak(makeSessions(keys), today);

    expect(info.shieldProtectedYesterday).toBe(true);
    expect(info.currentStreak).toBe(7);
    expect(info.rainShieldsAvailable).toBe(0); // 1 earned, 1 currently protecting yesterday
  });

  it('builds a 7-day Monday-Sunday seed strip and unlocks botanical milestone badges', () => {
    const today = '2026-12-17'; // Thursday
    const sessions = makeSessions(['2026-12-14', '2026-12-15', '2026-12-17']);
    const strip = buildWeekSeedStrip(sessions, today);

    expect(strip).toHaveLength(7);
    expect(strip[0].status).toBe('practiced');
    expect(strip[2].status).toBe('missed');
    expect(strip[3].status).toBe('today-done');
    expect(strip[6].status).toBe('open');

    const badges = computeBotanicalBadges(
      [{ id: 'p1', date: today, species: 0, intention: 'Self-love' }],
      7
    );
    expect(badges.find((b) => b.id === 'first-seed')?.unlocked).toBe(true);
    expect(badges.find((b) => b.id === 'sprout-3')?.unlocked).toBe(true);
    expect(badges.find((b) => b.id === 'bud-7')?.unlocked).toBe(true);
    expect(badges.find((b) => b.id === 'bloom-14')?.unlocked).toBe(false);
  });

  it('computes evening & critical midnight countdown urgency and schedules/cancels urgency notifications', () => {
    const evening = new Date(2026, 11, 17, 19, 30, 0);
    const lateNight = new Date(2026, 11, 17, 22, 15, 0);

    const eveningUrgency = computeStreakUrgency(false, 6, evening);
    expect(eveningUrgency.atRisk).toBe(true);
    expect(eveningUrgency.level).toBe('evening');
    expect(eveningUrgency.countdownLabel).toBe('4h 30m left');

    const criticalUrgency = computeStreakUrgency(false, 6, lateNight);
    expect(criticalUrgency.level).toBe('critical');
    expect(criticalUrgency.countdownLabel).toBe('1h 45m left');

    expect(computeStreakUrgency(true, 6, lateNight).atRisk).toBe(false);

    // Notifications: 3 nudges scheduled from morning when undone; 0 when doneToday
    const morning = new Date(2026, 11, 17, 10, 0, 0);
    const plan = buildUrgencyNotificationPlan({
      displayName: 'Sahil',
      currentStreak: 6,
      doneToday: false,
      hasRainShield: false,
      now: morning,
    });
    expect(plan.map((p) => p.id)).toEqual([
      URGENCY_EVENING_NOTIFICATION_ID,
      URGENCY_LAST_CALL_NOTIFICATION_ID,
      URGENCY_MORNING_REVIVE_NOTIFICATION_ID,
    ]);
    expect(plan[0].title).toMatch(/wilting/i);
    expect(plan[1].body).toContain('6-day streak');

    expect(
      buildUrgencyNotificationPlan({
        displayName: 'Sahil',
        currentStreak: 6,
        doneToday: true,
        hasRainShield: true,
        now: morning,
      })
    ).toEqual([]);
  });
});

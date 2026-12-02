import { describe, expect, it } from 'vitest';
import {
  addDaysToDateKey,
  buildMonthCalendar,
  computeBestStreak,
  computeCurrentStreak,
  formatLocalDateKey,
  parseLocalDateKey,
} from '../../src/domain/calendar';
import type { DailySession, PlantRecord } from '../../src/domain/types';

describe('calendar domain logic', () => {
  it('handles month, year, and leap-year boundaries accurately', () => {
    expect(addDaysToDateKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysToDateKey('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDaysToDateKey('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDaysToDateKey('2024-02-29', 1)).toBe('2024-03-01');
    expect(formatLocalDateKey(parseLocalDateKey('2026-12-02'))).toBe('2026-12-02');
  });

  it('computes current and best streaks including missed days', () => {
    const sessions: Record<string, DailySession> = {
      '2026-11-25': { intention: 'Self-love', plant: 'p-2026-11-25', reps: 25 },
      '2026-11-26': { intention: 'Self-love', plant: 'p-2026-11-26', reps: 25 },
      '2026-11-27': { intention: 'Self-love', plant: 'p-2026-11-27', reps: 25 },
      // Missed 2026-11-28
      '2026-11-29': { intention: 'Gratitude', plant: 'p-2026-11-29', reps: 25 },
      '2026-11-30': { intention: 'Gratitude', plant: 'p-2026-11-30', reps: 25 },
    };

    // Today is 2026-12-01 (not completed yet, yesterday 11-30 completed -> streak 2)
    expect(computeCurrentStreak(sessions, '2026-12-01')).toBe(2);
    // Today is 2026-12-02 (yesterday 12-01 missed -> current streak 0)
    expect(computeCurrentStreak(sessions, '2026-12-02')).toBe(0);
    // Best streak remains 3 from Nov 25-27
    expect(computeBestStreak(sessions)).toBe(3);
  });

  it('builds a Monday-first calendar separating completed, practice, missed, and open days', () => {
    const sessions: Record<string, DailySession> = {
      '2026-12-01': { intention: 'Self-love', plant: 'p-2026-12-01', reps: 25 },
      // 2026-12-02 missed
      '2026-12-03': { intention: 'Confidence', plant: null, reps: 25 },
    };
    const plants: PlantRecord[] = [
      { id: 'p-2026-12-01', date: '2026-12-01', species: 0, intention: 'Self-love' },
    ];

    const cal = buildMonthCalendar(
      parseLocalDateKey('2026-12-04'),
      0,
      sessions,
      plants,
      '2026-12-04'
    );

    expect(cal.year).toBe(2026);
    expect(cal.month).toBe(11); // December
    expect(cal.days).toHaveLength(31);
    expect(cal.days[0].status).toBe('completed-plant');
    expect(cal.days[0].plant?.id).toBe('p-2026-12-01');
    expect(cal.days[1].status).toBe('missed');
    expect(cal.days[2].status).toBe('completed-practice');
    expect(cal.days[3].isToday).toBe(true);
    expect(cal.days[3].status).toBe('open');
    expect(cal.days[10].status).toBe('open');
  });
});

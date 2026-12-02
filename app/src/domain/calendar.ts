import type { DailySession, PlantRecord } from './types';

export function formatLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const date = parseLocalDateKey(dateKey);
  date.setDate(date.getDate() + deltaDays);
  return formatLocalDateKey(date);
}

export function getEffectiveDate(
  offsetDays = 0,
  deltaDays = 0,
  baseNow: Date = new Date()
): Date {
  const d = new Date(baseNow.getTime());
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays + deltaDays);
  return d;
}

export function getEffectiveDateKey(
  offsetDays = 0,
  deltaDays = 0,
  baseNow: Date = new Date()
): string {
  return formatLocalDateKey(getEffectiveDate(offsetDays, deltaDays, baseNow));
}

export function formatDisplayDate(date: Date): string {
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function formatMonthHeading(date: Date): string {
  return date.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
}

export function getLocalTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function computeCurrentStreak(
  sessions: Record<string, DailySession>,
  todayKey: string
): number {
  let cursorKey = sessions[todayKey] ? todayKey : addDaysToDateKey(todayKey, -1);
  let count = 0;
  while (sessions[cursorKey]) {
    count += 1;
    cursorKey = addDaysToDateKey(cursorKey, -1);
  }
  return count;
}

export function computeBestStreak(sessions: Record<string, DailySession>): number {
  const sortedKeys = Object.keys(sessions).sort();
  let max = 0;
  let run = 0;
  let prev: string | null = null;
  for (const current of sortedKeys) {
    const expectedPrev = addDaysToDateKey(current, -1);
    run = prev === expectedPrev ? run + 1 : 1;
    if (run > max) {
      max = run;
    }
    prev = current;
  }
  return max;
}

export type CalendarDayStatus = 'completed-plant' | 'completed-practice' | 'missed' | 'open';

export interface CalendarDayCell {
  dateKey: string;
  dayNumber: number;
  isToday: boolean;
  status: CalendarDayStatus;
  session: DailySession | null;
  plant: PlantRecord | null;
}

export interface MonthCalendarModel {
  year: number;
  month: number; // 0-indexed
  heading: string;
  leadingEmptySlots: number; // Monday-first 0..6
  days: CalendarDayCell[];
}

export function buildMonthCalendar(
  baseTodayDate: Date,
  monthShift: number,
  sessions: Record<string, DailySession>,
  plants: PlantRecord[],
  todayKey: string
): MonthCalendarModel {
  const firstOfMonth = new Date(
    baseTodayDate.getFullYear(),
    baseTodayDate.getMonth() + monthShift,
    1,
    12,
    0,
    0,
    0
  );
  const year = firstOfMonth.getFullYear();
  const month = firstOfMonth.getMonth();
  const leadingEmptySlots = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const plantById = new Map<string, PlantRecord>();
  for (const p of plants) {
    plantById.set(p.id, p);
  }

  const sortedSessionKeys = Object.keys(sessions).sort();
  const earliestSessionKey = sortedSessionKeys.length > 0 ? sortedSessionKeys[0] : null;

  const days: CalendarDayCell[] = [];
  for (let i = 1; i <= daysInMonth; i += 1) {
    const cellDate = new Date(year, month, i, 12, 0, 0, 0);
    const dateKey = formatLocalDateKey(cellDate);
    const session = sessions[dateKey] ?? null;
    const plant = session?.plant ? (plantById.get(session.plant) ?? null) : null;
    let status: CalendarDayStatus = 'open';
    if (session) {
      status = plant ? 'completed-plant' : 'completed-practice';
    } else if (earliestSessionKey && dateKey >= earliestSessionKey && dateKey < todayKey) {
      status = 'missed';
    }

    days.push({
      dateKey,
      dayNumber: i,
      isToday: dateKey === todayKey,
      status,
      session,
      plant,
    });
  }

  return {
    year,
    month,
    heading: formatMonthHeading(firstOfMonth),
    leadingEmptySlots,
    days,
  };
}

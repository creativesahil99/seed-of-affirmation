import { LocalNotifications } from '@capacitor/local-notifications';
import type { IntentionKey } from '../../domain/types';
import { isNativePlatform } from './platform';

export const DAILY_REMINDER_NOTIFICATION_ID = 1001;
export const URGENCY_EVENING_NOTIFICATION_ID = 1002;
export const URGENCY_LAST_CALL_NOTIFICATION_ID = 1003;
export const URGENCY_MORNING_REVIVE_NOTIFICATION_ID = 1004;

export interface ScheduledUrgencyItem {
  id: number;
  title: string;
  body: string;
  at: Date;
}

/**
 * Builds up to 3 local urgency nudges for the current day + next morning when today's
 * ritual is not yet complete. Automatically cancelled the moment today's ritual finishes.
 * Earned plants are never deleted; urgency centers on keeping the streak & garden thriving.
 */
export function buildUrgencyNotificationPlan(options: {
  displayName?: string;
  currentStreak: number;
  doneToday: boolean;
  hasRainShield: boolean;
  now?: Date;
}): ScheduledUrgencyItem[] {
  if (options.doneToday) return [];
  const now = options.now ?? new Date();
  const cleanName = (options.displayName ?? '').trim().slice(0, 24);
  const namePrefix = cleanName ? `${cleanName}, ` : '';
  const streak = Math.max(0, options.currentStreak);
  const streakPhrase = streak > 0 ? `your ${streak}-day streak` : 'your daily streak';

  const items: ScheduledUrgencyItem[] = [];

  const eveningAt = new Date(now);
  eveningAt.setHours(20, 0, 0, 0);
  if (eveningAt.getTime() > now.getTime() + 60_000) {
    items.push({
      id: URGENCY_EVENING_NOTIFICATION_ID,
      title: 'Your garden is wilting',
      body: `${namePrefix}water it before midnight to save ${streakPhrase}.`,
      at: eveningAt,
    });
  }

  const lastCallAt = new Date(now);
  lastCallAt.setHours(22, 30, 0, 0);
  if (lastCallAt.getTime() > now.getTime() + 60_000) {
    items.push({
      id: URGENCY_LAST_CALL_NOTIFICATION_ID,
      title: 'Last call before midnight',
      body: `One calm affirmation saves ${streakPhrase} — 1 minute is enough.`,
      at: lastCallAt,
    });
  }

  const nextMorningAt = new Date(now);
  nextMorningAt.setDate(nextMorningAt.getDate() + 1);
  nextMorningAt.setHours(9, 0, 0, 0);
  items.push({
    id: URGENCY_MORNING_REVIVE_NOTIFICATION_ID,
    title: options.hasRainShield ? 'Rain Shield saved your streak' : 'Your garden drooped overnight',
    body: options.hasRainShield
      ? `${namePrefix}your Rain Shield held your streak — plant today to keep it growing!`
      : `${namePrefix}plant a flower today to bring your garden back to life.`,
    at: nextMorningAt,
  });

  return items;
}

export async function cancelNativeUrgencyNotifications(): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await LocalNotifications.cancel({
      notifications: [
        { id: URGENCY_EVENING_NOTIFICATION_ID },
        { id: URGENCY_LAST_CALL_NOTIFICATION_ID },
        { id: URGENCY_MORNING_REVIVE_NOTIFICATION_ID },
      ],
    });
  } catch {
    // Ignore cancel errors when notifications are not scheduled
  }
}

export async function syncNativeUrgencyNotifications(options: {
  enabled: boolean;
  displayName?: string;
  currentStreak: number;
  doneToday: boolean;
  hasRainShield: boolean;
}): Promise<void> {
  if (!isNativePlatform()) return;
  await cancelNativeUrgencyNotifications();
  if (!options.enabled || options.doneToday) return;

  try {
    const perms = await LocalNotifications.checkPermissions();
    if (perms.display !== 'granted') return;

    const plan = buildUrgencyNotificationPlan(options);
    if (plan.length === 0) return;

    await LocalNotifications.schedule({
      notifications: plan.map((item) => ({
        id: item.id,
        title: item.title,
        body: item.body,
        schedule: {
          at: item.at,
          allowWhileIdle: true,
        },
      })),
    });
  } catch {
    // Never fail app flow if OS notification scheduling is unavailable
  }
}

export interface ParsedReminderTime {
  hour: number;
  minute: number;
}

export interface CalmReminderPayload {
  title: string;
  body: string;
}

export function parseReminderTime(hhmm: string): ParsedReminderTime | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!match) return null;
  return {
    hour: Number(match[1]),
    minute: Number(match[2]),
  };
}

/**
 * Builds calm, guilt-free, tone-matched Lock Screen notification copy.
 * Never includes urgency countdowns, missed-day guilt, or clinical claims.
 */
export function buildCalmReminderNotificationPayload(options?: {
  displayName?: string;
  intention?: IntentionKey;
  quote?: string;
}): CalmReminderPayload {
  const cleanName = (options?.displayName ?? '').trim().slice(0, 24);
  const cleanQuote = (options?.quote ?? '').trim();

  const title = cleanName
    ? `Your quiet minute, ${cleanName}`
    : options?.intention
      ? `Seed of Affirmation · ${options.intention}`
      : 'Seed of Affirmation · 1 min';

  const body = cleanQuote
    ? `“${cleanQuote}”`
    : 'Your little moment is here. Ready to nurture a seed?';

  return { title, body };
}

export interface NativeReminderResult {
  scheduled: boolean;
  permissionDenied?: boolean;
  message: string;
}

export async function scheduleNativeDailyReminder(
  hhmm: string,
  payload?: CalmReminderPayload
): Promise<NativeReminderResult> {
  if (!isNativePlatform()) {
    return { scheduled: false, message: 'Not running in a native shell.' };
  }

  const parsed = parseReminderTime(hhmm);
  if (!parsed) {
    return { scheduled: false, message: 'Invalid reminder time.' };
  }

  const copy = payload ?? buildCalmReminderNotificationPayload();

  try {
    let perms = await LocalNotifications.checkPermissions();
    if (perms.display !== 'granted') {
      perms = await LocalNotifications.requestPermissions();
    }
    if (perms.display !== 'granted') {
      return {
        scheduled: false,
        permissionDenied: true,
        message: 'Notification permission was not granted. You can enable it in device settings.',
      };
    }

    // Cancel any previous daily reminder so rescheduling never duplicates
    await LocalNotifications.cancel({
      notifications: [{ id: DAILY_REMINDER_NOTIFICATION_ID }],
    });

    await LocalNotifications.schedule({
      notifications: [
        {
          id: DAILY_REMINDER_NOTIFICATION_ID,
          title: copy.title,
          body: copy.body,
          schedule: {
            on: { hour: parsed.hour, minute: parsed.minute },
            repeats: true,
            allowWhileIdle: true,
          },
        },
      ],
    });

    return {
      scheduled: true,
      message: `Daily native reminder scheduled for ${hhmm}.`,
    };
  } catch {
    return {
      scheduled: false,
      message: 'Could not schedule a native reminder on this device.',
    };
  }
}

export async function cancelNativeDailyReminder(): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await LocalNotifications.cancel({
      notifications: [{ id: DAILY_REMINDER_NOTIFICATION_ID }],
    });
  } catch {
    // Ignore cancel errors when no reminder exists
  }
}

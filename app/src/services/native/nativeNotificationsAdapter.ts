import { LocalNotifications } from '@capacitor/local-notifications';
import { isNativePlatform } from './platform';

export const DAILY_REMINDER_NOTIFICATION_ID = 1001;

export interface ParsedReminderTime {
  hour: number;
  minute: number;
}

export function parseReminderTime(hhmm: string): ParsedReminderTime | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!match) return null;
  return {
    hour: Number(match[1]),
    minute: Number(match[2]),
  };
}

export interface NativeReminderResult {
  scheduled: boolean;
  permissionDenied?: boolean;
  message: string;
}

export async function scheduleNativeDailyReminder(hhmm: string): Promise<NativeReminderResult> {
  if (!isNativePlatform()) {
    return { scheduled: false, message: 'Not running in a native shell.' };
  }

  const parsed = parseReminderTime(hhmm);
  if (!parsed) {
    return { scheduled: false, message: 'Invalid reminder time.' };
  }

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
          title: 'Seed of Affirmation',
          body: 'Your little moment is here. Ready to nurture a seed?',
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

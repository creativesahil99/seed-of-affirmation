export type ReminderPermissionStatus =
  | 'granted'
  | 'denied'
  | 'default'
  | 'unsupported'
  | 'insecure-context'
  | 'ios-install-required';

export interface ReminderCapabilityEnv {
  hasNotificationApi: boolean;
  hasPushManager: boolean;
  isSecureContext: boolean;
  isIos: boolean;
  isStandalonePwa: boolean;
  currentPermission: NotificationPermission | null;
  hasVapidKey: boolean;
}

export interface ReminderCapabilityReport {
  status: ReminderPermissionStatus;
  canRequestPermission: boolean;
  backgroundPushConfigured: boolean;
  explanation: string;
}

export function evaluateReminderCapability(env: ReminderCapabilityEnv): ReminderCapabilityReport {
  const backgroundPushConfigured = Boolean(env.hasPushManager && env.hasVapidKey);

  if (!env.isSecureContext) {
    return {
      status: 'insecure-context',
      canRequestPermission: false,
      backgroundPushConfigured: false,
      explanation: 'Notifications require HTTPS (or localhost during development).',
    };
  }

  if (env.isIos && !env.isStandalonePwa) {
    return {
      status: 'ios-install-required',
      canRequestPermission: false,
      backgroundPushConfigured: false,
      explanation:
        'On iPhone and iPad, install Seed of Affirmation to your Home Screen (Share → Add to Home Screen) to enable Web Push reminders.',
    };
  }

  if (!env.hasNotificationApi) {
    return {
      status: 'unsupported',
      canRequestPermission: false,
      backgroundPushConfigured: false,
      explanation:
        'Browser notifications are not supported here. Your reminder time is saved for when the app is open or on a supported device.',
    };
  }

  if (env.currentPermission === 'granted') {
    return {
      status: 'granted',
      canRequestPermission: false,
      backgroundPushConfigured,
      explanation: backgroundPushConfigured
        ? 'Notification permission granted. Background push reminders are ready once signed in.'
        : 'Browser permission granted. Scheduled background Web Push activates once your Firebase project VAPID key and push scheduler are deployed.',
    };
  }

  if (env.currentPermission === 'denied') {
    return {
      status: 'denied',
      canRequestPermission: false,
      backgroundPushConfigured: false,
      explanation:
        'Notification permission is currently blocked in your browser settings. You can re-enable it anytime in site permissions.',
    };
  }

  return {
    status: 'default',
    canRequestPermission: true,
    backgroundPushConfigured,
    explanation:
      'Opt in to allow gentle daily reminder notifications on supported browsers (never enabled automatically).',
  };
}

export function detectBrowserReminderEnv(): ReminderCapabilityEnv {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      hasNotificationApi: false,
      hasPushManager: false,
      isSecureContext: false,
      isIos: false,
      isStandalonePwa: false,
      currentPermission: null,
      hasVapidKey: false,
    };
  }

  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalonePwa =
    Boolean((navigator as unknown as { standalone?: boolean }).standalone) ||
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches);
  const hasNotificationApi = 'Notification' in window;

  return {
    hasNotificationApi,
    hasPushManager: 'PushManager' in window && 'serviceWorker' in navigator,
    isSecureContext: Boolean(window.isSecureContext),
    isIos,
    isStandalonePwa,
    currentPermission: hasNotificationApi ? Notification.permission : null,
    hasVapidKey: Boolean(import.meta.env.VITE_FIREBASE_VAPID_KEY?.trim()),
  };
}

export async function requestReminderPermission(): Promise<ReminderCapabilityReport> {
  const env = detectBrowserReminderEnv();
  const initial = evaluateReminderCapability(env);
  if (!initial.canRequestPermission || !env.hasNotificationApi) {
    return initial;
  }

  try {
    const result = await Notification.requestPermission();
    return evaluateReminderCapability({
      ...env,
      currentPermission: result,
    });
  } catch {
    return evaluateReminderCapability(env);
  }
}

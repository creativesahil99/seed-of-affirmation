import { describe, expect, it } from 'vitest';
import { sanitizeMilestonePayload } from '../../src/services/analytics/analyticsAdapter';
import { evaluateReminderCapability } from '../../src/services/notifications/reminderAdapter';
import { shouldRegisterWebServiceWorker } from '../../src/services/pwa/registerPwa';

describe('Phase 05 PWA registration guard, Web Push capability, and privacy analytics', () => {
  it('registers web Service Worker on secure web origins but NEVER inside Capacitor native shell', () => {
    expect(
      shouldRegisterWebServiceWorker({
        hasServiceWorker: true,
        isNativeCapacitor: false,
        isSecureOrigin: true,
      })
    ).toBe(true);

    expect(
      shouldRegisterWebServiceWorker({
        hasServiceWorker: true,
        isNativeCapacitor: true,
        isSecureOrigin: true,
      })
    ).toBe(false);

    expect(
      shouldRegisterWebServiceWorker({
        hasServiceWorker: true,
        isNativeCapacitor: false,
        isSecureOrigin: false,
      })
    ).toBe(false);
  });

  it('detects iOS Home-Screen PWA requirement, denied state, and supported opt-in accurately', () => {
    const iosBrowserTab = evaluateReminderCapability({
      hasNotificationApi: false,
      hasPushManager: false,
      isSecureContext: true,
      isIos: true,
      isStandalonePwa: false,
      currentPermission: null,
      hasVapidKey: false,
    });
    expect(iosBrowserTab.status).toBe('ios-install-required');
    expect(iosBrowserTab.canRequestPermission).toBe(false);
    expect(iosBrowserTab.explanation).toMatch(/Home Screen/i);

    const iosInstalledPwa = evaluateReminderCapability({
      hasNotificationApi: true,
      hasPushManager: true,
      isSecureContext: true,
      isIos: true,
      isStandalonePwa: true,
      currentPermission: 'default',
      hasVapidKey: true,
    });
    expect(iosInstalledPwa.status).toBe('default');
    expect(iosInstalledPwa.canRequestPermission).toBe(true);
    expect(iosInstalledPwa.backgroundPushConfigured).toBe(true);

    const deniedDesktop = evaluateReminderCapability({
      hasNotificationApi: true,
      hasPushManager: true,
      isSecureContext: true,
      isIos: false,
      isStandalonePwa: false,
      currentPermission: 'denied',
      hasVapidKey: false,
    });
    expect(deniedDesktop.status).toBe('denied');
    expect(deniedDesktop.canRequestPermission).toBe(false);
  });

  it('strips any spoken text or PII fields from product milestone analytics payloads', () => {
    const clean = sanitizeMilestonePayload({
      event: 'first_plant',
      dayCount: 1,
      gardenCount: 1,
      transcript: 'I am worthy of love and kindness',
      email: 'user@example.com',
      name: 'Maya',
      audio: 'raw-bytes',
    });

    expect(clean).toEqual({
      event: 'first_plant',
      dayCount: 1,
      gardenCount: 1,
    });
  });
});

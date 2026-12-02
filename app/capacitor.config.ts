import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor configuration for Seed of Affirmation (Android & iOS).
 * IMPORTANT: `appId` is provisional until explicitly confirmed by the user before release signing.
 * Always serves the locally packaged `dist/` bundle (never a remote hosted URL).
 */
const config: CapacitorConfig = {
  appId: 'com.seedofaffirmation.app',
  appName: 'Seed of Affirmation',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
  ios: {
    contentInset: 'automatic',
    limitsNavigationsToAppBoundDomains: true,
  },
  plugins: {
    LocalNotifications: {
      iconColor: '#256849',
    },
  },
};

export default config;

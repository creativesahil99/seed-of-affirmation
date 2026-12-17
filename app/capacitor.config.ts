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
  // Brand cream behind the web view so overscroll / safe areas never show a black native background.
  backgroundColor: '#f7f8f2',
  android: {
    allowMixedContent: false,
    backgroundColor: '#f7f8f2',
  },
  ios: {
    // Draw edge-to-edge under the status bar & home indicator; CSS env(safe-area-inset-*) handles spacing.
    contentInset: 'never',
    backgroundColor: '#f7f8f2',
    limitsNavigationsToAppBoundDomains: true,
  },
  plugins: {
    LocalNotifications: {
      iconColor: '#256849',
    },
  },
};

export default config;

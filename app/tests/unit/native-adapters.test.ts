import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DAILY_REMINDER_NOTIFICATION_ID,
  parseReminderTime,
} from '../../src/services/native/nativeNotificationsAdapter';
import { getRuntimePlatform, isNativePlatform } from '../../src/services/native/platform';

describe('Phase 06 Capacitor Android config, manifest permissions, and native adapters', () => {
  it('safely detects web platform in jsdom without throwing', () => {
    expect(isNativePlatform()).toBe(false);
    expect(getRuntimePlatform()).toBe('web');
  });

  it('parses valid HH:MM daily reminder times cleanly and rejects invalid inputs', () => {
    expect(parseReminderTime('07:00')).toEqual({ hour: 7, minute: 0 });
    expect(parseReminderTime('21:45')).toEqual({ hour: 21, minute: 45 });
    expect(parseReminderTime('00:05')).toEqual({ hour: 0, minute: 5 });
    expect(parseReminderTime('24:00')).toBeNull();
    expect(parseReminderTime('invalid')).toBeNull();
    expect(DAILY_REMINDER_NOTIFICATION_ID).toBe(1001);
  });

  it('configures Capacitor to serve local dist/ bundle without remote server URL', () => {
    const capConfig = fs.readFileSync(path.resolve(process.cwd(), 'capacitor.config.ts'), 'utf8');
    expect(capConfig).toContain("webDir: 'dist'");
    expect(capConfig).toContain('allowMixedContent: false');
    expect(capConfig).not.toMatch(/url:\s*['"]https?:\/\//);
  });

  it('declares required Android runtime permissions and Android 11+ speech/TTS queries', () => {
    const manifestPath = path.resolve(
      process.cwd(),
      'android/app/src/main/AndroidManifest.xml'
    );
    const manifest = fs.readFileSync(manifestPath, 'utf8');
    expect(manifest).toContain('android.permission.RECORD_AUDIO');
    expect(manifest).toContain('android.permission.POST_NOTIFICATIONS');
    expect(manifest).toContain('android.speech.RecognitionService');
    expect(manifest).toContain('android.intent.action.TTS_SERVICE');
    expect(manifest).toContain('android:allowBackup="false"');
  });
});

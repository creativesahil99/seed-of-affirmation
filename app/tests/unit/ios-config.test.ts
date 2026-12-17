import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createLocalAuthAdapter } from '../../src/services/auth/authAdapter';

describe('Phase 07 Capacitor iOS config, Info.plist privacy keys, SPM plugins, and safe areas', () => {
  it('configures iOS safe contentInset and app-bound navigation in capacitor.config.ts', () => {
    const capConfig = fs.readFileSync(path.resolve(process.cwd(), 'capacitor.config.ts'), 'utf8');
    // Edge-to-edge with brand cream background (no black status/home-indicator strips on iPhone)
    expect(capConfig).toContain("contentInset: 'never'");
    expect(capConfig).toContain("backgroundColor: '#f7f8f2'");
    expect(capConfig).toContain('limitsNavigationsToAppBoundDomains: true');
  });

  it('declares required iOS microphone, speech recognition, and export compliance Info.plist keys', () => {
    const plistPath = path.resolve(process.cwd(), 'ios/App/App/Info.plist');
    const plist = fs.readFileSync(plistPath, 'utf8');
    expect(plist).toContain('<key>NSMicrophoneUsageDescription</key>');
    expect(plist).toContain('<key>NSSpeechRecognitionUsageDescription</key>');
    expect(plist).toContain('<key>ITSAppUsesNonExemptEncryption</key>');
    expect(plist).toContain('<false/>');
  });

  it('registers all four Capacitor 8 plugins in iOS Swift Package Manager manifest', () => {
    const spmPath = path.resolve(process.cwd(), 'ios/App/CapApp-SPM/Package.swift');
    const spm = fs.readFileSync(spmPath, 'utf8');
    expect(spm).toContain('CapacitorCommunitySpeechRecognition');
    expect(spm).toContain('CapacitorCommunityTextToSpeech');
    expect(spm).toContain('CapacitorHaptics');
    expect(spm).toContain('CapacitorLocalNotifications');
  });

  it('applies top, bottom, and horizontal iOS safe-area insets in layout styles and viewport-fit=cover', () => {
    const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    const layoutCss = fs.readFileSync(path.resolve(process.cwd(), 'src/styles/layout.css'), 'utf8');
    expect(html).toContain('viewport-fit=cover');
    expect(layoutCss).toContain('env(safe-area-inset-top)');
    expect(layoutCss).toContain('env(safe-area-inset-bottom)');
    expect(layoutCss).toContain('env(safe-area-inset-left)');
    expect(layoutCss).toContain('env(safe-area-inset-right)');
  });

  it('exposes Sign in with Apple on AuthAdapter and fails cleanly when Firebase is unconfigured', async () => {
    const localAuth = createLocalAuthAdapter();
    await expect(localAuth.linkOrSignInApple()).rejects.toThrow(/Firebase Auth is not configured/i);
  });
});

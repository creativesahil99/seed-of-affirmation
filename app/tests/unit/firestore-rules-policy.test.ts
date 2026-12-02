import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');

describe('Phase 04 Firestore security rules policy verification (static)', () => {
  const rulesText = fs.readFileSync(RULES_PATH, 'utf8');

  it('denies all access by default and enforces owner-only uid matching', () => {
    expect(rulesText).toContain("rules_version = '2';");
    expect(rulesText).toMatch(/match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
    expect(rulesText).toContain('return request.auth != null;');
    expect(rulesText).toContain('return isSignedIn() && request.auth.uid == uid;');
  });

  it('keeps entitlements, plants, dailySessions, and gardens server-write-only', () => {
    expect(rulesText).toMatch(/match \/entitlements\/\{entitlementId\}[\s\S]*?allow write: if false;/);
    expect(rulesText).toMatch(/match \/plants\/\{plantId\}[\s\S]*?allow write: if false;/);
    expect(rulesText).toMatch(/match \/dailySessions\/\{localDate\}[\s\S]*?allow write: if false;/);
    expect(rulesText).toMatch(/match \/gardens\/\{gardenId\}[\s\S]*?allow write: if false;/);
  });

  it('prevents direct client tampering with capacity or admin flags on user profile', () => {
    const allowedKeysBlock = rulesText.match(/function onlyAllowedProfileKeys[\s\S]*?\}/)?.[0] ?? '';
    expect(allowedKeysBlock).not.toContain("'capacity'");
    expect(allowedKeysBlock).not.toContain("'entitlements'");
    expect(allowedKeysBlock).not.toContain("'isAdmin'");
    expect(rulesText).toMatch(/allow delete: if false;/);
  });
});

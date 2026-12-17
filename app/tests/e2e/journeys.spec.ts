import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR = path.resolve(process.cwd(), '../docs/screenshots/phase-09');
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

async function assertNoHorizontalOverflow(page: import('@playwright/test').Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(overflow).toBe(false);
}

test.describe('Production preview build (no dev controls)', () => {
  test('guest first plant journey, reload persistence, tappable plant, and production-only checks', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:4173/');

    // Clear any leftover browser storage cleanly
    await page.evaluate(async () => {
      localStorage.clear();
      if ('indexedDB' in window) {
        indexedDB.deleteDatabase('seed-of-affirmation-db');
      }
    });
    await page.reload();

    await expect(page.getByRole('heading', { name: /good things/i })).toBeVisible();
    // Developer simulation tools MUST be absent in production build
    await expect(page.getByTestId('dev-tools')).toHaveCount(0);
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-welcome.png') });

    // V3 Splash -> 5-step illustrated onboarding -> Ready Card -> Ritual
    await page.getByRole('button', { name: /plant my first seed/i }).click();
    await expect(page.getByRole('heading', { name: /what should we call you/i })).toBeVisible();
    await page.getByLabel(/first name/i).fill('Sahil');
    await page.getByRole('button', { name: /continue/i }).click();

    await expect(page.getByRole('heading', { name: /what would you like to nurture/i })).toBeVisible();
    await page.getByRole('button', { name: /continue/i }).click();

    await expect(page.getByRole('heading', { name: /what tone feels best/i })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-onboarding-tone.png') });
    await page.getByRole('button', { name: /continue/i }).click();

    await expect(page.getByRole('heading', { name: /how do you prefer to practice/i })).toBeVisible();
    await page.getByRole('button', { name: /continue/i }).click();

    await expect(page.getByRole('heading', { name: /one calm daily nudge/i })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-onboarding-reminder.png') });
    await page.getByRole('button', { name: /maybe later/i }).click();

    await expect(page.getByRole('heading', { name: /welcome, sahil/i })).toBeVisible();
    await page.getByRole('button', { name: /begin my first ritual/i }).click();
    await expect(page.getByTestId('minimal-ritual')).toBeVisible();

    // First-time 4-step walkthrough appears on first Ritual visit and dismisses cleanly
    await expect(page.getByTestId('ritual-walkthrough')).toBeVisible();
    await page.getByRole('button', { name: /^next$/i }).click();
    await page.getByRole('button', { name: /^next$/i }).click();
    await page.getByRole('button', { name: /^next$/i }).click();
    await page.getByRole('button', { name: /got it/i }).click();
    await expect(page.getByTestId('ritual-walkthrough')).toHaveCount(0);

    // Capture tall mobile production preview (412x924 Pixel 7, zero dev tools) to verify balanced spacing
    await page.setViewportSize({ width: 412, height: 924 });
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'mobile-412-ritual-prod.png') });
    await page.setViewportSize({ width: 1440, height: 900 });

    // Switch to Touch Count and count 2 reps
    await page.getByRole('tab', { name: /touch count/i }).click();
    await page.getByRole('button', { name: /tap to count/i }).click();
    await page.getByRole('button', { name: /tap to count/i }).click();
    await expect(page.getByText('Tap to count · 2 / 5')).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-ritual.png') });

    // Pause & save, then reload to verify real IndexedDB/localStorage persistence
    await page.getByRole('button', { name: /pause & save/i }).click();
    const initialThemeDialog = page.getByRole('dialog', { name: /choose app appearance/i });
    if (await initialThemeDialog.isVisible({ timeout: 2000 }).catch(() => false)) {
      await initialThemeDialog.getByRole('radio', { name: /^light/i }).click();
    }
    await expect(page.getByRole('button', { name: /continue my ritual/i })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('button', { name: /continue my ritual/i })).toBeVisible();

    // Resume and complete remaining 3 repetitions
    await page.getByRole('button', { name: /continue my ritual/i }).click();
    for (let i = 0; i < 3; i += 1) {
      await page.getByRole('button', { name: /tap to count/i }).click();
    }

    await expect(page.getByRole('heading', { name: /look what you’ve grown/i })).toBeVisible();
    await page.getByRole('button', { name: /plant in my garden/i }).click();
    await expect(page.getByRole('heading', { name: /make room for growth/i })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-planting.png') });
    await expect(page.getByRole('heading', { name: /you did it!/i })).toBeVisible({
      timeout: 5000,
    });
    await expect(page.getByRole('button', { name: /share bloom card/i })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-celebrate.png') });

    await page.getByRole('button', { name: /continue to garden/i }).click();
    // Dismiss one-time Appearance choice pop-up if shown on first garden arrival
    const themeDialog = page.getByRole('dialog', { name: /choose app appearance/i });
    if (await themeDialog.isVisible({ timeout: 1500 }).catch(() => false)) {
      await themeDialog.getByRole('radio', { name: /^light/i }).click();
    }
    await expect(page.getByText('1 / 30 plants')).toBeVisible();

    // Reload and verify 1 plant persisted
    await page.reload();
    await expect(page.getByText('1 / 30 plants')).toBeVisible();

    // Tap the earned plant directly inside the living garden SVG
    await page.getByRole('button', { name: /plant 1, grown on/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // Phase 05 PWA verification: manifest link, active service worker, and real offline reload
    const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(manifestHref).toBeTruthy();
    const manifestRes = await page.request.get(
      new URL(manifestHref!, 'http://127.0.0.1:4173/').toString()
    );
    expect(manifestRes.status()).toBe(200);
    const manifestJson = (await manifestRes.json()) as { name?: string; icons?: unknown[] };
    expect(manifestJson.name).toBe('Seed of Affirmation');
    expect(Array.isArray(manifestJson.icons) && manifestJson.icons.length >= 2).toBe(true);

    // Phase 09 Release verification: standalone /privacy.html returns HTTP 200 with account deletion anchor
    const privacyRes = await page.request.get('http://127.0.0.1:4173/privacy.html');
    expect(privacyRes.status()).toBe(200);
    const privacyHtml = await privacyRes.text();
    expect(privacyHtml).toContain('id="delete-account"');
    expect(privacyHtml).toContain('Zero raw audio storage');

    // Wait for Workbox service worker to activate and control the page
    const swActive = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg.active);
    });
    expect(swActive).toBe(true);

    // Real offline reload test: network offline -> reload -> app and saved 1 plant still load from SW cache
    await page.context().setOffline(true);
    await page.reload();
    await expect(page.getByText('1 / 30 plants')).toBeVisible();
    await page.context().setOffline(false);
  });
});

test.describe('Dev server visual & responsive verification (30-plant, night, expansion, mobile)', () => {
  test('captures desktop, tablet, and mobile screenshots with zero horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:5173/');

    // Dev tools MUST be available in dev mode
    const devTools = page.getByTestId('dev-tools');
    await expect(devTools).toBeVisible();
    await devTools.locator('summary').click();
    await page.getByRole('button', { name: /preview full garden/i }).click();
    await page.getByRole('button', { name: /load full garden preview/i }).click();
    const themeDialog = page.getByRole('dialog', { name: /choose app appearance/i });
    if (await themeDialog.isVisible({ timeout: 1500 }).catch(() => false)) {
      await themeDialog.getByRole('radio', { name: /^light/i }).click();
    }

    await expect(page.getByText('30 / 30 plants')).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-garden-30-day.png') });

    // Night lighting toggle
    await page.getByRole('button', { name: /night lighting/i }).click();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-garden-30-night.png') });
    await page.getByRole('button', { name: /morning lighting/i }).click();

    // My growth (calendar + separate 30-slot collection)
    await page.getByRole('navigation', { name: /main navigation/i }).getByRole('button', { name: /my growth/i }).click();
    await expect(page.getByText(/garden 1 · 30\/30/i)).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-growth-30.png') });

    // My space (profile) — verify Sound muted by default, honest local sync badge & Motion toggle
    await page.getByRole('navigation', { name: /main navigation/i }).getByRole('button', { name: /my space/i }).click();
    await expect(page.getByRole('heading', { name: /my space/i })).toBeVisible();
    await expect(page.getByTestId('sync-status')).toContainText(/local mode/i);
    await expect(page.getByRole('button', { name: 'Sound: off' })).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-profile.png') });

    // Verify Botanical Midnight Dark Mode toggle inside Me -> Appearance
    await page.getByRole('radio', { name: /^dark$/i }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-profile-dark.png') });
    await page.getByRole('radio', { name: /^light$/i }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    // Verify Privacy & disclosures modal opens and closes cleanly
    await page.getByRole('button', { name: /privacy & disclosures/i }).click();
    await expect(page.getByRole('dialog', { name: /privacy and disclosures/i })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // Verify reduced-motion toggle sets .motion-off on body cleanly
    await page.getByRole('button', { name: 'Motion: on' }).click();
    await expect(page.locator('body')).toHaveClass(/motion-off/);
    await page.getByRole('button', { name: 'Motion: off' }).click();
    await expect(page.locator('body')).not.toHaveClass(/motion-off/);

    // Expansion screen & simulated unlock preserves Garden 01 and opens Garden 02
    await page.getByRole('button', { name: /view expansion/i }).click();
    await expect(page.getByRole('heading', { name: /more room to flourish/i })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'desktop-expand.png') });

    await page.getByRole('button', { name: /unlock 30 spaces/i }).click();
    await expect(page.getByText('0 / 30 plants')).toBeVisible();
    await page.getByRole('button', { name: /← previous/i }).click();
    await expect(page.getByText('30 / 30 plants')).toBeVisible();
    // Wait for toast to auto-dismiss before responsive visual screenshots
    await expect(page.getByRole('status')).toHaveCount(0, { timeout: 5000 });

    // Tablet 768x1024
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'tablet-768-garden.png') });

    // Mobile 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'mobile-390-garden.png') });

    await page.getByRole('navigation', { name: /mobile navigation/i }).getByRole('button', { name: /growth/i }).click();
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'mobile-390-growth.png') });

    await page.getByRole('navigation', { name: /mobile navigation/i }).getByRole('button', { name: /me/i }).click();
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'mobile-390-profile.png') });

    // Mobile practice ritual screenshot — verify zero horizontal overflow, walkthrough replay, & updated layout
    await page.getByRole('navigation', { name: /mobile navigation/i }).getByRole('button', { name: /garden/i }).click();
    await page.getByRole('button', { name: /practice again/i }).click();
    await expect(page.getByTestId('minimal-ritual')).toBeVisible();
    // Dismiss walkthrough if shown so we capture clean ritual first, then replay for tour screenshot
    if ((await page.getByTestId('ritual-walkthrough').count()) > 0) {
      await page.getByRole('button', { name: /^skip$/i }).click();
    }
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'mobile-390-ritual.png') });

    // Capture live walkthrough callout screenshot on mobile 390x844
    await page.getByRole('button', { name: /sound, music and custom affirmations/i }).click();
    await page.getByRole('button', { name: /replay quick screen guide/i }).click();
    await expect(page.getByTestId('ritual-walkthrough')).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'mobile-390-ritual-tour.png') });
    await page.getByRole('button', { name: /^skip$/i }).click();

    // Narrow mobile 320x568 overflow check
    await page.setViewportSize({ width: 320, height: 568 });
    await page.getByRole('navigation', { name: /mobile navigation/i }).getByRole('button', { name: /garden/i }).click();
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'mobile-320-garden.png') });
  });
});

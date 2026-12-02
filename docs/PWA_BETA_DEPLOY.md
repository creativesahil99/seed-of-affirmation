# Phase 05 — PWA & Firebase Hosting HTTPS Beta Deployment Guide

No live site has been published automatically. Run these steps **only after explicit user approval** when you are ready to deploy an expiring HTTPS preview channel for real-device testing.

---

## 1. Local Production PWA Verification (Zero Cost)

1. Build the production bundle inside `app/`:
   ```powershell
   cd app
   npm run build
   ```
   Confirm `app/dist/` contains:
   * `index.html`
   * `manifest.webmanifest`
   * `sw.js` + `workbox-*.js`
   * `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `favicon.svg`
   * Hashed `/assets/*.js` and `/assets/*.css` (with Firebase SDK code-split into its own vendor chunk)
   * Zero `docs/`, `reference/`, or developer simulation tools (`DevTools` tree-shaken out).

2. Preview locally over `http://127.0.0.1:4173`:
   ```powershell
   npm run preview
   ```

---

## 2. Explicit Firebase Hosting Site Creation (Required for New Projects)

As of **October 15, 2026**, Firebase no longer auto-creates a default Hosting site on new projects. Before your first preview deploy:

1. Authenticate Firebase CLI (never paste tokens into chat):
   ```powershell
   firebase login
   ```
2. Select your project (or copy `app/.firebaserc.example` → `app/.firebaserc`):
   ```powershell
   cd app
   firebase use <YOUR_FIREBASE_PROJECT_ID>
   ```
3. Create an explicit Hosting site if none exists:
   ```powershell
   firebase hosting:sites:create <YOUR_UNIQUE_SITE_ID>
   ```
   Then map `"site": "<YOUR_UNIQUE_SITE_ID>"` inside `app/firebase.json` under `"hosting"` if your project uses a custom site ID.

---

## 3. Deploy Private HTTPS Beta Preview Channel First

Always verify on a temporary preview URL before any public live deploy:

```powershell
cd app
npm run build
firebase hosting:channel:deploy beta-preview --expires 7d
```

Do **not** run `firebase deploy --only hosting` (live production channel) until preview testing passes and you explicitly approve public launch.

---

## 4. Real-Device Beta Verification Checklist (Required Over HTTPS)

Once your HTTPS preview channel URL is live, test directly on physical devices:

* **Android Chrome:**
  * Open the HTTPS preview URL → verify **Install app** prompt / Add to Home Screen works.
  * Complete a 5×5 ritual with a **real physical microphone** (verify permission prompt, spoken recognition, `Hear it` non-self-count, and offline manual fallback).
  * Turn on Airplane Mode → reload installed PWA → verify offline shell renders and saved plants remain intact.
  * Test Notification opt-in in **My space**.
* **iPhone Safari (iOS 16.4+):**
  * Open the HTTPS preview URL in Safari → verify **My space** explains that Home Screen install is required for iOS Web Push.
  * Tap **Share → Add to Home Screen** → launch the installed icon → verify standalone viewport, safe-area inset bottom nav, real microphone prompt/fallback, offline reload, and iOS notification permission opt-in.

Record the tested OS/browser versions and results in `docs/STATUS.md` before promoting to live or starting Phase 06 (Android Capacitor).

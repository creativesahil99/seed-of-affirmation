# Phase 09 — Release Readiness & Final QA Checklist

**Project:** Seed of Affirmation  
**Audit Date:** December 2, 2026  
**Release Gate:** Ready for **private HTTPS beta testing** once Firebase/Hosting is connected; **do NOT submit to App Store / Google Play or enable live billing without explicit founder approval and completion of the remaining real-device & store items below.**

---

## 1. Acceptance Criteria Audit (`docs/05_TEST_RELEASE.md`)

| Area | Criterion | Status | Evidence |
| :--- | :--- | :--- | :--- |
| **Core Daily Loop** | Guest first plant without signup; 5×5 ritual (25 reps); pause/resume; manual fallback | **Verified (Web/Unit/E2E)** | `ritual.test.ts`, `app-ui.test.tsx`, `journeys.spec.ts` (Chromium) |
| **Voice & Audio** | Single count per utterance; anti-self-count (`250ms` quiescence + mutual exclusion); accent/homophone tolerance; 25 bundled Apache-2.0 Kokoro MP3 clips; muted-by-default sound + garden ambience | **Verified (Unit + Brave Live)** | `voice-machine.test.ts`, `release-readiness.test.ts`, live Brave verification (`a173ca9`, `4bb9649`, `c1dd56b`) |
| **Rewards & Dates** | 1 collectible/day; idempotent server transaction; timezone window; guest linking + collision merge; calendar dates & streaks across missed days/midnight | **Verified (Unit)** | `calendar.test.ts`, `backend-transactions.test.ts`, `offline-outbox.test.ts` |
| **Living Garden** | 0/1/7/8/20/21/30 stages; stable plant coordinates; auto local-time day/night + override; free watering; full garden permits free practice; expansion keeps Garden 01 & adds +30 | **Verified (Unit/E2E)** | `garden.test.ts`, `journeys.spec.ts`, `docs/screenshots/phase-09/` |
| **Accessibility & Responsive** | Keyboard nav, focus-trapped modals, ARIA labels/progress, reduced motion (`.motion-off`), `320/390/768/1440px` zero horizontal overflow, iOS/Android safe areas, background pause | **Verified (Unit/E2E)** | `ios-config.test.ts`, `journeys.spec.ts` (zero overflow across all 4 viewports) |
| **PWA & Offline** | Valid `manifest.webmanifest`, cleared PNG icons, Workbox SW precaching (46 entries incl. 25 MP3 clips & `/privacy.html`), update banner, real offline reload, native SW skip guard | **Verified (Chromium E2E)** | `pwa-notifications.test.ts`, `journeys.spec.ts` (`setOffline(true)` reload) |
| **Privacy & Control** | Standalone `/privacy.html` + `#delete-account`, in-app Privacy modal, zero raw audio storage, non-medical framing, virtual-plant disclosure, JSON export & local/cloud delete | **Verified (Unit/E2E)** | `public/privacy.html`, `release-readiness.test.ts`, `journeys.spec.ts` |
| **Security & Dev Exclusion** | Zero dev simulation controls in production `dist/`; zero exposed secrets or signing keys; strict `firestore.rules` (`allow write: if false` on rewards, entitlements, `aiUsage`) | **Verified (Scan/Unit/E2E)** | Production bundle scan (`0` matches), `firestore-rules-policy.test.ts`, `ai-billing.test.ts` |
| **AI & $1 Billing** | Curated fallback; crisis/safety/quota server guards (`2/day`); sandbox $1 idempotent ledger + restore purchases; live AI & live charges strictly OFF | **Verified (Unit/E2E)** | `ai-billing.test.ts`, `docs/AI_BILLING_GUIDE.md` |

---

## 2. Dependency Security Audit (December 2, 2026)

Production dependency audits were executed directly against npm (`npm audit --omit=dev`):

1. **`app/` (`4 high` — single root transitive package):** `@grpc/grpc-js <= 1.13.5` (`GHSA-m9gg-hp2v-232j`, `GHSA-f596-whhp-79r4`) pulled in by `firebase` (`@firebase/firestore` Node gRPC transport).
   * **Impact on Web/PWA/Capacitor:** Low/non-reachable in browser bundles — Vite builds use Firestore's browser Fetch/WebChannel transport, not `@grpc/grpc-js`.
   * **Action:** Do **not** run `npm audit fix --force` (which downgrades to `firebase@9.14.0`). Update `firebase` once upstream Firebase JS SDK releases a minor bump with `@grpc/grpc-js >= 1.14`.
2. **`app/functions/` (`8 moderate` — single root transitive package):** `uuid < 11.1.1` (`GHSA-w5hq-g745-h8pq`) pulled in by `firebase-admin@13` via `gaxios`/`google-gax`/`@google-cloud/firestore`.
   * **Impact:** Affects `uuid` v3/v5/v6 buffer bounds when custom `buf` is passed; our Cloud Functions do not call `uuid` directly.
   * **Action:** Upgrade `firebase-admin` to `^14.5.1` alongside compatible `firebase-functions` before enabling live production Cloud Functions.

---

## 3. Verification Environment Log (Honesty Record)

### Actually Tested & Verified
* **Host OS & Toolchain:** Windows, Node `v24.14.1`, npm `11.11.0`, Git `2.53.0.windows.2`.
* **Automated Browser E2E:** Playwright Chromium `159.0.8154.6` (production preview `127.0.0.1:4173` + dev server `127.0.0.1:5173`; viewports `1440×900`, `768×1024`, `390×844`, `320×568`).
* **Interactive Desktop Check:** Brave Browser (Windows) — verified local mic voice-activity fallback, human Kokoro MP3 playback, auto local-time day/night lighting, seed-packet animation, flower sway, and bloom/garden audio.

### NOT Yet Verified (Must Be Tested Before Public Store Submission)
* **Real iPhone Safari (HTTPS PWA):** Must be tested after deploying `app/dist/` to an HTTPS preview URL (verify Add to Home Screen, mic permission, audio playback, offline launch).
* **Real Android Chrome (HTTPS PWA):** Must be tested after HTTPS deploy (verify Install App, Web Speech recognition, offline launch).
* **Live Firebase Emulator & Hosted Backend:** Blocked locally on this Windows host (requires JDK 21 + `firebase-tools` + user-owned Firebase project).
* **Native Android `.apk`/`.aab` & Physical Android QA:** Blocked locally (requires Android Studio + Android SDK + JDK; see `docs/ANDROID_GUIDE.md`).
* **Native iOS `.ipa`, Signing & TestFlight / Physical iPhone QA:** Blocked locally (requires macOS + Xcode or Mac CI runner; see `docs/IOS_GUIDE.md`).
* **Real Store Sandbox Receipts (Google Play Billing / Apple StoreKit 2 / Web Checkout):** Requires configured store products, verified merchant country eligibility, and live/sandbox accounts (see `docs/AI_BILLING_GUIDE.md`).

---

## 4. Fastest Way to Test on Your Real iPhone & Android Phone First (No Mac Needed)

Because iPhone Safari and Android Chrome require **HTTPS** for microphone access and PWA installation, deploying the static `app/dist/` folder to a free HTTPS preview host lets you test on **both phones in ~5 minutes**:

1. **Option A — Firebase Hosting Preview Channel (Recommended if using Firebase):**
   Follow `docs/PWA_BETA_DEPLOY.md` (`firebase login`, `firebase hosting:channel:deploy beta`).
2. **Option B — Zero-config static drop (Netlify Drop / Cloudflare Pages):**
   Upload only the `app/dist/` folder (never `docs/` or `reference/`) to get an instant `https://...` URL.
3. **On your iPhone (Safari):** Open the `https://` URL → tap **Share → Add to Home Screen** → launch from Home Screen → test voice, Hear it, garden sounds, and Airplane Mode offline launch.
4. **On your Android phone (Chrome):** Open the `https://` URL → tap **Install app** → test voice recognition, Hear it, reminders, and offline launch.

---

## 5. Final Pre-Submission Store Gate (Explicit Founder Approval Required)

Before publishing to Google Play, Apple App Store, or enabling paid services:
- [ ] Confirm final brand name & unique reverse-domain App/Bundle ID (currently provisional `com.seedofaffirmation.app`).
- [ ] Confirm public Privacy Policy URL (`https://<domain>/privacy.html`) and Account Deletion URL (`https://<domain>/privacy.html#delete-account`).
- [ ] Complete real-device QA on physical Android & iPhone (PWA + native Capacitor builds).
- [ ] Complete Google Play Data Safety form & Apple App Privacy nutrition labels matching `public/privacy.html`.
- [ ] Verify merchant country eligibility, tax/GST/VAT setup, and store billing accounts (`docs/AI_BILLING_GUIDE.md`).
- [ ] Capture store screenshots from real phone builds (no dev controls visible) and confirm developer program fees (Google Play one-time / Apple annual) + Firebase/AI cost controls before enabling live billing.

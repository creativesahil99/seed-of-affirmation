# Phase 01 Audit & Implementation Plan — Seed of Affirmation

**Audit Date:** 2 December 2026  
**Auditor Role:** Senior Software Engineer & UI/UX Implementation Specialist  
**Scope:** Phase 01 Audit only (read-only inspection of `reference/`, environment verification, local prototype execution, compatibility verification, architecture & implementation planning). No application code in `app/` was scaffolded or modified, and `reference/` remains completely unchanged.

---

## 1. Executive Summary

The `Seed-of-Affirmation-Antigravity-Handoff` workspace contains a complete, self-contained HTML/CSS/JS/SVG baseline (`reference/approved-mvp.html` and its PWA-wrapped sibling `reference/prototype/index.html`) along with design/product documentation (`docs/01_PRODUCT.md`–`06_SOURCES.md`), staged phase prompts (`prompts/01_AUDIT.md`–`09_RELEASE.md`), and seven visual reference assets (`reference/visuals/`).

The approved prototype cleanly proves the core emotional and functional loop (**Speak it. Grow it. Plant it.**): a guest-first 5×5 daily affirmation ritual, five-stage plant growth, an illustrated blue hand transplanting the bloom into a living 30-plant landscape, separate dated monthly calendar vs. 30-slot plant collection, watering recovery after missed days, and free practice even when the garden is full.

To evolve this into a production-ready cross-platform Web / PWA / Android / iOS product inside `app/` without losing visual identity or core behaviors, we must decompose the monolithic 43-line HTML file into a modular **React 19 + TypeScript 6 + Vite 8** architecture with a pure domain layer, typed platform adapters (Web Speech / Capacitor Native), **Firebase** authoritative backend, accessible UI refinements, and dev-only demo controls.

---

## 2. Installed Development Tools & Machine Environment

Verified on Windows (`e:\AI PRODUCT BUILDING WORK\Affirmation Seed App\Antigravity Data\Seed-of-Affirmation-Antigravity-Handoff`) on 2 December 2026:

| Tool / Variable | Status | Observed Version / Path | Required In |
| :--- | :--- | :--- | :--- |
| **Node.js** | Installed | `v24.14.1` (`C:\Program Files\nodejs\node.exe`) | Phase 02+ (meets Node 24 LTS recommendation) |
| **npm / npx** | Installed | `11.11.0` (`C:\Program Files\nodejs\npm.ps1`) | Phase 02+ |
| **Git** | Installed | `2.53.0.windows.2` (`C:\Program Files\Git\cmd\git.exe`) | Phase 01+ (**Note:** `.git` is **not initialized** in handoff directory yet) |
| **VS Code (`code`)** | Installed | `C:\Users\LENOVO\AppData\Local\Programs\Microsoft VS Code\bin\code.cmd` | Optional IDE |
| **Python** | Not installed | Windows Store stub only (`WindowsApps\python.exe`, inaccessible) | Not required (Node.js handles all local tooling) |
| **Java (`java` / `javac`)** | Missing | `JAVA_HOME` unset | Phase 04 (Firebase Emulator Suite requires JDK 11/21+) & Phase 06 (Android Gradle) |
| **Firebase CLI (`firebase`)** | Missing | Not on PATH | Phase 04–05 (can be installed as project devDependency `firebase-tools` or globally) |
| **Android SDK / `adb`** | Missing | `ANDROID_HOME` & `ANDROID_SDK_ROOT` unset | Phase 06 (Android Studio + SDK + Emulator/Device) |
| **macOS / Xcode** | N/A (Windows host) | Windows cannot compile/sign native iOS binaries | Phase 07 (requires macOS + Xcode or Mac cloud CI runner) |
| **Chrome Remote Debugging** | Blocked | `DevToolsActivePort` missing (`ENOENT`) | Phase 01 live automated browser screenshot capture (see Section 12) |

**Recommended immediate environment action before Phase 02:** Initialize Git (`git init`, configure identity if needed, and create the initial baseline commit preserving `reference/` and `docs/`).

---

## 3. Reference Files & Visual Assets Inspection

### 3.1 Comparison: `reference/approved-mvp.html` vs. `reference/prototype/index.html`

Both files are 43 lines long (`approved-mvp.html`: 48,883 chars; `prototype/index.html`: 49,122 chars). A line-by-line diff confirms they are **100% identical in CSS, markup templates, SVG artwork, and business logic**, differing in exactly two places:

1. **Line 1 (`<head>`):** `reference/prototype/index.html` adds `<link rel="manifest" href="manifest.webmanifest">`.
2. **Line 42 (end of `<script>`):** `reference/prototype/index.html` appends service worker registration on `https:`, `localhost`, or `127.0.0.1`:
   ```js
   if(('serviceWorker' in navigator)&&(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
   ```

### 3.2 Supporting Prototype PWA Files

- `reference/prototype/manifest.webmanifest`: `name: "Seed of Affirmation"`, `short_name: "Seed"`, `display: "standalone"`, `background_color: "#f7f8f2"`, `theme_color: "#f7f8f2"`, 192px & 512px PNG icons (`icon-192.png`, `icon-512.png`).
- `reference/prototype/sw.js`: Basic network-first service worker (`CACHE = 'seed-affirmation-v1'`), pre-caching 5 files (`./`, `./index.html`, `./manifest.webmanifest`, `./icon-192.png`, `./icon-512.png`), with same-origin GET fetch fallback to cache / `./index.html`.
- `reference/prototype/README.md`: Confirms prior validation used Chromium in-memory tests with mocked `localStorage` (localhost/file navigation was blocked); live mic, persistent reload, hosted PWA install, push notifications, and billing were unverified.

### 3.3 Visual References (`reference/visuals/`)

- **`01-geometric-illustration.webp`** *(inspiration only — not cleared for production)*: Bauhaus flat geometric ritual language — oversized electric-blue hand, coral/pink speech bubble, yellow scalloped seed packet, two-tone terracotta pot with dark soil, bumblebee, soft sky-blue geometric modular shapes.
- **`02-garden-start.webp`, `03-garden-growing.webp`, `04-garden-flourishing.webp`** *(inspiration only — not cleared for production)*: Three-tier living garden richness progression (open meadow → wooden fence + foreground tree → multi-tree meadow with sun, birds, butterflies, bees, wildflowers).
- **`05-mvp-welcome.png`, `06-mvp-desktop.png`, `07-mvp-mobile.png`**: Approved baseline screenshots of the MVP Welcome screen (desktop), 30-plant full-bloom Garden (desktop), and 30-plant full-bloom Garden (mobile). Note that in `07-mvp-mobile.png`, capturing a full-page mobile screenshot caused `position: fixed; bottom: 0` `.mobile-nav` to render mid-document over the "You showed up today." card — an artifact of full-page screenshot stitching with fixed bottom bars.

---

## 4. Complete Inventory of Screens, Components, Illustrations & Animations

### 4.1 Layout Shell & Global Chrome
- **Desktop Sidebar (`234px`, collapses to `190px` at `≤1000px`, hidden at `≤700px`):** Brand SVG logo (`seed of affirmation` / `Speak it. Grow it. Plant it.`), 4 navigation items (`My garden`, `Affirmations`, `My growth`, `My space`), footer note (`Small steps count. Growth is not a race. Local MVP · v1.0`).
- **Mobile Bottom Navigation (`≤700px`):** Fixed 4-column bar (`Garden`, `Speak`, `Growth`, `Me`) with `env(safe-area-inset-bottom)` padding and active green pill icon badge.
- **Topbar:** Desktop crumb (`A space for your own pace.`) or mobile logo + live formatted date pill (`Weekday, Month Day`).
- **Global Overlays:** Modal backdrop + dialog (`#modal-root`, Escape key closes), `aria-live="polite"` toast (`#toast-root`, 3.8s auto-dismiss), collapsible `<details class="demo">Prototype testing tools</details>` (Next day, Skip a day, Preview full garden, Reset).

### 4.2 Views (10 Screens) & Modals (5 Dialogs)

| # | View ID | Purpose & Key Elements |
| :--- | :--- | :--- |
| 1 | `welcome` | Guest hero (`Good things grow within.`), `Plant my first seed →`, stage-5 pot art, `Your first plant is free. No account needed.` |
| 2 | `intention` | Intention selector (`Self-love`, `Confidence`, `Gratitude`, `Inner peace`, `Personal growth`), stage-0 pot + seed packet art, `Receive my seed →`, optional microphone/remote speech disclosure. |
| 3 | `ritual` | Active 5×5 ritual: `Pause & save`, live `potArt(Math.floor(n/5), count())`, 5-bar progress indicator, `Affirmation X of 5` + `N / 25 repetitions`, quoted affirmation, 5 repetition dots (`1..5` → `✓`), `70×70px` circular mic button with pulse animation, live status message, `Hear it` (TTS) & `Count repetition` (manual fallback). |
| 4 | `bloom` | Completion preview (`Look what you've grown.`), stage-5 bloom with sparkles, `Plant in my garden →` (or `Finish my practice` for practice-only/full garden). |
| 5 | `planting` | `Make room for growth.`, living garden SVG with animated blue hand lowering flower + root ball into soil (`2.4s` animation, `2.6s` auto-advance timer to `finish()`), plus manual `Continue to my garden`. |
| 6 | `celebrate` | `You did it!`, bloom preview, 3-card stats row, CTA (`Save my garden` for guest with `count()>0` else `Visit my garden`), secondary `Continue to garden`. |
| 7 | `garden` | Living SVG landscape (`Garden 01 · New beginnings / Growing together / In full bloom`), Morning/Night toggle, `X / 30 plants`, `Water garden` button, capacity progress bar, Prev/Next garden pagination (when `capacity > 30`), 3-stat row (`Plants grown`, `Day streak`, `Days of care`), `Today's ritual` CTA card (begin/continue/practice again + full-garden notice + `$1` expand CTA), `Garden care` card (resting vs. doing well, guest save prompt, reminder preference). |
| 8 | `growth` | Monthly calendar (Mon–Sun) with prev/next month navigation, flower icon (plant collected) vs. check icon (practice-only), blue today outline, clickable day cells; separate right-column `Plant collection` 30-slot (`6×5`) grid with garden switcher, meter, longest streak (`best()`), clickable plant slots. |
| 9 | `profile` | Local profile card (create local profile), Daily reminder presets (`07:00` Morning / `21:00` Bedtime) + `<input type="time">` + save/remove, Garden settings (`Motion: on/off`, `Daylight/Nighttime`), Garden land summary + `$1` expansion link, Data management (`Export progress` JSON, `Reset demo`). |
| 10 | `expand` | `More room to flourish.`, 30-plant garden preview, `$1.00` one-time simulated expansion, `Unlock 30 spaces · demo` (enabled only when `count() >= capacity`), `Back to my garden`. |

**Modals (5):** Local profile creation (`account`), post-profile reminder setup (`reminderModal`), day/plant detail showing all 5 affirmations (`detail`), full-garden preview confirmation (`full`), and reset confirmation (`reset`).

### 4.3 Design Tokens, SVG Illustrations & CSS Animations
- **Tokens (`:root`):** `--ink: #20372e`, `--muted: #617267`, `--line: #e3e9de`, `--green: #256849`, `--blue: #2058e8`, `--cream: #f7f8f2`, `--white: #fff`, `--pink: #f13d70`, `--yellow: #ffda59`. Font: system UI sans-serif `15px/1.5`; H1 `clamp(32px,4vw,52px)` weight `760`; cards `21px` radius / `22px` padding; buttons `13px` radius / `min-height: 47px`; scene `20px` radius.
- **SVG Generators:**
  - `icons` (11 inline stroke icons) & `logo` (sprout + sun).
  - `potArt(stage, variant)` (`420×365` viewBox): Bauhaus background geometry, terracotta pot, soil; stages `0` (seed packet), `1` (seed), `2` (sprout, `0.4` scale), `3` (leaves, `0.7` scale), `4` (pink bud + sun, `1.0` scale), `5` (6-petal bloom + sparkles).
  - `flower(x, y, s, i, health, animate)`: 4 archetypes (`i % 4`: 6-petal in 6 palette colors, 10-petal yellow daisy/sunflower, coral tulip) with thirsty droop (`rotate(14)`, `opacity: 0.57`, muted stem `#8f9e69`).
  - `tree(x, y, s, i)`: trunk, branches, swaying 5-circle canopy.
  - `gardenArt(list, night, planting)` (`700×405` viewBox): morning/night sky + sun/moon+stars, 2 clouds, hills, lawn, edge bushes, 35 grass tufts, 30 deterministic pseudo-random depth-sorted plant slots (`j = (i*17+15)%30`, scale `0.50..0.90`), progressive scenery (`0–7` meadow; `8–20` fence + right tree; `21–30` +2 trees + butterflies + birds in daylight), wind lines, planting hand+root-ball overlay, and 9 watering droplets.
- **CSS Keyframes:** `drift` (20s), `wind` (6s), `sway` (4.8s), `flutter` (9s), `wing` (0.35s), `pulse` (1.5s), `grow` (0.65s), `plantin` (2.4s), `handin` (2.4s), `drop` (1.3s). Controlled via `.motion-off` class and `@media (prefers-reduced-motion: reduce)`.

---

## 5. Data Structure, Storage Schema & Core Logic Audit

### 5.1 Current Storage Schema (`localStorage['seed-mvp-v1']`)

```ts
interface PrototypeStateV1 {
  v: 1;
  started: boolean;
  profile: { name: string } | null;
  intention: 'Self-love' | 'Confidence' | 'Gratitude' | 'Inner peace' | 'Personal growth';
  sessions: Record<string, { intention: string; plant: string | null; reps: number }>; // key: YYYY-MM-DD
  plants: Array<{ id: string; date: string; species: number; intention: string }>;     // id: 'p-YYYY-MM-DD'
  capacity: number; // default 30, +30 per unlocked land
  offset: number;   // demo day offset (dev-only in production)
  watered: string | null; // YYYY-MM-DD
  reminder: string;       // '' or 'HH:MM'
  motion: boolean;        // default true
  lighting: 'morning' | 'night';
  land: number;           // 0-based active garden index
  draft: { day: string; n: number; intention: string; practice: boolean } | null;
}
```

### 5.2 Audit of Prototype Helper Functions
- `fresh()` / `persist()`: Initializes defaults, merges persisted JSON if `old.v === 1`, catches `localStorage` write exceptions with a toast. No schema field-level validation (corrupted nested fields would throw at render time).
- `date(delta)` / `key(d)`: Uses local midday (`setHours(12,0,0,0)`) plus `data.offset + delta` to avoid DST midnight shifts when stepping days, formatting `YYYY-MM-DD`. Good baseline technique, though production must capture IANA timezone snapshots (`Intl.DateTimeFormat().resolvedOptions().timeZone`) and enforce server-authoritative daily reward windows.
- `draft()` / `start()` / `repetition()` / `finish()`: Enforces 25 repetitions (`Math.min(25, n + 1)`), allows pause/resume for the same `today()`, awards at most one collectible per local date (`if (!data.sessions[k])`), blocks 2nd+ collectible for guests (`count() === 0 || data.profile`), blocks extra collectibles when `count() >= data.capacity` or `d.practice === true`, sets `watered = today()`, clears `draft`, and advances to `celebrate`.
- `streak()`: Counts consecutive completed days starting from `today()` (if completed) or `yesterday` (if not yet completed today).
- `best()`: Iterates sorted session date keys and computes longest consecutive-day run.
- `thirsty()`: Returns `count() > 0 && (!data.watered || data.watered < key(date(-1)))` — triggers reversible resting/droop state if more than 1 calendar day passed since last watering; watering sets `data.watered = today()` for free.

### 5.3 Migration & Import/Export Strategy
- Because `localStorage` is origin-bound (`file://`, `localhost:4173`, `localhost:5173`, and hosted HTTPS domains do not share storage), Phase 02 will implement:
  1. Automatic read-only detection & one-time schema-validated migration from `seed-mvp-v1` (preserving original key untouched as backup) into IndexedDB (`idb`) when running on a shared origin.
  2. Validated JSON **Export & Import** (accepting both `v: 1` prototype exports and `v: 2` production exports via strict runtime schema validation) so users migrating from `approved-mvp.html` never lose earned plants.

---

## 6. Implemented Features vs. Pending Production Functionality

| Capability | Prototype (`reference/`) | Production Target (`app/`) | Target Phase |
| :--- | :--- | :--- | :--- |
| Guest welcome & 1st free plant | Implemented (local) | Preserved + Firebase Anonymous Auth migration | 02, 04 |
| 5 intentions × 5 affirmations × 5 reps | Implemented (curated) | Preserved; modular content + optional guarded AI later | 02, 08 |
| Pause & resume daily draft | Implemented (`localStorage`) | Preserved in IndexedDB + cloud draft sync | 02, 04 |
| Web Speech Recognition & TTS | Basic browser API + naive 75% word match | State machine, fuzzy/contraction/accent matcher, event deduplication, TTS-mic mutual exclusion | 03 |
| Native Speech Recognition & TTS | Not implemented | Typed Capacitor adapter (`@capacitor-community/speech-recognition`, `text-to-speech`) | 06, 07 |
| 5-stage growth & hand transplant | SVG/CSS (resets on full re-render) | Stable React SVG layers, per-rep motion feedback, optional Rive runtime once `.riv` assets exist | 02, 03 |
| Interactive living garden (0–7 / 8–20 / 21–30) | Implemented (plants not directly tappable) | Direct plant tap targets + plant detail drawer/modal, smooth transitions, pause when hidden | 02, 03 |
| Dated calendar + separate 30-slot tracker | Implemented | Preserved + improved SR labels, missed-day distinction, accessible contrast | 02 |
| Watering & reversible missed-day droop | Implemented | Preserved + synced `lastWateredLocalDate` | 02, 04 |
| Real accounts, cloud sync & guest linking | Local name string only | Firebase Auth (Anonymous → Email/Google/Apple linking with collision handling), Firestore, Cloud Functions | 04 |
| Authoritative 1/day reward & anti-duplication | Client clock/localStorage only | Server-authoritative Firestore transaction + idempotent offline outbox reconciliation | 04 |
| Reminders (Web Push & Native Local) | Foreground `setInterval` toast only | Opt-in Web Push (incl. iOS home-screen PWA) + Capacitor Local Notifications + TZ/DST rescheduling | 05, 06, 07 |
| PWA install, offline shell & updates | Basic 5-file `sw.js` | `vite-plugin-pwa` (Workbox), update banner, disabled inside Capacitor native shell | 05 |
| Garden expansion ($1 / +30 spaces) | Simulated local button | Simulated/off until Phase 08; server-verified receipts/entitlements & store restore flows | 08 |
| Privacy policy, export, import, account deletion | Export JSON + local reset only | Full JSON export/import, in-app privacy disclosures, full cloud + auth account deletion | 02, 04, 09 |
| Demo / time-travel testing tools | Exposed in production DOM | Strictly dev-only (`import.meta.env.DEV`), tree-shaken out of release builds | 02 |

---

## 7. Prototype Risks, Edge Cases & Code-Level Findings

1. **Full-DOM re-render resets CSS animations:** Every click executes `$('#app').innerHTML = ...`, restarting `cloud`, `sway`, `wind`, `flutter`, and re-triggering `.plant-grow` on every single repetition instead of only on stage advancement. Migrating to React components eliminates this immediately.
2. **Garden plants are not directly tappable in SVG:** `docs/01_PRODUCT.md` specifies "tap plant for details" in the living landscape; currently only calendar cells and the 30-slot grid open `detail()`. Phase 02 will add accessible interactive hit targets (`<g role="button" tabindex="0">`) on each earned plant in the garden.
3. **Speech recognition edge cases:**
   - Naive word inclusion (`words.filter(w => a.includes(w))`) breaks on contractions (`I'm` vs. `I am`), duplicates, and homophones/accents.
   - `r.onend` overwrites `status` after `onresult` fires; no deduplication guard for duplicate final result events; tapping `mic` while `speechSynthesis` is speaking relies only on `cancel()` without waiting for audio quiescence.
4. **Accessibility & WCAG AA contrast gaps discovered in CSS:**
   - `.scene-tools button` (Morning/Night toggles) are `36×36px` — below the `44×44px` minimum touch target guideline.
   - `.rep` dots (`#7388aa` on `#ffffff` ≈ `3.6:1`) and empty `.slot` numbers (`#9aab91` on `#f3f7ed` ≈ `2.2:1`) fail WCAG AA `4.5:1` contrast for small text; `--muted` (`#617267`) on `--cream` (`#f7f8f2`) is borderline (`~4.55:1`) at `11–12px`.
   - Modals lack keyboard focus trapping, backdrop-click dismissal, and focus restoration on close.
   - Animations do not pause when `document.hidden === true` (`visibilitychange` listener missing).
   - Calendar days lack non-color distinction between past missed days and upcoming future days.
5. **Client-side clock & single-device trust:** `localStorage` and `new Date()` can be edited freely; cross-device race conditions could mint duplicate plants without a server-authoritative Firestore transaction keyed by `{uid}/dailySessions/{localDate}`.
6. **Unlicensed visual inspiration files:** The four `.webp` images in `reference/visuals/` are inspiration only and must never be bundled into `app/public` or `app/src/assets`.
7. **Prototype intention naming drift:** `docs/01_PRODUCT.md` mentions `calmness` whereas the approved prototype uses `Inner peace` and adds `Personal growth`. We will preserve the approved prototype's 5 curated sets (`Self-love`, `Confidence`, `Gratitude`, `Inner peace`, `Personal growth`) unless the user explicitly asks to rename `Inner peace` to `Calmness`.

---

## 8. Security, Accessibility, Performance & Mobile Compatibility Requirements

- **Security & Privacy:**
  - Strict Firestore Security Rules denying all cross-user reads/writes (`request.auth.uid == uid`), verified with Firebase Emulator unit tests.
  - Authoritative Cloud Functions (callable/HTTPS) for daily ritual reward minting, garden capacity enforcement, and purchase entitlement verification; client never directly writes `entitlements` or increments `capacity`.
  - Zero raw audio persistence by default; explicit pre-permission disclosure that browser/OS speech recognition may process audio remotely; manual/silent mode always first-class.
  - Zero private spoken text logged to analytics (only anonymous funnel milestones: activation, first plant, D1/D7/D30 return, expansion interest).
  - Secrets never committed (`.env.*` gitignored; App Check & least-privilege service accounts; no signing keys in repo).
  - Full data export and irreversible account + subcollection deletion (App Store & Play Store compliance).
- **Accessibility (WCAG 2.1 AA):**
  - Keyboard-navigable controls, visible `3px` focus rings, accessible modal focus trap + Escape + focus return, proper `aria-live` polite announcements for repetition count/growth stage/toasts.
  - Minimum `44×44px` touch targets across all interactive buttons (including scene lighting toggles and calendar/slot controls where practical).
  - Fix low-contrast text tokens (`.rep`, empty `.slot`, subtle labels) while keeping the warm cream/green/blue visual identity intact.
  - Full `prefers-reduced-motion: reduce` + manual Motion toggle support; non-color indicators on calendar (icons + text/labels for completed, practiced, missed, today).
- **Performance:**
  - Smooth 60fps SVG/CSS animation with 30 rendered plants (`will-change` used sparingly, GPU-friendly `transform`/`opacity` only, memoized SVG sub-layers).
  - Pause all ambient animations automatically on `document.visibilitychange` (`hidden`) and in backgrounded native app states.
  - Code-split secondary views/modals and keep optional Rive runtime lazy-loaded only after `.riv` assets exist.
- **Mobile & Cross-Platform Compatibility:**
  - Responsive layout verified at `320px`, `390px`, `768px`, `1024px`, and `1440px` with zero horizontal overflow (`scrollWidth <= innerWidth`), `100dvh` dynamic viewport sizing, and `env(safe-area-inset-*)` padding for notched iOS/Android devices.
  - Disable web Service Worker registration when `Capacitor.isNativePlatform()` is true; native apps load packaged `dist/` locally.
  - Handle iOS Safari Web Push constraint (home-screen installed PWA only, iOS 16.4+) gracefully with honest UI messaging.

---

## 9. Verified Technology Stack & Dependency Version Plan

Verified against official documentation and npm registry on **2 December 2026**. Following `docs/06_SOURCES.md` ("Do not upgrade solely because a newer major exists"), versions are chosen for full peer-dependency compatibility across our toolchain:

| Layer | Package | Recommended Pin Range | Verification Notes (Dec 2026) |
| :--- | :--- | :--- | :--- |
| **Runtime** | Node.js | `24.14.1` (installed LTS) | Meets Vite 8, `vite-plugin-pwa` 2 (`>=20.19`), and Capacitor requirements |
| **UI Core** | `react`, `react-dom` | `^19.3.1` | Current stable React 19 release |
| **Bundler** | `vite`, `@vitejs/plugin-react` | `^8.4.0`, `^6.3.0` | Stable Vite 8 + React 19 plugin |
| **Language** | `typescript` | `~6.0.2` | **Critical finding:** TypeScript `7.0.2` (`tsgo`) dropped the legacy programmatic compiler API and is **not** natively supported by `typescript-eslint` yet. Pinning `~6.0.2` ensures clean type-aware linting and full Vite/Vitest compatibility. |
| **State & Local DB** | `zustand`, `idb` | `^5.1.0`, `^8.0.0` | Lightweight typed store + Promise-based IndexedDB for drafts & offline outbox |
| **Validation** | `zod` | `^3.24` or `^4.x` (verify at Phase 02) | Runtime validation for `seed-mvp-v1` migration & JSON import/export |
| **Routing** | Minimal history/hash router (`wouter` or lightweight custom History API router) | Zero/minimal deps | Supports browser back/forward + deep links cleanly inside both web and Capacitor |
| **PWA (Phase 05)** | `vite-plugin-pwa` | `^2.0.0` | Official peerDependency explicitly includes `vite ^8.0.0` |
| **Backend (Phase 04)** | `firebase`, `firebase-tools` | `^13.4.0`, `^15.37.0` (dev) | Note: Firebase Hosting no longer auto-creates default sites for new projects (since Oct 15, 2026); site must be created explicitly |
| **Native (Phase 06–07)** | `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/ios`, `@capacitor/haptics`, `@capacitor/local-notifications` | **Capacitor `8.x`** (`^8.6.3`) | **Critical finding:** While Capacitor `9.0.0` is newly released, `@capacitor-community/speech-recognition` (`8.0.0`) and `@capacitor-community/text-to-speech` (`8.0.2`) target `@capacitor/core >=8.0.0` / `^8.0.0`. Pinning matching **v8.x** across core/CLI/platforms/plugins guarantees native stability (re-check v9 community support before Phase 06). |
| **Animation (Optional)** | `@rive-app/react-canvas` | `^4.39.0` (deferred) | **Do not install until Phase 03+ when cleared `.riv` assets exist.** SVG/CSS first. |
| **Testing & Lint** | `vitest`, `@testing-library/react`, `@playwright/test`, `eslint`, `typescript-eslint` | `^5.1.2`, `^16.3.3`, `^1.65.1`, ESLint 9+/10 + TS-ESLint 8.x | Verified compatible with React 19, Vite 8, and TypeScript 6.0.x |

All versions will be pinned via `package-lock.json` when Phase 02 scaffolds `app/`.

---

## 10. Proposed Production Architecture (`app/`)

### 10.1 Directory Structure

```text
app/
├── public/                     # Cleared static icons, favicon, manifest assets
├── src/
│   ├── domain/                 # Pure TS rules (ZERO React/DOM/Firebase imports)
│   │   ├── types.ts            # Schema v2 types, Plant, Session, Garden, Entitlement
│   │   ├── affirmations.ts     # Curated intention sets (expandable)
│   │   ├── calendar.ts         # Local date keys, streak(), bestStreak(), month grid
│   │   ├── garden.ts           # Stage thresholds (0-7 / 8-20 / 21-30), deterministic 30 slots, thirsty()
│   │   ├── ritual.ts           # Pure 5x5 state transitions, 1/day collectible eligibility, speech matcher
│   │   └── migration.ts        # Validated v1 (seed-mvp-v1) -> v2 import/export & migration
│   ├── services/               # Typed platform adapter interfaces + web/native implementations
│   │   ├── storage/            # IndexedDB (idb) persistence + offline sync outbox
│   │   ├── speech/             # SpeechRecognitionAdapter & TtsAdapter (Web + Capacitor)
│   │   ├── notifications/      # ReminderAdapter (Web Push + Capacitor LocalNotifications)
│   │   ├── haptics/            # HapticsAdapter (No-op Web + Capacitor Haptics)
│   │   ├── auth/               # AuthAdapter (Local Guest -> Firebase Anonymous + Account Linking)
│   │   └── billing/            # BillingAdapter (Disabled/Simulated -> Verified Store/Web Checkout)
│   ├── store/                  # Zustand stores (session, garden, UI/toasts/modals)
│   ├── components/             # Accessible shared UI (Modal with focus trap, Button, Toast, Shell, Nav, Icons)
│   ├── features/
│   │   ├── onboarding/         # Welcome screen
│   │   ├── ritual/             # Intention, Active Ritual, Bloom, Planting, Celebrate, PotIllustration
│   │   ├── garden/             # Living Garden SVG scene, tappable plants, lighting/watering, GardenScreen
│   │   ├── growth/             # Monthly Calendar + separate 30-slot Collection Tracker
│   │   ├── profile/            # Account, reminders, motion/lighting, privacy, export/import/delete
│   │   └── expansion/          # Land expansion screen (simulated/off until Phase 08)
│   ├── dev/                    # Dev-only Prototype/Demo tools (guarded by import.meta.env.DEV)
│   └── styles/                 # Plain CSS tokens (tokens.css), layout.css, motion.css, components.css
├── tests/
│   ├── unit/                   # Vitest domain & adapter tests
│   ├── integration/            # Storage, migration, Firebase emulator & rules tests
│   └── e2e/                    # Playwright desktop (1440/768) & mobile (390/320) journeys
├── functions/                  # Firebase Cloud Functions (added in Phase 04)
└── capacitor.config.ts         # Native shell config (added in Phase 06)
```

### 10.2 Target Firestore Data Model (Phase 04)
- `users/{uid}`: `{ schemaVersion, displayName, isAnonymous, timezone, reminderTime, reminderEnabled, lighting, motion, createdAt, updatedAt }`
- `users/{uid}/gardens/{gardenId}`: `{ index, capacity: 30, plantCount, createdAt, source: 'free' | 'purchase' }`
- `users/{uid}/dailySessions/{localDate}`: `{ localDate, timezone, intention, reps: 25, awardedPlantId: string | null, mode: 'collectible' | 'practice', completedAt: serverTimestamp(), clientEventId }` (deterministic ID prevents duplicates across tabs/devices)
- `users/{uid}/plants/{plantId}`: `{ gardenId, slotIndex, species, intention, localDate, plantedAt: serverTimestamp() }`
- `users/{uid}/entitlements/{entitlementId}`: `{ type: 'garden_plot_30', provider, transactionId, status, grantedAt: serverTimestamp() }` (server-write-only)

---

## 11. Complete Phased Implementation Plan

Aligned strictly with `docs/04_ROADMAP.md` — each phase follows **Plan → Approval → Implement → Test → Screenshot Review → Status Report → Git Checkpoint**:

- **Phase 02 — Production Frontend (`app/`):** Scaffold React 19 + TS 6 + Vite 8 + Vitest + Playwright; port exact CSS tokens & responsive layout; extract pure `domain/` logic with unit tests (including midnight/DST/streak/capacity/full-garden/v1 migration); build all 10 screens & 5 accessible modals (adding tappable garden plants, WCAG contrast & 44px touch target fixes, focus trap, and `visibilitychange` animation pause); gate demo tools behind `import.meta.env.DEV`; verify desktop/mobile visual parity against `reference/visuals/`.
- **Phase 03 — Voice & Motion Polish:** Implement Web Speech Recognition state machine (explicit start/stop, deduplication, fuzzy/accent/contraction matching, TTS-mic lock, denial/offline manual fallback), per-repetition visual feedback, optional muted-by-default calm sound effects, polished planting & watering SVG/CSS transitions, and Rive adapter boundary ready for future cleared `.riv` assets.
- **Phase 04 — Firebase Backend & Auth:** Set up Firebase Emulator Suite (requires JDK install); author & test strict Firestore Security Rules; implement Anonymous Auth + guest-to-account linking (with existing-account collision handling); implement atomic daily-reward Cloud Function + offline IndexedDB outbox reconciliation; add account export & deletion.
- **Phase 05 — PWA & Private Beta:** Configure `vite-plugin-pwa` (offline shell, manifest, safe update prompt, disabled on native); opt-in Web Push reminders (incl. iOS home-screen PWA flow); create Firebase Hosting site & preview channel; test on real Android Chrome & iPhone Safari over HTTPS.
- **Phase 06 — Android (Capacitor):** Install Android Studio/SDK/JDK on Windows; add `@capacitor/android` (v8.x matching core); implement native Speech, TTS, Local Notifications, and Haptics adapters; verify on Android Emulator & physical Android device; prepare release AAB later after confirming package ID.
- **Phase 07 — iOS (Capacitor):** Build/sign on macOS + Xcode (or Mac cloud runner); wire iOS permissions (`NSMicrophoneUsageDescription`, `NSSpeechRecognitionUsageDescription`), native adapters, and TestFlight verification after confirming bundle ID.
- **Phase 08 — Guarded AI & Sandbox Billing:** Keep curated affirmations as instant fallback; add server-side guarded AI personalization with usage caps; implement sandbox `$1` garden expansion with server-verified store/web receipts and restore flows (no live billing without explicit approval).
- **Phase 09 — Release Readiness:** Privacy policy, store data safety disclosures, account deletion verification, final accessibility & performance audit (30 plants), store screenshots, and signed release builds upon explicit approval.

---

## 12. Actual Tests Performed, Local Execution Evidence & Blockers

### 12.1 Actions & Verification Actually Performed
1. **Complete static & visual audit:** Read `AGENTS.md`, `README_START_HERE.md`, all 7 files in `docs/`, `prompts/01_AUDIT.md`, `reference/approved-mvp.html`, `reference/prototype/*` (`index.html`, `README.md`, `manifest.webmanifest`, `sw.js`, `icon-192.png`), and visually inspected all 7 images in `reference/visuals/`.
2. **Exact HTML diff verification:** Programmatically compared `reference/approved-mvp.html` and `reference/prototype/index.html` via PowerShell `Compare-Object` — verified only manifest link (line 1) and SW registration (line 42) differ.
3. **Environment & toolchain audit:** Verified `node v24.14.1`, `npm 11.11.0`, `git 2.53.0.windows.2`, VS Code, absence of `.git` repository, and absence of Java/Firebase CLI/Android SDK.
4. **Local prototype server test:** Started a zero-dependency Node.js static server serving `reference/prototype/` at `http://127.0.0.1:4173` (verified listening in task log) and cleanly stopped it afterward.
5. **Live dependency & compatibility research:** Verified current stable versions and peer-dependency constraints via official documentation and npm registry (2 Dec 2026), identifying the TypeScript 6 vs. 7 `typescript-eslint` incompatibility and Capacitor 8 vs. 9 community plugin peer dependencies.

### 12.2 Blockers & Unperformed Tests (Truthfully Reported)
- **Blocker 1 — Automated Chrome DevTools Live Inspection & Fresh Screenshot Capture:** Attempting to launch the browser inspector against `http://127.0.0.1:4173/` failed with:
  > `Could not connect to Chrome. Cause: Could not find DevToolsActivePort for chrome at C:\Users\LENOVO\AppData\Local\Google\Chrome\User Data\DevToolsActivePort (ENOENT)`
  - **Impact:** Live interactive browser tests (reload persistence of `seed-mvp-v1`, live `sw.js` registration, live DOM `scrollWidth` overflow measurements at `320/390/768/1440px`, and freshly captured screenshots of all 10 screens) could **not** be executed automatically in this session. Baseline visual reference relied on the three existing PNGs in `reference/visuals/` (`05-mvp-welcome.png`, `06-mvp-desktop.png`, `07-mvp-mobile.png`) plus full source inspection.
  - **How to unblock immediately:** Open Google Chrome, navigate to `chrome://inspect/#remote-debugging`, enable remote debugging, and tell me to capture the live Phase 01 desktop & mobile screenshots (or proceed directly to Phase 02 where Playwright Chromium will also automate full-suite E2E tests and screenshots).
- **Blocker 2 (Future Phases, non-blocking for Phase 01–03):**
  - Git repository is not yet initialized in the handoff directory.
  - Java (JDK 11/21+) and `firebase-tools` will be required for Phase 04 (Firebase Emulator Suite).
  - Android Studio + Android SDK will be required for Phase 06 (Android).
  - macOS + Xcode (or a Mac cloud CI service) will be required for Phase 07 (iOS native build/signing).

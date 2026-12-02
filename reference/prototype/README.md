# Seed of Affirmation — Web MVP 1.0

Speak it. Grow it. Plant it.

## Run locally (no dependencies)
Open `index.html` in a desktop browser for the basic offline experience. For more reliable browser permissions and PWA testing, serve the folder using a local HTTP server:

```bash
python -m http.server 8000
```

Open `http://localhost:8000` in Chrome or Edge. For a phone or external testers, deploy the entire folder to an HTTPS static host (for example Vercel, Netlify or GitHub Pages). No build command is required. PWA installation and offline behavior require a supported browser and a working service worker; verify on target devices.

## What is implemented
- Guest welcome, intention selection, five affirmations × five repetitions, pause/resume
- Browser speech recognition and read-aloud support where available, plus manual counting
- Five plant-growth stages, planting hand animation and completion feedback
- Living landscape with stable plant positions, progressive trees and fence, butterflies, birds, wind and drifting clouds; morning/night switch and reduced-motion setting
- Actual monthly calendar and separate 30-slot garden collection, current and longest streak
- Local profile, browser persistence, reminder preferences and foreground reminder check
- Watering, reversible missed-day visual state, one collectible per calendar day
- Optional simulated $1 expansion of 30 spaces; free practice after the garden fills
- Progress JSON export, reset, and demo day/skip/full-garden controls

## Prototype testing
Expand **Prototype testing tools** near the bottom of any screen. Next day advances the demo date; Skip a day simulates an absence; Preview full garden replaces local demo data with 30 completed days (confirmation required). Use Count repetition 25 times to test without a microphone. The local profile is not authentication. No payment is collected. Reminder preferences do not produce notifications when the page is closed. Speech recognition may use a remote browser service; the app does not store audio. A supported browser and permission are required. The affirmation content is curated, not AI-generated.

## Architecture and next steps
The source is deliberately dependency-free HTML, CSS, JavaScript and SVG so it can be reviewed or deployed without npm. Illustrations and animations are original simplified SVG/CSS assets, not Rive files. For production, split the components into React/TypeScript modules, add Firebase authentication and server-side daily-session validation, cloud sync, secure billing, background notification infrastructure, AI personalization, professional Rive assets, accessibility and device testing. Replace demo controls before public release. Use server-verified timezone rules and transactions for collectible rewards and payments. Add privacy policy and account deletion before collecting personal data.

## Validation performed
JavaScript syntax check and Chromium in-memory interaction tests with mocked localStorage: guest journey, all 25 manual repetitions, planting, profile creation, reminder preference, stored-state writing, calendar, missed-day recovery, 30-plant garden, expansion and preservation of previous land. Desktop and mobile-width layouts inspected. The environment blocked navigation to file:// and localhost; actual localStorage persistence across reloads, live microphone, hosted PWA/service-worker installation, native notifications and payments were not tested.

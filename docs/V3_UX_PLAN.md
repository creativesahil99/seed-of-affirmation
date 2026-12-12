# Seed of Affirmation V3 — UX & Product Design Plan

**Prepared:** 8 Dec 2026  
**Status:** Design & Interactive Preview (Rev 2) complete — awaiting founder's final sign-off before Batch 1 development starts.  
**Live Baseline:** `https://seedofaffirmation.netlify.app` (verified matching local `app/dist/` at commit `0a7db4c`).

---

## 1. Competitor Research Summary (8 Dec 2026)
Founder studied 3 market references and Lock Screen presence:
1. **`I am — Daily Affirmations` (Monkey Taps):**
   - *Keep / Adapt:* Zero-scroll single-focus daily canvas, clean full-width pill rows, visual preview of reminders/widgets before requesting OS permission, subtle completion/streak micro-delight.
   - *Avoid:* ~30-screen invasive onboarding (~5 min), 3 paywalls before value, and abusing iOS Live Activities for countdown sales promos.
2. **`Daylio`:**
   - *Keep / Adapt:* Short illustrated onboarding (~6 screens, split illustration + bottom card), warm editorial aesthetic, single-pill reminder time picker, clean dated calendar + streak strip, shareable milestone card.
   - *Avoid:* Multi-category entry scroll bloat ("Scroll Down to Save"), persistent countdown sale banners, third-party therapy ads.
3. **`Motivation — Daily quotes` (Monkey Taps):**
   - *Keep / Adapt:* Affirmation **Tone** selector, compact multi-select pills, **"Your Personalized Plan Is Ready"** reflection card before Day 1, shareable story card.
   - *Avoid:* Multi-part ~28-screen onboarding and passive infinite swipe feed with no active ritual or living garden reward.

---

## 2. Locked V3 UX & Visual Principles
- **Preserve core brand theme & rules (`AGENTS.md` / `docs/02_DESIGN_SYSTEM.md`):**
  - Exact palette: Cream `#F7F8F2`, Ink `#20372E`, Primary Green `#256849`, Interaction Blue `#2058E8`, Pink `#F13D70`, Sun Yellow `#FFDA59`, Bauhaus botanical pot & living garden.
  - **100% custom `1.7px` rounded-stroke SVG icons** matching `app/src/components/Icons.tsx` — **zero raw system emojis** in UI, plus a **consistent circular `×` close button** (soft `#F1F5EE` circular surface + subtle `#E3E9DE` border + `aria-label="Close"`) replacing text "Close" buttons across all modals and bottom sheets.
  - First garden (30 spaces) stays free with zero signup/paywall before first bloom; core practice always free when full; zero ads or guilt copy.
  - Living Garden stays strictly separate from dated monthly Calendar and 30-slot Collection tracker.
- **Preserve all existing audio & monetization features:**
  - All **25 bundled calm Kokoro AI voice MP3s** (mapped across the real 5 intentions: `Self-love`, `Confidence`, `Gratitude`, `Inner peace`, `Personal growth`).
  - All **4 Kokoro coach clips** (`coach-intro`, `coach-breath`, `coach-repeat`, `coach-complete` — optional toggle in audio sheet).
  - All **5 ambient BGM music tracks** (`Birds & Nature`, `Soft Meditation`, `Deep Affirmation`, `Garden Planting`, `White Noise`) with smooth ducking behind voice + botanical SFX.
  - **\$2 Custom Affirmations** (accessible from both the Ritual sliders bottom sheet and Profile) and **\$1 Garden Expansion (+30 spaces)** (sandbox/off by default until explicit live billing approval).

---

## 3. Target V3 User Flow & Screen Architecture

### A. First-Launch Onboarding (Splash → 5 Quick Steps → Ready Card, ~25s, Always Skippable)
1. **Splash:** Brand leaf mark + Bauhaus pot + *"Good things grow within."* + *"First garden is free · No account required."*
2. **Q1 — Name (optional, Skip):** Daylio-style split illustration + card; stored locally.
3. **Q2 — Intention:** Real 5 Kokoro-voiced intentions (`Self-love`, `Confidence`, `Gratitude`, `Inner peace`, `Personal growth`).
4. **Q3 — Tone:** `Gentle & Grounding`, `Warm & Encouraging`, `Short & Direct`, `Confident & Bold` (prioritizes matching curated Kokoro-voiced lines + live quote preview; guides optional AI phrasing).
5. **Q4 — Default Practice Mode:** `Auto · Listen` (hands-free) vs. `Touch to Count` (own pace).
6. **Q5 — Calm Daily Reminder:** Live Lock Screen notification preview showing today's tone-matched affirmation + single time picker + Allow / Maybe later.
7. **Ready Reflection Card:** Echoes back Focus + Tone, Calm AI Voice + BGM, Mode, and Today's first seed → **"Plant my first seed"**.
*(Returning users skip onboarding automatically and land directly on Today or Living Garden.)*

### B. Minimal Zero-Scroll Daily Ritual Screen (Today Tab)
Fits cleanly inside one mobile viewport (`390×844` and `320×568`) with **zero vertical scrolling**:
- **Top Bar:** Compact Intention/Tone pill (`garden` + chevron → slide-up picker) · Thin 5-segment progress bar · Single `sliders` icon button (opens slide-up sheet for 5 BGM tracks, Auto-Flow pause pace `3s/4s/6s`, Coach Intro toggle, Audio mute, Voice mic option, and `\$2 Custom Affirmations`).
- **Center Hero:** Floating animated Bauhaus **Pot** (no heavy outer box) + live status line + centered **Affirmation Quote** (inline `refresh` swap before rep 1) + **5 progress dots** (soft breathing halo on active rep).
- **Bottom Action Dock:**
  - Clean 2-mode pill toggle: **`Auto · Listen`** | **`Touch Count`**.
  - **`Auto · Listen` (Hands-Free Choreography):**
    1. Optional gentle Coach Intro (*"gently close your eyes…"*).
    2. For reps `1 → 5`: **Calm Kokoro AI Voice reads the affirmation** (BGM ducks softly) → **quiet mental-repeat pause** (`4s` default, configurable `3s/4s/6s`) → **soft crystal chime** (luminous pentatonic `C5 → A5`, detuned sine shimmer + `2.756×` quartz-glass harmonic, gentle `22ms` felt-mallet attack, airy `2.2s` decay, low volume) + subtle haptic + automatic rep tick (`✓`) & pot growth SFX.
    3. After rep 5: Bloom chord → automatically transitions to **Bloom & Hand Planting**.
  - **`Touch Count`:** Primary **`Tap to count · N / 5`** button + compact `sound` icon to hear calm Kokoro AI voice once on demand.
  - **Minimal Headphones & DND Cue:** One whisper-quiet icon line below CTA (`Headphones · DND · Soft chime`) that fades out while playing; plus a **one-time compact bottom sheet** only on the very first `Start Auto-Flow` tap (remembered automatically via `seenAutoTip`).

### C. Full 4-Tab App Structure (Preserved)
1. **Garden:** Living landscape, Day/Night toggle, free Water, stable flower coordinates, calm `\$1` Expand entry.
2. **Today (Affirmations):** Minimal zero-scroll Ritual screen above.
3. **Growth:** Dated monthly Calendar + separate **30-slot Collection tracker** + streak.
4. **Profile:** Account, Reminders, Sound/BGM, **\$2 Custom Affirmations**, **\$1 Garden Expansion**, Restore Purchases, Privacy & Export.

---

## 4. Phased V3 Implementation Batches (Build One Approved Batch at a Time)
- **Batch 1 — Icons, Tone Engine & 5-Step Onboarding:**
  - Expand `app/src/components/Icons.tsx` with unified `1.7px` stroke icons (`sliders`, `headphones`, `bell`, `touch`, `play`, `pause`, `refresh`, `share`, `pen`, `plus`, `chevron`).
  - Persist new optional preferences (`displayName`, `tone`, `preferredMode`, `autoPauseSeconds`, `coachIntroEnabled`, `onboardingCompleted`, `seenAutoTip`) with Zod backward-compatible migration.
  - Build Splash + 5-step illustrated onboarding + Ready Card + returning-user routing.
- **Batch 2 — Minimal Single-Screen Ritual, Velvet Chime & Hands-Free Auto-Flow:**
  - Upgrade Ritual screen into the zero-scroll single-screen layout with Intention/Tone sheet, Sound/Music/Custom sheet, and 2-mode toggle (`Auto · Listen` + `Touch Count`).
  - Implement hands-free `Auto · Listen` engine (Kokoro AI voice + optional Coach intro + BGM ducking + mental-repeat pause + velvet-soft ascending chimes + auto-count `1→5` + auto-complete to Bloom) and one-time minimal Headphones/DND prep sheet.
- **Batch 3 — Calm Lock-Screen Reminder Payloads, Celebration Shimmer/Confetti & Shareable Bloom Card:**
  - Tone-matched daily notification copy for Capacitor Android/iOS & Web + Lock-Screen preview in Reminder modal.
  - Botanical petal confetti + luminous golden shimmer sweep + rising crystal congratulation fanfare (`Cmaj9` harp/crystal arpeggio, respecting `motion: false` & audio mute) when a newly grown plant settles in the Living Garden.
  - Optional locally generated **Shareable Bloom Card** (Canvas + Web Share API) on `CelebrateScreen`.

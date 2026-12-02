# Audio & Voice Provenance — Seed of Affirmation

## 1. Curated Affirmation & Meditation Coach Voice Clips (`app/public/audio/affirmations/*.mp3`, `app/public/audio/coach/*.mp3`)
* **Engine & Model:** [Kokoro-82M v1.0](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) via `kokoro-js` (`af_heart` voice, speed `0.90` for affirmations / `0.84` slow calm pace for meditation coach prompts, mono 24 kHz 64 kbps MP3).
* **License:** Apache License 2.0 (permissive for commercial and non-commercial distribution).
* **Architecture:** Pre-rendered offline during development into static MP3 files (25 affirmation clips + 4 coach prompts: `coach-intro`, `coach-breath`, `coach-repeat`, `coach-complete`) so Web, PWA, Android, and iOS ship lightweight studio audio with zero ML runtime overhead. Custom user-written affirmations fall back cleanly to slowed OS/browser neural TTS.

## 2. Ambient Background Music Loops (`app/public/audio/bgm/*.mp3`)
* **Source:** User-supplied ambient tracks from `Ambient sounds/`, losslessly trimmed on MPEG frame boundaries into lightweight looping clips (~684–900 KB each, 4.18 MB total) without modifying originals:
  * `bgm-white-noise.mp3` (default for *Confidence*)
  * `bgm-deep-affirm.mp3` (default for *Self-love*)
  * `bgm-meditation.mp3` (default for *Inner peace*)
  * `bgm-birds-nature.mp3` (default for *Gratitude* & *Personal growth*)
  * `bgm-garden-planting.mp3` (Garden & Planting scene ambience)
* **Mixing:** Plays softly behind speaking and listening with automatic volume ducking (`0.26` ambient presence → `0.14` during coach speech or microphone listening) and a **No BGM (Voice only)** option.
* **Store-Launch Reminder:** Verify commercial/royalty-free distribution rights for all 5 ambient BGM files before public App Store / Google Play submission.

## 3. Tactile Sound Effects (`app/src/services/audio/soundAdapter.ts`)
* **Source:** 100% original procedural Web Audio API synthesis (deep breath swell, listening-ready cue, ascending 1→5 confirming crystal chimes, seed-drop soil rustle, bloom harp & shimmer sparkles, watering ripples, and celebration chord).
* **Default State:** Silent mode starts muted (`sound: false`); launching **Guided eyes-closed session** enables audio for the session cleanly; pauses automatically when the app is hidden/backgrounded.

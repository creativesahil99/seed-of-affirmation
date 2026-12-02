# Audio & Voice Provenance — Seed of Affirmation

## 1. Curated Affirmation Voice Clips (`app/public/audio/affirmations/*.mp3`)
* **Engine & Model:** [Kokoro-82M v1.0](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) via `kokoro-js` (`af_heart` voice, speed `0.90`, mono 24 kHz 48 kbps MP3).
* **License:** Apache License 2.0 (permissive for commercial and non-commercial distribution).
* **Architecture:** Pre-rendered offline during development into static MP3 files so Web, PWA, Android, and iOS ship only lightweight audio clips with zero ML runtime overhead. Custom or future AI-generated affirmations fall back cleanly to OS/browser neural TTS.

## 2. Garden Ambience & Tactile Sound Effects (`app/src/services/audio/soundAdapter.ts`)
* **Source:** 100% original procedural Web Audio API synthesis (soft pink-noise breeze, gentle daylight birdsong, evening shimmer, soil-planting rustle, watering ripples, and calm celebration chords).
* **Default State:** Muted by default (`sound: false`); user-controlled via the 1-tap toggle on the Garden scene or in **My space → Garden settings**; pauses automatically when the app is hidden/backgrounded.

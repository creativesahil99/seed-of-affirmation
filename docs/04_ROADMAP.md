# Delivery roadmap and checkpoints
01 Audit: run original, compare standalone/archive, inventory UI/state, capture reference screenshots, record risk and version plan. No refactor.
02 Frontend: scaffold app/ React TS Vite; migrate layout/styles and domain logic in small steps, local persistence, preserve 25 repetitions, garden, calendar, demo controls dev-only; visual parity and tests.
03 Voice/motion: web speech adapter and TTS, fallback, state machine, garden effects and reduced motion. Test real devices when available; optional production Rive assets later.
04 Backend: Firebase emulator, rules, authentication, guest linking, atomic daily reward, offline reconciliation, export/delete. Request user-owned Firebase configuration only at integration. No billing without approval.
05 PWA/beta: manifest, icons, offline shell, update handling, HTTPS preview, reminders and real browser test; private beta first. User approves deployment. Review privacy and analytics.
06 Android: Capacitor add/sync, Android Studio, emulator + physical Android, microphone/TTS/notifications/haptics; signed AAB later. Confirm package ID before signing.
07 iOS: Mac/Xcode or cloud build, native adapters, permissions, signing, real iPhone and TestFlight; do not claim Windows can compile native iOS. Confirm bundle ID before signing.
08 AI/billing: curated fallback, server-side guarded AI, usage caps; sandbox $1 expansion and entitlement verification; approved live billing only.
09 Release: store policies, privacy, account deletion, accessibility, data safety, screenshots, beta retention, signed builds. Obtain explicit release approval.

For each phase: plan → approval → implementation → tests → screenshot review → status report → Git checkpoint. Never jump phases unless user explicitly approves scope. Phase 01 is ready to start; others pending.

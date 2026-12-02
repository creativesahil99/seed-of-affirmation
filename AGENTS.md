# Workspace rules — Seed of Affirmation
- Read README_START_HERE.md, docs/01_PRODUCT.md, docs/02_DESIGN_SYSTEM.md, docs/03_ARCHITECTURE.md, docs/04_ROADMAP.md and docs/05_TEST_RELEASE.md before changes.
- Original approved HTML and visual reference assets are immutable. Do not edit reference/. Implement only in app/ unless updating project docs or agreed tests. Existing prototype is visual and behavioral baseline, not production-safe code.
- Preserve visual identity and core user journey; no unsolicited redesign. Keep the living garden separate from calendar and 30-slot collection.
- One shared React + TypeScript + Vite app, PWA plus Capacitor; CSS tokens, accessible components, SVG/CSS first, Rive optional after assets exist. Verify versions and plugin compatibility against current official documentation and pin lockfile; avoid unreviewed dependencies.
- Work one approved phase at a time. Plan, implement, test, capture desktop/mobile screenshots, log results and remaining blockers, then stop for review. Record tasks in docs/STATUS.md. Never claim unperformed tests or builds.
- Do not delete or overwrite existing files, force-push, publish, enable billing, create live merchant products, or expose data without explicit user approval. Use least-privilege credentials, emulators and sandboxes; never ask for secrets in chat or commit them. No broad terminal auto-approval.
- No raw audio storage by default; disclose remote speech processing; manual/silent mode must remain available. Never make health treatment claims or punish missed days. Never delete earned plants.
- Enforce one collectible per local day, 30 spaces per garden, free practice when full, permanent purchase entitlement and idempotent completion. Test across midnight and devices. Account migration preserves guest progress.
- Any demo simulation must be clearly labeled and excluded from public builds. Do not treat local profiles, foreground timers or simulated payments as actual integrations.

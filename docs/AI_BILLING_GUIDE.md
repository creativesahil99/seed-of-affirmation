# Phase 08 — AI Affirmations & $1 Garden Expansion Billing Guide

Both **paid AI generation** and **live billing** remain **strictly disabled by default** (`AI_AFFIRMATIONS_ENABLED=false`, `LIVE_BILLING_ENABLED=false`) so zero paid API calls or real charges can occur without explicit approval.

---

## 1. Server-Side Guarded AI Affirmations (`generateDailyAffirmations`)

### Curated-First Fallback Guarantee
Every intention (`Self-love`, `Confidence`, `Gratitude`, `Inner peace`, `Personal growth`) always ships with 5 curated, verified affirmations bundled locally (alongside bundled Apache-2.0 Kokoro-82M voice clips). Users can always complete the full 25-repetition ritual 100% offline with zero AI dependency.

### Safeguards & Content Moderation (`app/functions/src/domain/aiAffirmations.ts`)
1. **Input sanitization:** Optional focus note is trimmed, stripped of control/bracket characters, and hard-capped at `120` characters.
2. **Crisis interception (runs before any provider call):** Crisis/self-harm phrasing immediately returns curated affirmations plus a clear non-medical support note directing the user to local emergency services or a crisis helpline (`988` / `findahelpline.com`). The app never attempts clinical or therapeutic advice.
3. **Prompt-injection & clinical-claim filter:** Requests asking to ignore instructions, diagnose, prescribe, or cure medical conditions fall back immediately to curated affirmations.
4. **Strict output validation:** AI output is only accepted if it contains **exactly 5** distinct, calm statements (4–18 words, 15–110 characters) with zero medical claims (`cure`, `diagnose`, `treat`, `medication`, `therapy`) and zero URLs. Any violation falls back cleanly to curated affirmations **without burning the user's daily quota**.

### Cost Control & Quotas
* **Per-user daily limit:** `MAX_DAILY_AI_GENERATIONS = 2` per local calendar date, tracked in `users/{uid}/aiUsage/{localDate}` (locked to `allow write: if false` in `app/firestore.rules`).
* **Per-call output cap:** `MAX_AI_OUTPUT_TOKENS = 220`.
* **Compute concurrency cap:** `maxInstances: 10` on `generateDailyAffirmations`.
* **Important GCP/Firebase billing note:** Cloud budget alerts send email notifications — they are **not hard spending caps**. Before enabling a paid LLM provider, configure **both** provider-side monthly spend caps and server-side per-user quota checks, and store API keys strictly in Firebase Functions Secrets (`firebase functions:secrets:set`), never in client code or `.env` files committed to Git.

---

## 2. Test-Only $1 Garden Expansion & Durable Entitlement Ledger

### Authoritative Ledger (`app/functions/src/domain/billingEntitlements.ts`)
* **SKU:** `garden_plot_30_usd1` (`$1.00 USD` one-time unlock for `+30` plant spaces; existing gardens are never overwritten or deleted, and free daily practice always remains available).
* **Server-write-only storage:** Entitlements live under `users/{uid}/entitlements/{provider}__{transactionId}` (`allow read: if isOwner(uid); allow write: if false;` in `app/firestore.rules`). Client code can never self-grant capacity.
* **Strict idempotency:** Replaying the same `provider` + `transactionId` (e.g. retried webhook, duplicate client submit, or store receipt re-verification) returns `status: 'already_granted'` and preserves exact capacity without double-granting `+30` spaces.
* **Live billing gate:** Live providers (`stripe_web`, `google_play`, `apple_app_store`) are rejected with `LIVE_BILLING_DISABLED` unless `LIVE_BILLING_ENABLED === 'true'` and a verified receipt/token is supplied.
* **Restore purchases (`restoreEntitlements`):** Recomputes authoritative capacity (`30 + activePlots * 30`) from durable active entitlements (ignoring revoked entries) and syncs across devices. Accessible from both the **Expand** screen and **My space**.

---

## 3. Store Billing Rules & Merchant Country Eligibility (Verify Before Live Billing)

Before enabling any live `$1.00` charge, verify your legal entity, country eligibility, and platform billing rules:

| Channel | Required Payment System | Key Rules & Verification Steps |
| :--- | :--- | :--- |
| **iOS App (App Store)** | **Apple In-App Purchase (StoreKit 2)** | Required by **Apple App Store Guideline 3.1.1** for digital goods consumed in-app (extra virtual garden plots). Configure `garden_plot_30_usd1` in App Store Connect, complete the Paid Applications Agreement + tax/banking forms, and verify signed StoreKit 2 JWS transactions server-side. Keep **Restore purchases** visible in-app. |
| **Android App (Google Play)** | **Google Play Billing (Library 7+)** | Required by **Google Play Payments Policy** for in-app digital unlocks. Verify Google Play Merchant Account country eligibility, create product `garden_plot_30_usd1` in Google Play Console, verify purchase tokens server-side via the Google Play Developer API, and acknowledge purchases within 3 days. |
| **Web / PWA** | **Web Checkout / Merchant of Record (e.g. Stripe Checkout, Paddle, or Lemon Squeezy)** | Verify merchant country availability and tax/VAT/GST obligations before selecting a web processor. For example, in regions where Stripe is invite-only or cross-border card rules apply (such as India), a **Merchant of Record** (Paddle / Lemon Squeezy) or a compliant local international gateway (e.g. Razorpay) handles global tax remittance and invoicing cleanly. Verify signed webhooks server-side before writing to `users/{uid}/entitlements`. |

### Cross-Platform Entitlement Consistency
Regardless of whether a user unlocks a plot on Web, Android, or iOS, server verification writes to the same `users/{uid}/entitlements` collection so their unlocked land stays restored across all signed-in devices.

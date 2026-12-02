# Phase 07 — iOS Native Build, QA & TestFlight Guide (Capacitor 8)

All Capacitor `8.x` runtime plugins (`@capacitor/ios`, `@capacitor-community/speech-recognition`, `@capacitor-community/text-to-speech`, `@capacitor/haptics`, `@capacitor/local-notifications`), `Info.plist` privacy usage descriptions, iOS safe-area insets, Sign in with Apple authentication support (Apple Guideline 4.8), and the iOS Xcode / Swift Package Manager project (`app/ios/`) are configured and synced from the shared `app/dist/` web build.

> **Platform limitation (honesty note):** This workspace runs on **Windows**. Native iOS `.ipa` compilation, code signing, iOS Simulator execution, and TestFlight archiving **cannot** be executed on Windows and require **macOS with Xcode** (or an approved macOS CI runner such as Xcode Cloud / GitHub Actions `macos-15`). No iOS binary was compiled or signed in this session.

---

## 1. Prerequisites (macOS + Apple Developer Account)

1. **macOS with Xcode 16+** installed from the Mac App Store (includes Swift Package Manager and iOS Simulator runtimes).
2. **Apple Developer Program membership** (required for physical device distribution, Sign in with Apple capability, Push/Local notification capabilities, and TestFlight).
3. **Confirm before signing (irreversible once published):**
   * **Bundle Identifier:** Currently provisional `com.seedofaffirmation.app` in `app/capacitor.config.ts` and `app/ios/App/App.xcodeproj/project.pbxproj`. Confirm your final unique Bundle ID before creating an App Store Connect record.
   * **Apple Developer Team ID:** Set in Xcode under **App target → Signing & Capabilities → Team** (never commit signing certificates, `.p12`, or `.mobileprovision` files — already gitignored).

---

## 2. Build & Sync Shared Web Bundle to iOS (macOS Terminal)

Every time frontend code or assets change inside `app/`:

```bash
cd app
npm install
npm run build
npx cap sync ios
npx cap open ios
```

Capacitor 8 manages iOS plugins cleanly via **Swift Package Manager (`app/ios/App/CapApp-SPM/Package.swift`)** — CocoaPods is not required. The synced SPM manifest wires all four native plugins:

* `@capacitor-community/speech-recognition` (Apple `SFSpeechRecognizer`)
* `@capacitor-community/text-to-speech` (Apple `AVSpeechSynthesizer` fallback behind the bundled Kokoro-82M MP3 voice clips)
* `@capacitor/haptics` (Taptic Engine impact/notification feedback)
* `@capacitor/local-notifications` (`UNUserNotificationCenter` daily local reminders)

---

## 3. Configured iOS Permissions, Safe Areas & Auth

* **`app/ios/App/App/Info.plist`:**
  * `NSMicrophoneUsageDescription` — discloses microphone use only on user tap for spoken affirmations, zero raw audio recording/storage, and silent manual fallback.
  * `NSSpeechRecognitionUsageDescription` — discloses Apple Speech Recognition usage when opting into voice mode.
  * `ITSAppUsesNonExemptEncryption` set to `false` (app uses standard HTTPS/TLS only) to streamline TestFlight export compliance.
* **Safe Areas (`app/index.html` + `app/src/styles/layout.css` + `app/capacitor.config.ts`):**
  * `viewport-fit=cover` enabled in `index.html`.
  * `ios.contentInset: 'automatic'` and `limitsNavigationsToAppBoundDomains: true` set in `capacitor.config.ts`.
  * Mobile `.main` and `.mobile-nav` apply `env(safe-area-inset-top)`, `env(safe-area-inset-bottom)`, `env(safe-area-inset-left)`, and `env(safe-area-inset-right)` so Dynamic Island, notch, status bar, and Home Indicator never clip content.
* **Sign in with Apple (App Store Guideline 4.8):**
  * Because the account modal offers **Continue with Google**, **Continue with Apple** is wired side-by-side in `app/src/services/auth/authAdapter.ts` (`OAuthProvider('apple.com')`), `useAppStore.ts`, and `AppModals.tsx`.
  * Before enabling cloud auth on iOS:
    1. Enable **Sign in with Apple** in **Apple Developer Portal → Identifiers → your Bundle ID → Capabilities** and in **Xcode → Signing & Capabilities → + Capability → Sign in with Apple**.
    2. Enable **Apple** as a Sign-in provider in **Firebase Console → Authentication → Sign-in method** and configure your Apple Services ID / OAuth redirect URI.
    3. For native WKWebView OAuth UX without popup blockers on iOS, pair Firebase Auth with `@capacitor-firebase/authentication` during the Mac build verification step if you enable Firebase sign-in on iOS.

---

## 4. Real iPhone & iOS Simulator QA Checklist

Run on **both** an iOS Simulator (e.g. iPhone 16 Pro / iPhone SE) and a **physical iPhone** before distributing via TestFlight:

* **Voice & Audio (`SFSpeechRecognizer` + Kokoro MP3 + `AVSpeechSynthesizer`):**
  * Tap the microphone in the Ritual screen → verify iOS shows the Microphone and Speech Recognition permission dialogs **only after tap** (never on cold launch).
  * Deny permission once → verify friendly guidance and immediate fallback to **Count repetition**.
  * Grant permission → speak affirmations aloud → verify 1 count per spoken repetition, natural accent/contraction tolerance, and that tapping **Hear it** stops the mic cleanly and never self-counts through the iPhone speaker.
  * Verify **Sound: off** by default, and verify turning **Sound: on** plays subtle garden ambience, seed-drop/bloom chimes, and respects the iPhone mute/audio session cleanly.
* **Local Notifications (`UNUserNotificationCenter`):**
  * Save a daily reminder time in **My space** → verify iOS notification permission prompt appears.
  * Background/lock the iPhone → verify reminder fires at the chosen local time, reschedules cleanly when edited, and cancels when removed.
* **Safe Areas, Dynamic Island & Motion:**
  * Inspect Welcome, Garden (day & night), Ritual, Bloom, Planting, Celebrate, My growth, My space, and Expand in Portrait on a Dynamic Island iPhone and a smaller iPhone SE.
  * Verify zero overlap with Dynamic Island/status bar (`safe-area-inset-top`) and Home Indicator (`safe-area-inset-bottom`), and zero horizontal scroll.
  * Toggle **Motion: off** → confirm animations and Taptic haptics are both disabled.
* **Offline & Data Persistence:**
  * Verify web Service Worker is **not** registered inside the Capacitor native shell (`Capacitor.isNativePlatform() === true`).
  * Enable Airplane Mode → cold-launch the app → verify full ritual flow, all 25 bundled Kokoro MP3 voice clips, and garden persistence work 100% offline.
* **Account & Privacy Compliance:**
  * Verify **Privacy & disclosures** modal opens cleanly and states non-medical wellness framing, zero raw audio storage, and virtual-plant disclosure.
  * Verify JSON export and **Delete account / Reset local data** flows work cleanly (required by App Store Guideline 5.1.1(v) when accounts are enabled).

---

## 5. TestFlight Archive & Distribution (Do Not Upload Without Approval)

Once all real-iPhone QA checks pass on macOS:

1. In Xcode, select **Any iOS Device (arm64)** as the run destination.
2. Verify `MARKETING_VERSION` (e.g. `1.0.0`) and increment `CURRENT_PROJECT_VERSION` (build number).
3. Run **Product → Archive**.
4. In the Xcode Organizer window, select the archive → **Validate App** first to catch missing icons, privacy strings, or signing mismatches.
5. Only after explicit approval, click **Distribute App → App Store Connect → Upload** for **TestFlight Internal Testing** first. Do not submit to App Store Review until Phase 08/09 readiness checks are complete.

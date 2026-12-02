# Phase 06 — Android Native Build, QA & Release Signing Guide (Capacitor 8)

All Capacitor `8.x` runtime plugins, native Speech/TTS/LocalNotifications/Haptics adapters, and the Android native project (`app/android/`) are configured and synced from the shared `app/dist/` web build. Because Android Studio, Android SDK, and Java (JDK) are not installed on this Windows machine yet, native APK compilation could not run locally in this session.

---

## 1. Windows Prerequisites for Local Android Builds

1. **Install Android Studio** (latest stable release from `https://developer.android.com/studio`).
   * Android Studio bundles a compatible **JDK (JetBrains Runtime / JDK 21)** and installs the **Android SDK**.
2. Open **Android Studio → Settings → Languages & Frameworks → Android SDK** and verify:
   * **SDK Platforms:** Latest Android API level (e.g., API 35/36) installed.
   * **SDK Tools:** Android SDK Build-Tools, Android SDK Command-line Tools, Android Emulator, and Android SDK Platform-Tools.
3. Configure Windows environment variables (then restart your IDE/terminal):
   * `ANDROID_HOME` = `%LOCALAPPDATA%\Android\Sdk`
   * `JAVA_HOME` = Android Studio's `jbr` directory (or your JDK 21 installation)
   * Add `%ANDROID_HOME%\platform-tools` to `PATH` so `adb` works in PowerShell.

---

## 2. Build & Sync Shared Web Bundle to Android

Every time frontend code changes inside `app/`:

```powershell
cd app
npm run build
npx cap sync android
```

To open the native project in Android Studio:

```powershell
npx cap open android
```

To build a local **Debug APK** from PowerShell (once `JAVA_HOME` and `ANDROID_HOME` are configured):

```powershell
cd app\android
.\gradlew.bat assembleDebug
```

Output debug APK: `app\android\app\build\outputs\apk\debug\app-debug.apk`.

---

## 3. Emulator & Physical Android Device QA Checklist

Test on **both** an Android Emulator (AVD) and a **physical Android phone** (USB debugging enabled) before release:

* **Voice & TTS:**
  * Tap the microphone in the Ritual screen → verify Android runtime `RECORD_AUDIO` permission dialog appears only on user tap.
  * Deny permission once → verify clear recovery guidance and immediate fallback to **Count repetition**.
  * Grant permission → speak affirmations aloud → verify 1 count per utterance, accent tolerance, and **Hear it** read-aloud never self-counts.
* **Local Notifications:**
  * Save a reminder time in **My space** → verify Android 13+ `POST_NOTIFICATIONS` permission prompt.
  * Verify reminder fires while app is backgrounded/closed, reschedules cleanly when time changes, and cancels cleanly when removed.
* **Haptics & Motion:**
  * Verify subtle haptics on repetition, stage growth, watering, and celebration; verify turning **Motion: off** silences both animations and haptics.
* **Offline & Safe Areas:**
  * Confirm web Service Worker is **not** registered inside Capacitor (`Capacitor.isNativePlatform() === true`).
  * Enable Airplane Mode → verify full app boots from packaged `dist/` and preserves garden/drafts across restarts.
  * Verify bottom navigation clears Android gesture navigation bar (`safe-area-inset-bottom`).

---

## 4. Release Signing & Google Play AAB (Do Not Upload Without Approval)

Before creating any signed release build for Google Play:

1. **Confirm your final unique Application ID** (currently provisional `com.seedofaffirmation.app` in `app/capacitor.config.ts` and `app/android/app/build.gradle`). Once published to Google Play, an Application ID **cannot** be changed.
2. **Generate an upload keystore strictly outside the repository** (never commit `*.jks` or `*.keystore` — already gitignored):
   ```powershell
   keytool -genkey -v -keystore C:\Users\<USER>\keys\seed-upload-key.jks -keyalg RSA -keysize 2048 -validity 10000 -alias seed-upload
   ```
3. Configure signing credentials via local environment variables or `app/android/keystore.properties` (gitignored), then build a signed **Android App Bundle (`.aab`)**:
   ```powershell
   cd app\android
   .\gradlew.bat bundleRelease
   ```
4. Enroll in **Play App Signing** in Google Play Console (Internal Testing track first; never upload or publish to Production without explicit approval).

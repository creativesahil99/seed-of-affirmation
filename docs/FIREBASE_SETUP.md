# Seed of Affirmation — Firebase Setup & Emulator Guide (Phase 04)

No credentials, live cloud project, or paid billing are preconfigured in this repository. Follow these steps when you are ready to connect your own Firebase project or run the local Firebase Emulator Suite.

---

## 1. Local Emulator Prerequisites (Zero Cost)

To run Auth, Firestore, Security Rules tests, and Cloud Functions locally without connecting to a live cloud project:

1. **Install Java (JDK 21 LTS):** Required by the Firebase Firestore Emulator.
   * Download from Adoptium (`https://adoptium.net/`) and restart your terminal.
   * Verify: `java -version`
2. **Install Firebase CLI:**
   ```powershell
   npm install -g firebase-tools
   firebase --version
   ```
3. **Install Cloud Functions dependencies:**
   ```powershell
   cd app\functions
   npm install
   npm run build
   ```
4. **Start the local Emulator Suite:**
   ```powershell
   cd app
   firebase emulators:start --project demo-seed-of-affirmation
   ```
5. **Run the frontend against local Emulators:**
   Copy `app/.env.example` to `app/.env.local` (gitignored) and set:
   ```env
   VITE_FIREBASE_API_KEY=demo-api-key
   VITE_FIREBASE_AUTH_DOMAIN=demo-seed-of-affirmation.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=demo-seed-of-affirmation
   VITE_FIREBASE_APP_ID=1:000000000000:web:demo
   VITE_FIREBASE_USE_EMULATORS=true
   ```
   Then run `npm run dev` inside `app/`.

---

## 2. Connecting Your Own Firebase Project (When Approved)

1. Create a Firebase project in the Firebase Console (Spark free tier initially).
2. Enable **Authentication**:
   * Turn on **Anonymous** sign-in (for guest first-plant preservation).
   * Turn on **Email/Password** and **Google** sign-in (for account linking).
3. Create a **Cloud Firestore** database in production mode (our `app/firestore.rules` denies all unauthorized access by default).
4. **Explicitly create a Firebase Hosting site** (required for new projects created after October 15, 2026, as default sites are no longer auto-provisioned).
5. Register a Web App in Firebase Console and copy the public web config into `app/.env.local` (never commit `.env.local` or any service account JSON).
6. Copy `app/.firebaserc.example` to `app/.firebaserc` (gitignored if kept local or replace with your project ID).
7. **Before deploying Cloud Functions (Blaze plan notice):**
   * Deploying Cloud Functions requires upgrading the project to the Blaze pay-as-you-go plan.
   * Configure **Google Cloud Budget Alerts** (note: budget alerts notify you; they are not automatic hard spending caps) and App Check / per-function max-instance limits before enabling live Cloud Functions.
   * Do not deploy or enable billing until you explicitly approve Phase 05+.

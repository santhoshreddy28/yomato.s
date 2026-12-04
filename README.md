# Yomato — hostel food ordering

One codebase, one Supabase database, three ways in:

| Who | How they get in |
|---|---|
| **Students** | Open the site (or the Android app). First launch asks name, mobile, block and room **once**; after that nothing is asked again. The address can be changed any time from the **top-right "Deliver to" chip**. |
| **Admin / Delivery** | Tap **Staff sign in** at the bottom of the student app (opens `/?staff`). The old `/A1121`, `/1121`, `/delivery1` pages are gone. Sign in with **username + password**. The account's role decides what opens: `admin` → admin console, `delivery` → delivery console (limited to the account's delivery scope). |
| **Android** | One APK (the same student app). Android phones browsing the site see a **Download APK** button once the APK is hosted. |

## 1. Supabase (same database as before)

1. Run the new migration `supabase/migrations/20261203120000_student_profile_onboarding.sql`
   (SQL editor → paste → Run). It adds `save_student_profile`, which stores the student's one-time details.
   *If you skip it the app still works — details are kept on the phone and saved with the first order — but run it for the best result.*
2. Authentication → Providers → **Anonymous sign-ins: ON** (students get a silent session; no email/password).
3. Staff accounts are normal Supabase email/password users whose `profiles.role` is `admin` or `delivery`.
   The **username is the part before `@`** — `admin@yomato.in` → username `admin`, `delivery1@yomato.in` → `delivery1`.
   Another domain? Set `VITE_STAFF_EMAIL_DOMAIN`. Typing a full e-mail in the username box also works.

## 2. Deploy on Vercel

1. Import this repo (or upload the project). Framework preset: **Vite**. Build command `npm run build`, output `dist`.
2. Environment variables (Settings → Environment Variables):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_STAFF_EMAIL_DOMAIN` (optional, default `yomato.in`)
3. Deploy. Student site = `https://your-domain/`, staff = `https://your-domain/?staff`.

Want staff on a different domain? Create a second Vercel project from the same repo with the same variables and share only its `/?staff` address — it is the same build.

## 3. The Android APK

The Android SDK is not available everywhere, so the repo builds the APK for you on GitHub:

1. GitHub repo → **Settings → Secrets and variables → Actions** → add secrets `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (same values as Vercel).
2. **Actions → "Build Android APK" → Run workflow** (leave "Commit the APK" ticked). After ~5 minutes the APK is
   attached to the run **and** committed to `public/downloads/yomato.apk`.
3. Vercel redeploys automatically; from then on Android users on Chrome see **Download APK** on the welcome screen and at the top of the menu.
   (Until the APK is hosted the button shows a friendly "being prepared" message instead of a broken download.)

**Updates install over the old app:** every build is signed with the same permanent key (`android/yomato-release.jks`), so a new APK installs on top of the previous one. (Builds made before this change used throwaway keys: uninstall those once, then install the new APK.) Because this repo is public, you can later switch to a private key stored in GitHub secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`); the workflow uses them automatically. Switching keys means one more uninstall.

Local build (needs Android Studio / SDK 34+ and JDK 21): `npm run apk` → `android/app/build/outputs/apk/debug/`.

The app handles the Android back button (closes a sheet → returns to the first tab → exits), sets a matching status-bar colour, and the splash/background match the cream theme.

## 4. Local development

```bash
npm install
npm run dev            # without Supabase variables it runs a local demo (add ?demo)
```
Demo staff logins exist only on the local dev server (see src/staff.js).

## Notes
- Students are identified by an anonymous session per device; reinstalling or clearing app data means entering the room once more (old orders stay in the database).
- Order flow, OTP delivery, game discount, section/shift settings and earnings are unchanged.

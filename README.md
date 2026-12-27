# AiVance

AiVance is a cross-platform career platform for the web and Android. It helps you find jobs, manage your application pipeline, build and optimize resumes, write cover letters, prepare for interviews, and track follow-ups across all professions.

Version 2.0.0. Data stays on the device and can sync to a Supabase account when you sign in.

## Summary

- **Jobs** — search and browse roles from live job feeds, view job details, and capture applications from shared text or a browser extension.
- **Pipeline** — track applications by stage (Discovery, Applied, Screening, Interview, Offer), with follow-up reminders when a role has no reply after a configurable window.
- **Resume** — import PDF or DOCX resumes, edit them, and score them for ATS keyword match. Managed AI tailoring is free for 3 applications per month.
- **Cover letters** — generate cover letters from your active resume and a target job.
- **Interview coach** — role-specific questions, a STAR story bank, and an answer bank per target job.
- **Profile** — store skills, links, and contact details used across the app.
- **Assistant** — in-app career assistant that runs on local data.
- **Sync** — optional Supabase cloud sync with guest-to-account merge.
- **Notifications** — web notifications while the app is open; Android local notifications for follow-ups.

## Editions

- `foss` flavor: F-Droid clean, no Google services, unlimited local tracking.
- `pro` flavor: includes optional Google OAuth and upgrade flow.

## Tech stack

- React 19, TypeScript, Vite
- React Router
- Capacitor 7 (Android)
- IndexedDB (idb) for local state
- Supabase (auth, Postgres, edge functions) for optional cloud sync
- pdfjs-dist and mammoth (resume import)
- Vitest + Testing Library

## Getting started (development)

Requirements:
- Node.js 18 or newer
- npm

```bash
npm install
cp .env.example .env
npm run dev
```

The dev server runs at `http://127.0.0.1:5173`.

## Environment

Optional (for cloud sync and managed AI). See `.env.example`.

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_MANAGED_AI_URL`

The app runs fully offline without these.

## Scripts

- `npm run dev` — start dev server
- `npm run typecheck` — TypeScript check
- `npm test` — run Vitest
- `npm run build` — web build (pro)
- `npm run build:foss` — web build (foss)
- `npm run build:pro` — web build (pro)
- `npm run extension:zip` — package browser extension
- `npm run android:sync:foss` / `android:sync:pro` — sync Capacitor
- `npm run android:apk` — build Android debug APK

## Android build

Requirements:
- Node.js 18 or newer
- JDK 21
- Android SDK

```bash
npm run android:sync:foss
cd android && ./gradlew assembleFossDebug
```

APK output: `android/app/build/outputs/apk/foss/debug/app-foss-debug.apk`.

## Supabase

Apply `supabase/migrations/` and deploy `supabase/functions/` for cloud sync and managed AI quota.

## License

See repository license.
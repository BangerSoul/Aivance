# AiVance

AiVance is a local-first career app for the web and Android. It helps you find jobs, manage your application pipeline, build and optimize resumes, write cover letters, prepare for interviews, and track follow-ups. All data stays on the device.

## Summary

- **Jobs** — search and browse roles, view job details, and capture applications from shared text or a browser extension.
- **Pipeline** — track applications by stage (Discovery, Applied, Screening, Interview, Offer, Rejected), with follow-up reminders when a role has no reply after a configurable window.
- **Resume** — import PDF or DOCX resumes, edit them, and score them for ATS keyword match.
- **Cover letters** — generate cover letters from your active resume and a target job.
- **Interview coach** — role-specific questions, a STAR story bank, and an answer bank per target job.
- **Profile** — store skills, links, and contact details used across the app.
- **Assistant** — in-app career assistant that runs on local data.
- **Notifications** — web notifications while the app is open; Android local notifications for follow-ups.

## Features

- Local-first and offline-capable: no account or server required.
- Real application capture from shared text and a browser extension deep link.
- Resume import (PDF/DOCX) with structured parsing and profile hints.
- ATS optimizer with missing-keyword detection and summary optimization.
- Role-specific interview questions generated from the target job description.
- Follow-up reminders with snooze and "mark replied" actions.
- Android and web notification support.
- Dark theme UI with a bottom navigation bar.

## Screenshots

### Web app

| Home | Jobs |
|---|---|
| ![Web home](docs/screenshots/web-home.png) | ![Web jobs](docs/screenshots/web-jobs.png) |

| Pipeline | Resume |
|---|---|
| ![Web pipeline](docs/screenshots/web-pipeline.png) | ![Web resume](docs/screenshots/web-resume.png) |

| Interview coach |
|---|
| ![Web interview](docs/screenshots/web-interview.png) |

### Android app

| Home | Jobs |
|---|---|
| ![Android home](docs/screenshots/android-home.png) | ![Android jobs](docs/screenshots/android-jobs.png) |

| Resume | Assistant |
|---|---|
| ![Android resume](docs/screenshots/android-resume.png) | ![Android assistant](docs/screenshots/android-assistant.png) |

## Tech stack

- React 19, TypeScript, Vite
- React Router
- Capacitor 7 (Android)
- pdfjs-dist (PDF import)

## Getting started (development)

Requirements:
- Node.js 18 or newer
- npm

```bash
npm install
npm run dev
```

The dev server runs at `http://127.0.0.1:5173`.

## Build (web)

```bash
npm run build
```

Output goes to `dist/`.

## Android build

Requirements:
- Node.js 18 or newer
- Java Development Kit (JDK) 17
- Android SDK (platform tools, build tools, and an Android platform)
- Gradle (bundled via the wrapper)

```bash
npm run android:apk
```

This builds the web app, syncs Capacitor, and assembles a debug APK at `android/app/build/outputs/apk/debug/app-debug.apk`.

## Deployment

### Web deployment

1. Run `npm run build`.
2. Upload the contents of `dist/` to any static host (GitHub Pages, Netlify, Vercel, Cloudflare Pages, or an S3 bucket).
3. Ensure the host serves `index.html` for client-side routes (SPA fallback) if needed.

### Android deployment

1. Run `npm run android:apk` for a debug build, or open `android/` in Android Studio to build a release AAB/APK.
2. Sign the release build with your keystore.
3. Upload the AAB to Google Play Console (or distribute the APK directly).

### Environment

No environment variables are required. The app runs fully offline.
```

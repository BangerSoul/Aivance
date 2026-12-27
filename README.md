<div align="center">

# AiVance

**A calm, cross-platform career companion for Web & Android — built for students and professionals in every field.**

Discover roles, capture applications from your phone in seconds, tailor resumes without jargon, practice interviews, and stay on top of follow-ups — offline-first with optional cloud sync.

[![Version](https://img.shields.io/badge/version-2.0.0-60dfac?style=flat-square)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-Apache--2.0-0e4b4c?style=flat-square)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Web%20%7C%20Android%20%7C%20Extension-8b8cf8?style=flat-square)](#editions)
[![Tests](https://img.shields.io/badge/tests-Vitest-cbefe7?style=flat-square)](#testing)

[Features](#features) · [Screenshots](#screenshots) · [Architecture](#architecture) · [Editions](#editions) · [Quick Start](#quick-start) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

</div>

---

## Why AiVance?

Job tracking and resume tools are often cluttered, desktop-only, tech-biased, or locked behind expensive weekly subscriptions. AiVance keeps everything simple and universal:

- **Every career field:** Presets, roadmaps, and interview prompts for **Business, Healthcare, Marketing, Finance, Design, Software & Engineering, Education, and Retail & Hospitality**.
- **Phone-to-laptop flow:** Share any job link from Android (`ACTION_SEND`) or save from the browser extension into an editable quick-save sheet.
- **Zero setup wall:** Start immediately in Guest Mode backed by IndexedDB. Sign in with Google or a passwordless email magic link only if you want cross-device Supabase sync.
- **Offline-first & privacy-respecting:** Resume PDF/DOCX parsing, keyword matching, cover letter templates, and STAR practice work on-device even without a backend.

---

## Features

| Module | What it does |
|---|---|
| **Today's Focus (Home)** | Daily summary of due follow-ups, pending applications, top role matches, and real activity stats. |
| **Universal Job Discovery** | Aggregates live roles from **Greenhouse, Lever, SmartRecruiters, Jobicy (10 categories), Remotive, and Arbeitnow** with canonical URL deduplication and freshness labels. |
| **Saved Search Alerts** | Save custom filters for in-app, Android local, and optional backend Web Push alerts. |
| **Applications Pipeline** | 5-stage board (`Discovery`, `Applied`, `Screening`, `Interview`, `Offer`) with conversion funnel, snoozeable follow-up reminders, and "Mark replied". |
| **Resume & ATS Optimizer** | On-device PDF (`pdfjs-dist`) and DOCX XML import, structured editor, version deck, side-by-side version comparison with ATS score delta, keyword gap checks, 1-click tailored resumes, and Android-safe inline PDF/print preview. |
| **Cover Letters** | Drafts in Executive, Technical, or Warm tones using your profile and resume highlights, with print-to-PDF export. |
| **Interview Coach** | Field-adaptive Core, Behavioral (STAR), and Case questions with voice recording/transcription, scoring, STAR story bank, and answer bank. |
| **Career Assistant** | Context-aware assistant wired to your active resume, jobs, pipeline, and overdue follow-ups. |
| **Share Target & Extension** | Native Android share sheet (`text/plain`) and Chrome/Chromium Manifest V3 popup extractor with JSON-LD `JobPosting` support. |

---

## Screenshots

### Web App

| Today's Focus | Job Discovery |
| :---: | :---: |
| ![Web Home](docs/screenshots/web-home.png) | ![Web Jobs](docs/screenshots/web-jobs.png) |

| Applications Pipeline | Resume & ATS Optimizer |
| :---: | :---: |
| ![Web Pipeline](docs/screenshots/web-pipeline.png) | ![Web Resume](docs/screenshots/web-resume.png) |

| Interview Coach |
| :---: |
| ![Web Interview Coach](docs/screenshots/web-interview.png) |

### Android App

| Home | Jobs | Resume | Assistant |
| :---: | :---: | :---: | :---: |
| ![Android Home](docs/screenshots/android-home.png) | ![Android Jobs](docs/screenshots/android-jobs.png) | ![Android Resume](docs/screenshots/android-resume.png) | ![Android Assistant](docs/screenshots/android-assistant.png) |

---

## Architecture

```mermaid
flowchart LR
  subgraph Client["React 19 + Vite + Capacitor 7"]
    UI["Lazy-loaded Pages & Share Sheet"]
    Store["StoreProvider"]
    IDB["IndexedDB (aivance_db v2)\napp_meta • sync_queue • jobs_cache"]
    Sync["Sync Engine\n(snake_case mapper & LWW)"]
  end

  subgraph Cloud["Optional Supabase Backend"]
    Auth["Auth (Google PKCE / Email OTP)"]
    DB["Postgres + RLS\nprofiles • applications • resumes\ncover_letters • saved_searches • entitlements"]
    Fn["Edge Functions\nai-proxy • job-import • check-saved-searches\nrazorpay-checkout • razorpay-webhook • play-verify"]
    Releases["Public Storage: releases\nTable: app_releases"]
  end

  Feeds["Greenhouse • Lever • SmartRecruiters\nJobicy • Remotive • Arbeitnow"]

  UI --> Store
  Store --> IDB
  Store --> Sync
  Sync <--> DB
  Store --> Auth
  UI --> Fn
  Feeds --> Client
```

---

## Editions

| Feature | `pro` (`com.aivance.careeros`) | `play` (`com.aivance.careeros`) | `foss` (`com.aivance.careeros.foss`) |
|---|---|---|---|
| Distribution | Web PWA + direct APK (Supabase `app_releases` updater) | Google Play Store (`AAB`) | F-Droid clean / self-hosted APK |
| Side-by-side install with `foss` | Yes | Yes | Yes |
| Local-first tracking, resumes, coaching | Unlimited | Unlimited | Unlimited |
| Managed Cloud AI proxy | Free: 3 tailored apps/mo · Pro: Unlimited | Free: 3 tailored apps/mo · Pro: Unlimited | Hidden (unmetered local / BYOK) |
| Billing | Razorpay (`₹249/mo` or `₹1,999/yr`) | Google Play Billing (`$6.99/mo` or `$59.99/yr`) | None |
| Custom AI keys (Groq / OpenAI / Gemini / Ollama) | Collapsed under Advanced | Collapsed under Advanced | Available under Advanced |
| Self-hosted Supabase URL override | Build-time env | Build-time env | Runtime override in Settings |
| Google Play Services / Billing SDK | None | `billing:7.1.1` only (`play` flavor) | None (F-Droid clean) |

---

## Quick Start

**Requirements:** Node.js 20+, npm (JDK 21 + Android SDK for Android builds, `zip` for extension packaging).

```bash
npm install
cp .env.example .env
npm run dev
```

Open `http://127.0.0.1:5173`. Leave `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` empty to run completely offline in Guest Mode.

### Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Vite dev server |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm test` | Run Vitest unit tests |
| `npm run build` / `build:pro` | Build web app (`pro` edition) |
| `npm run build:foss` | Build web app (`foss` edition) |
| `npm run build:play` | Build web app (`play` edition) |
| `npm run extension:zip` | Package Manifest V3 extension to `dist-extension/` |
| `npm run android:apk:foss` | Build `foss` debug APK |
| `npm run android:apk:pro` | Build `pro` debug APK |
| `npm run android:apk:play` | Build `play` debug APK |
| `npm run android:release:foss` | Build `foss` release APK (signed if keystore env vars set) |
| `npm run android:release:pro` | Build `pro` release APK (signed if keystore env vars set) |
| `npm run android:aab:play` | Build `play` release AAB for Google Play |

### Supabase Setup (Optional)

1. Apply migrations in `supabase/migrations/`:
   - `20261227000000_init_aivance_v2.sql`
   - `20261227010000_push.sql`
   - `20261227020000_v2_sync_billing_releases.sql`
   - `20261227030000_grants_and_advisor_fixes.sql`
2. Deploy Edge Functions in `supabase/functions/`:
   - `ai-proxy` (set `GROQ_API_KEY`, `OPENAI_API_KEY`, or `GEMINI_API_KEY`)
   - `job-import` (SSRF-hardened JSON-LD/OpenGraph extractor)
   - `check-saved-searches` (set `PUSH_CRON_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`)
   - `razorpay-checkout` & `razorpay-webhook` (set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RAZORPAY_PLAN_MONTHLY_ID`, `RAZORPAY_PLAN_ANNUAL_ID`)
   - `play-verify` (set `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`, `GOOGLE_PLAY_PACKAGE_NAME`)
3. Fill in `.env` from `.env.example`.

---

## Android Build

```bash
# FOSS debug APK -> android/app/build/outputs/apk/foss/debug/app-foss-debug.apk
npm run android:apk:foss

# Pro debug APK  -> android/app/build/outputs/apk/pro/debug/app-pro-debug.apk
npm run android:apk:pro

# Play debug APK -> android/app/build/outputs/apk/play/debug/app-play-debug.apk
npm run android:apk:play
```

For signed release builds, export `AIVANCE_KEYSTORE_PATH`, `AIVANCE_KEYSTORE_PASSWORD`, `AIVANCE_KEY_ALIAS`, and `AIVANCE_KEY_PASSWORD` before running `android:release:foss`, `android:release:pro`, or `android:aab:play`.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, React Router 7
- **Mobile:** Capacitor 7 (`@capacitor/app`, `@capacitor/browser`, `@capacitor/local-notifications`)
- **Storage & Cloud:** Native IndexedDB wrapper (`aivance_db` v2), Supabase (`@supabase/supabase-js`, Postgres + RLS + Edge Functions)
- **Parsing:** Lazy-loaded `pdfjs-dist` and built-in DOCX XML/ZIP parser
- **Testing & CI:** Vitest, Testing Library, `fake-indexeddb`, GitHub Actions

---

## Testing

```bash
npm run typecheck && npm test
```

Tests live in `src/__tests__/` and cover universal career fields, URL normalization & deduplication, outreach placeholder rendering, non-tech cover letter/interview generation, free-tier quota gating, IndexedDB `sync_queue` operations, resume diffing & ATS delta, updater semver/TTL caching, billing edition gating, and modal/layout accessibility.

---

## Documentation & Policies

- [Contributing Guide](CONTRIBUTING.md)
- [Code of Conduct](CODE_OF_CONDUCT.md)
- [Security Policy](SECURITY.md)
- [Changelog](CHANGELOG.md)
- [Bug Report Template](.github/ISSUE_TEMPLATE/bug_report.yml) · [Feature Request Template](.github/ISSUE_TEMPLATE/feature_request.yml) · [PR Template](.github/PULL_REQUEST_TEMPLATE.md)

## License

Licensed under the [Apache License, Version 2.0](LICENSE). Copyright © 2026 Azmathulla Shaik.

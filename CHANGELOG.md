# Changelog

All notable changes to AiVance are documented in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [2.1.0] - 2026-12-27

### Added
- **Live Supabase Backend & Billing Schema:** Added `20261227020000_v2_sync_billing_releases.sql` and `20261227030000_grants_and_advisor_fixes.sql` (`billing_events`, `app_releases`, public `releases` Storage bucket, tightened `consume_ai_quota` and `handle_new_user` grants/search paths).
- **Razorpay & Isolated Google Play Billing:** Added `razorpay-checkout`, `razorpay-webhook`, and `play-verify` Edge Functions, `PRO_PLANS` (`₹249/mo` or `₹1,999/yr` IN via Razorpay; `$6.99/mo` or `$59.99/yr` global via Google Play), and a flavor-isolated `play` Android build (`com.android.billingclient:billing:7.1.1`) keeping `foss` and `pro` completely billing-free.
- **In-App APK Updater & Private-Repo Release CI:** Added `app_releases` update checker with 24h TTL and SHA-256 display, plus draft GitHub Releases and optional Supabase Storage publishing in `.github/workflows/ci-release.yml`.
- **Managed AI Quota Pill:** Added a compact tappable quota pill (`3/3 AI`, `0/3 AI`, `Pro`) across mobile/desktop topbar, Jobs, Job Detail, and Resume (`pro` and `play` editions only).
- **Polish & Accessibility:** Added Resume Version Compare view with ATS score delta, System/Light/Dark theme toggle with zero-flash init and WCAG AA contrast tokens, skip-to-content link, `:focus-visible` outlines, Modal focus trap/restore, `aria-live` toast, and Android-safe inline PDF/print preview overlay.

## [2.0.0] - 2026-12-27

### Added
- **Universal Career Platform:** 8 global career fields (Business, Healthcare, Marketing, Finance, Design, Tech, Education, Retail & Hospitality) with role presets, roadmaps, and field-adaptive interview prompts.
- **IndexedDB + Optional Supabase Sync:** Local-first `aivance_db` (v2) with `sync_queue`, non-destructive migration from `aivance.state.v1`, Google OAuth (PKCE) & Email Magic Link / OTP sign-in, and RLS-backed Postgres schema (`profiles`, `applications`, `resumes`, `cover_letters`, `saved_searches`, `push_subscriptions`, `entitlements`, `ai_usage`).
- **Managed AI Proxy & Entitlements:** `ai-proxy` Edge Function supporting Groq, OpenAI, and Gemini with fair per-application free quota (`3 tailored applications/month`, unlimited on Pro).
- **Multi-Industry Job Discovery & Capture:** Jobicy (10 categories), Remotive, Arbeitnow, Greenhouse (`?content=true`), Lever, and SmartRecruiters feeds with canonical URL deduplication, plus an editable Android Share Sheet / browser extension quick-save sheet.
- **Saved Search Alerts & Web Push:** Client and backend saved-search matching via `check-saved-searches` Edge Function and GitHub Actions schedule.
- **Android `foss` & `pro` Flavors:** Side-by-side safe `com.aivance.careeros` (`pro`) and `com.aivance.careeros.foss` (`foss`, F-Droid clean, zero GMS), `POST_NOTIFICATIONS` + reminder notification channel, release signing config, and hardened cleartext transport rules.
- **Testing & CI:** Vitest + Testing Library unit suite and GitHub Actions workflows for typecheck, tests, web builds, extension packaging, Android debug builds, and scheduled push alerts.

### Fixed & Hardened
- Enforced server-only `consume_ai_quota(p_user_id, ...)` RPC and removed client-side URL-based Pro plan escalation.
- Fixed IndexedDB `sync_queue` key path mismatch and camelCase-to-snake_case Supabase row mapping.
- Hardened `job-import` against SSRF (blocked private/loopback/link-local hosts and redirects, capped body size) and added JSON-LD/OpenGraph extraction.
- Scoped `saved_searches` primary key to `(user_id, id)` and made `check-saved-searches` fail closed without `PUSH_CRON_SECRET` and VAPID keys.
- Removed duplicate modal mounts, fake inbox-scan stubs, leftover Android-only defaults, and broken `{{portfolio}}` outreach placeholder.

### Changed
- Relicensed repository to Apache-2.0.
- Lazy-loaded page routes and moved custom AI provider keys behind a collapsed Advanced section.

## [1.4.2] - 2026-12-27

### Added
- Initial Web PWA + Capacitor 7 Android companion with offline-first localStorage state, PDF/DOCX resume import, ATS keyword matching, cover letter drafting, STAR interview coach, follow-up reminders, browser extension, and Android `ACTION_SEND` share target.

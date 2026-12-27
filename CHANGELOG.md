# Changelog

All notable changes to AiVance are documented in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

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

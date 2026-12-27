# Contributing to AiVance

Thank you for your interest in contributing to AiVance! Please review our [Code of Conduct](CODE_OF_CONDUCT.md) before participating.

## Development Setup

Requirements:
- Node.js 20+ and npm
- JDK 17 + Android SDK (only for Android builds)
- `zip` CLI (for packaging the browser extension)

```bash
npm install
cp .env.example .env
npm run dev
```

Leave `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` blank to run fully offline in Guest Mode.

## Verification Checklist

Run these before opening a pull request:

```bash
npm run typecheck
npm test
npm run build:foss
npm run build:pro
npm run extension:zip
```

## Guidelines

- **Keep it universal:** AiVance serves students and professionals across all fields (Business, Healthcare, Marketing, Finance, Design, Tech, Education, Retail & Hospitality). Avoid tech-only assumptions in prompts, defaults, or copy.
- **Keep `foss` clean:** Do not add proprietary Google Play Services, closed-source billing SDKs, or trackers to the `foss` flavor (`com.aivance.careeros.foss`).
- **Keep state updates pure:** Never trigger side effects or `enqueueMutation()` inside React `setState` updaters.
- **Never trust client billing state:** Subscription entitlements must always come from server-verified records (`entitlements` table in Supabase).
- **Add tests:** Include Vitest unit tests for non-trivial changes in `src/__tests__/`.

## Branch & Commit Style

- Branch off `master` using descriptive names (`feat/...`, `fix/...`, `chore/...`, `docs/...`).
- Use [Conventional Commits](https://www.conventionalcommits.org/) (`feat(resume): ...`, `fix(sync): ...`).
- Keep pull requests focused and include a brief summary of what was verified.

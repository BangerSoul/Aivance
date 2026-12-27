# Security Policy

## Supported Versions

| Version | Supported |
|---|---|
| `2.0.x` | Yes |
| `< 2.0.0` | No |

## Reporting a Vulnerability

Please **do not** report security vulnerabilities through public GitHub issues.

Report vulnerabilities privately via:
- GitHub Private Vulnerability Reporting (Security tab → **Report a vulnerability**), or
- Email: `iamshaikhazmathulla@outlook.com`

Include reproduction steps, affected files or endpoints, and potential impact. You can expect an acknowledgement within 72 hours and a status update once the issue is reproduced and triaged.

## Security Architecture

- **Row-Level Security (RLS):** All Supabase tables enforce `auth.uid() = user_id` policies. `entitlements` and `ai_usage` are read-only for users and updated server-side via `service_role`.
- **Quota Enforcement:** `consume_ai_quota(p_user_id, p_application_key, p_action)` is revoked from `public`, `anon`, and `authenticated` and executed exclusively by the `ai-proxy` Edge Function after JWT verification. Client URL parameters never grant Pro entitlements.
- **SSRF & Payload Guards:** `job-import` restricts URLs to `https://`, rejects loopback/private/link-local hosts, disables redirects, and caps response reads to 512 KB.
- **Cron Endpoint Protection:** `check-saved-searches` fails closed if `PUSH_CRON_SECRET` or VAPID keys are unset and requires matching `x-cron-secret`.
- **Android Transport Security:** Release builds set `android:usesCleartextTraffic="false"`. Cleartext traffic is enabled only in `src/debug/AndroidManifest.xml` for local development.
- **Local-First & Optional BYOK:** Data lives in device-local IndexedDB until a user opts in to cloud sync. Optional custom AI provider keys stay on-device and are sent directly from the client only when the user enables a custom provider.

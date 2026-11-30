# Google Play Data Safety Declaration — Aivance

Answers for the Play Console Data safety form, taken from the code in this
repository rather than from marketing copy. Console submission still has to be
done by the account owner; this file is the source of truth for what to type.

Verified against: `app/src/main/AndroidManifest.xml`, `app/src/main/res/xml/backup_rules.xml`,
`app/src/main/res/xml/data_extraction_rules.xml`, `core/database` (Room v29),
`core/util/BackupSecurity.kt`, `core/common/.../security/CertificatePins.kt`,
`python3 security_scan.py` (see §6).

---

## 1. Data collection and security

| Play question | Answer | Why |
| :--- | :--- | :--- |
| Does your app collect or share any of the required user data types? | **Yes** | Profile, resumes, cover letters, applications, recruiter contacts, interview answers. |
| Is all user data collected by your app encrypted in transit? | **Yes** | Every endpoint is HTTPS; release builds refuse cleartext except loopback (`network_security_config.xml`), and provider hosts are certificate-pinned. |
| Do you provide a way for users to request that their data be deleted? | **Yes** | Privacy Center → "Delete all data" clears the Room database, every preference and every stored secret (no account exists, so there is no server-side copy to delete). |
| Do you have a privacy policy? | **Yes** | Required URL in the listing; must match §2–§4 below. |
| Is your app designed for children? | **No** | Target audience is 18+. |
| Do you use data for advertising or profiling? | **No** | No ad SDK, no analytics SDK, no data broker. |

## 2. Data types

### Personal info
- **Name, email, phone** — collected (entered by the user); stored on-device in the encrypted Room database. Not shared, except when the user sends a resume to an AI provider they configured.
- **Address / location** — not collected. Job searches take a city typed by hand; the app requests no location permission.
- **Race, religion, health, sexual orientation, political views** — not collected.

### Documents and career data
- **Resumes, cover letters, job applications, interview answers, recruiter contacts** — collected; stored on-device; sent only to a provider the user configured (see §3) or to a job board when the user asks to apply.

### Audio
- **Voice input** — the microphone is used only while the user holds the mic control (assistant voice input, interview practice). The app hands audio to the device's speech service and stores only the resulting text; it never uploads audio itself. Disclose "Audio → Voice or sound recordings" only if the privacy policy says the device's speech service may process audio in the cloud, which is true on many devices.

### App activity and diagnostics
- **In-app actions (analytics, crash reports)** — recorded locally in Room and in app logs for the user's own analytics screen. No third-party crash or analytics SDK is bundled; crash reports respect the in-app consent flag (on by default, switchable in Privacy).

### Financial info, contacts, SMS, calendar, files
- **Not collected.** No payment SDK; recruiter emails/phones are read from public job postings, never from the device's contact list.

## 3. Third parties that receive data

| Recipient | What is sent | When |
| :--- | :--- | :--- |
| User-configured AI provider (Groq, Google Gemini, Anthropic Claude, OpenAI, a local Ollama, or on-device Gemma) | Prompt text: resume/profile content, job description, interview answer | Only when the user runs a generate/tailor/score action |
| Job sources (Adzuna, Indeed, LinkedIn, RemoteOK, Remotive, Apify actors) | Search keywords, location text typed by the user | Only while searching or scraping |
| Hunter.io enrichment | Company domain | Only when the user runs enrichment |
| The user's own sync endpoint (optional) | The AES-GCM encrypted backup envelope | Only when the user presses "Sync now" |

No data is sold, and nothing leaves the device without a user action.

## 4. Security practices

- **Encryption at rest**: Room data encrypted through Tink AEAD with Android Keystore keys (`core/database/security/EncryptionService.kt`, fail-closed — no plaintext fallback).
- **Encryption in transit**: TLS everywhere; certificate pins in `CertificatePins.kt`; release cleartext restricted to loopback for the local Ollama path.
- **Backups**: `android:allowBackup="true"` with `backup_rules.xml` and `data_extraction_rules.xml` that exclude the database and the Keystore/Tink preference files — Android cloud backup never carries career data or keys.
- **Exported backups**: AES-GCM with a device-bound Keystore secret, or a user passphrase for cross-device restore (`BackupSecurity.kt`, `BackupExporter.kt`).
- **Cloud sync**: opt-in; the same encrypted envelope is PUT to an endpoint the user supplies; the token is stored in encrypted preferences; `https` is enforced (`CloudSyncPolicy.kt`).

## 5. Data deletion

"Delete all data" in Privacy Center now performs a real wipe — `DataWipeRepositoryImpl.wipeAll()` clears every Room table, every DataStore preference and every encrypted secret (`core/data/.../DataWipeRepositoryImpl.kt`). Because no Aivance server holds a copy, deletion is complete when the local wipe returns. A backup the user exported or synced elsewhere is outside the app's control and is deleted by the user from their own storage.

## 6. Release gates before submitting the form

1. `./gradlew :app:assembleRelease :app:lintRelease` — signed bundle builds, lint has no errors.
2. `python3 security_scan.py` — run it from a network that can reach every pinned host. On a restricted network the live-pin checks report `[FAIL] ... 0/N` for hosts whose chains could not be fetched; that is missing evidence, not a pin mismatch (see `PLAN.md`).
3. Confirm §2–§4 still match the code after any dependency bump — permissions and recipients are the parts reviewers audit.

## 7. Staged rollout

Ship the first production build to a staged rollout, not 100%:

| Stage | Audience | Hold before widening | Gate to widen |
| :--- | :--- | :--- | :--- |
| Internal testing | Team + devices the app is developed on | 3 days | Crash-free sessions ≥ 99.5%, no `FATAL EXCEPTION` in Play vitals |
| Closed testing | 20–50 external testers | 1 week | Every pillar exercised end to end: resume build, cover letter, search, apply, track, recruiter outreach, interview practice, backup + restore, cloud sync |
| Production 10% | 10% of production users | 3 days | ANR < 0.5%, crash rate not above the closed-test baseline |
| Production 50% | 50% | 3 days | Same gates, plus no spike in 1-star reviews or "data missing" reports |
| Production 100% | All users | — | — |

Halt and roll back (Play "halt rollout") if any gate is missed. Keep the previous version's mapping file until 100% is reached, so a rollback needs no re-review.

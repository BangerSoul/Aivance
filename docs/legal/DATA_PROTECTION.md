# Data protection

AiVance stores career data — résumés, applications, interview answers and the
recruiter contacts the user chooses to keep. This document states who is
responsible for that data and what the app does with it.

## Roles

For data the user enters or the app stores on the device, **the user is the
controller and AiVance is a processor acting solely on their device**. The app
has no account system and no server of its own: everything is stored in the
app's Room database and DataStore on the phone, encrypted secrets included.

If the user configures a cloud backup endpoint (Privacy Center → Cloud backup),
the bytes are sent to **the storage provider the user chose**, under that
provider's terms. AiVance never receives a copy.

For telemetry that leaves the device (crash reports, when the user opts in),
the project owner is the controller for that diagnostics stream only.

## What is stored, where, and for how long

| Data | Where | Retention |
|---|---|---|
| Profile, résumé text, generated documents | Room (device) | until the user deletes it |
| Applications and status history | Room (device) | until the user deletes it |
| Recruiter contacts and outreach history | Room (device) | until the user deletes it |
| Interview answers and scores | Room (device) | until the user deletes it |
| API keys (Gemini and other providers) | `SecretsManager` (encrypted) | until the user deletes it |
| Cloud-backup endpoint and token | DataStore + `SecretsManager` | until the user deletes it |
| Crash reports | Crashlytics, if consent is on | 90 days |

## User rights and the in-app path

Privacy Center (`feature/profile`, `PrivacyViewModel`) implements them:

* **Access / portability** — "Export my data" writes the AES-GCM backup
  envelope the user can keep.
* **Erasure** — "Delete all data" wipes the Room tables, the DataStore
  preferences and the encrypted secrets. The wipe is a real deletion, not a
  flag (`DataWipeRepositoryImpl`).
* **Withdrawing telemetry consent** — the crash-reporting switch stops uploads
  at the next launch.
* **Rectification** — every stored field is editable in the app.

## Legal basis and reach

* Device-local processing needs no transfer basis; it is the user's own
  device.
* Cloud backup is the user's instruction to their own storage provider.
* Diagnostics are **consent-based** and off by default.

The app is offered to users in the EEA and India, so GDPR (and the UK GDPR) and
India's DPDP Act 2023 apply to the diagnostics stream and to the Play listing's
data-safety disclosures. The Play data-safety form and the stores' answers are
taken from `DATA_SAFETY_DECLARATION.md`.

## Recruiter and third-party personal data

Scraped or imported contact data is personal data about a third party. The app
may not store it without a lawful basis; the rules are in
`docs/legal/SCRAPING_POLICY.md`, and the code enforces provenance
(`ContactProvenance`) so bulk-scraped contacts are refused rather than stored.

## Breach handling

Because no user content reaches our servers, the realistic incident is a leak
through a compromised build or a misconfigured backup endpoint chosen by a
user. If either is suspected: revoke the release, publish an advisory in
`SECURITY.md`'s channel, and tell affected users to rotate their API keys and
cloud-backup token from the Privacy Center.

## Review

This document changes when the app starts collecting anything new. The
`license-compliance` CI job checks that the repository still contains it, and
`GATES.md` G29 pins the in-app deletion path.

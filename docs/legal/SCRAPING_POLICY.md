# Job and contact sourcing policy

Every job listing and every recruiter contact in AiVance comes from an API or a
page the user asked the app to fetch. This policy says which sources are
acceptable and how the code enforces it.

## Job listings

| Source | Access | Status |
|---|---|---|
| Arbeitnow, Remotive, Jobicy, RemoteOK, USAJobs | public API / feed | allowed |
| Adzuna, Jooble, JSearch, Findwork, The Muse | documented API with a key | allowed |
| Greenhouse, Lever, Ashby, Workable, SmartRecruiters | company-hosted public board | allowed |
| LinkedIn, Indeed, Naukri, Glassdoor | no public API; scraping violates their terms | **not allowed** |

A provider whose terms forbid automated access must stay off. The provider
registry records `complianceStatus`; providers marked `BLOCKED` are never
queried and their errors never mask a working fallback.

## Recruiter and HR contacts

A recruiter's work e-mail or phone number is personal data about a third party.
It may be stored only with a lawful basis:

| `ContactProvenance` | Meaning | Allowed |
|---|---|---|
| `USER_ENTERED` | the user typed it | yes |
| `PUBLIC_COMPANY_PAGE` | published by the company for applications | yes |
| `RECRUITER_OPT_IN` | the recruiter shared it for contact | yes |
| `IMPORTED_FILE` | the user imported their own contact list | yes |
| `BULK_SCRAPED` | harvested from a directory or a social network at scale | **no — refused** |

`ContactPolicy` rejects `BULK_SCRAPED` before it reaches the database, so the
refusal is a code path with a test, not a promise in a document.

## What the app never does

* Sign in to a third-party site with the user's credentials to read data.
* Bypass a CAPTCHA, a paywall or an access control.
* Send a bulk message. Outreach messages are one at a time, opened in the
  user's own mail client or messaging app, and recorded only after the user
  confirms they sent them.

## When a source's terms change

Remove the provider from the registry, add the reason to its entry, and note it
in the release notes. A provider is never kept "just in case".

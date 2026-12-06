<!-- SPDX-FileCopyrightText: 2026 AiVance contributors -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

## What this changes

<!-- One or two sentences. Link the issue it closes, if any. -->

## Which pillar it touches

<!-- Resume building / cover letter / job discovery / apply + tracking /
     HR outreach / interview prep / privacy / release -->

## How it was checked

<!--
Paste the command and its real result, not "tests pass":

  ./gradlew :feature:<module>:testDebugUnitTest → BUILD SUCCESSFUL, 42 tests, 0 failures

If a check could not run, say so here and in the description.
-->

- [ ] Unit tests for the changed behaviour
- [ ] `:app:assembleRelease` and `:app:lintRelease` still pass
- [ ] `reuse lint` is green and new files carry SPDX headers
- [ ] `./gradlew generateLicenseReport` is green and `THIRD_PARTY_NOTICES.md`
      is committed with this change
- [ ] Screenshots attached for any UI change, at phone width

## Legal and privacy

- [ ] I have read `CONTRIBUTING.md` and my commits are signed off (`git commit -s`)
- [ ] No new dependency with a copyleft or unknown license
- [ ] No real résumé, recruiter contact or user transcript in tests or fixtures
- [ ] No secret, API key or keystore in the diff

## Rollback

<!-- How to undo this if it breaks in the field: revert this commit, guard it
     behind a flag, or which migration reverses it. -->

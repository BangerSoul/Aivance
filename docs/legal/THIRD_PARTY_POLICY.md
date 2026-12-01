# Third-party policy

## Rule

Every third-party byte that ships in an AiVance build must have an identifiable
license that is compatible with Apache-2.0, and it must be listed in the
generated `THIRD_PARTY_NOTICES.md`. Nothing is added to the app "temporarily";
if the license cannot be established, the dependency does not merge.

## Allowed

* **Apache-2.0**, **MIT**, **BSD-2-Clause**, **BSD-3-Clause**, **ISC**,
  **CC0-1.0**, **Unlicense**, **SIL OFL 1.1** (fonts only).
* **EPL-2.0** and **MPL-2.0** only as a separate, unmodified library that is
  linked but not modified, with the license text shipped and the source of the
  library available upstream. Never copy MPL/EPL code into our own sources.

## Blocked

* **GPL-2.0/3.0**, **AGPL-3.0**, **LGPL** (any version), **SSPL** — the build
  fails on them via `./gradlew generateLicenseReport`, and CI fails again on
  `git diff --exit-code THIRD_PARTY_NOTICES.md` when the committed inventory is
  stale.
* Anything with **no license declaration** (`UNKNOWN`): the same task fails.
* Code copied from a source with no license (blog snippets, Stack Overflow
  beyond CC BY-SA-compatible use, unlicensed GitHub repositories).

## Proprietary SDKs in the graph

Google Firebase, Google Play services, Google ML Kit and MediaPipe LLM
Inference are proprietary and are consumed under Google's terms, not an open
source license. They are allowed because they are used as-is through their
official SDKs and are not redistributed as source; the NOTICE names them
explicitly, and the generated inventory records their licence as declared in
their POM.

## Exceptions

An exception needs an entry here with the artifact, the reason, the reviewer
and the date, plus a matching allow-list entry in `build.gradle.kts`. There are
none today.

## Adding a dependency: the checklist

1. Confirm the license from the POM, not from the README badge.
2. Add the version to `gradle/libs.versions.toml`, never a raw coordinate.
3. Run `./gradlew generateLicenseReport` and commit the regenerated
   `THIRD_PARTY_NOTICES.md` in the same commit.
4. Run `reuse lint` — the new files carry SPDX headers if they are vendored.
5. If the artifact ships native code or fonts, add it to the NOTICE by hand.

## Vendored trees

* `uesf/` — MIT, Copyright the UESF contributors, kept verbatim with its own
  `uesf/LICENSE`. It is not modified in place; changes go through upstream.
* `LICENSES/` — verbatim license texts (Apache-2.0, MIT, OFL-1.1).
* Bulk-imported prompt or skill collections are **not** vendored into this
  repository: their upstream licenses could not be established, so the
  `skills-pack/` tree was removed from the public tree on 2026-12-01 (see
  `docs/legal/RELICENSING.md`). If such a pack is ever reintroduced, each file
  needs an SPDX header naming a compatible license or the pack stays out.

## Release gate

`docs/legal/RELEASE_LEGAL_CHECKLIST.md` is the pre-release list; the CI job
"6. License & Provenance" is a required check on every pull request.

# Relicensing record: proprietary → Apache-2.0

**Date of cutover:** 2026-12-01
**Scope:** the whole repository at the `LICENSE` change commit and every
commit after it.
**New license:** Apache License, Version 2.0 (`LICENSE`, canonical text).
**Prior license:** "AiVance – Proprietary License. Copyright (c) 2026 AiVance.
All rights reserved." with no-redistribution and no-reverse-engineering terms.

## Why

The project is distributed through the Google Play Store and depends on a wide
open-source stack. Apache-2.0 keeps the store distribution lawful, gives users
and contributors the patent grant and the freedom to fork, and keeps the
project compatible with the Apache-2.0 libraries it already uses (AndroidX,
Kotlin, Ktor, Room, Hilt, Compose). It also makes the trademark clause
explicit, so the name and logo stay protected even though the code is open.

MIT was the alternative. Apache-2.0 was chosen for the explicit patent grant
and the trademark section, which matter for a branded product with a Play
Store presence.

## Who could relicense

Every line of Aivance-authored source in this repository was committed by the
project owner (29 human commits) or by automation acting for the owner. No
third party holds copyright in the Aivance-authored code, so the owner can
grant the new license unilaterally. Third-party code is *not* relicensed — see
`THIRD_PARTY_NOTICES.md` and `docs/legal/THIRD_PARTY_POLICY.md`.

## What the cutover does and does not do

* **Does:** from the cutover commit onward, the repository is offered under
  Apache-2.0. New clones get `LICENSE` (Apache-2.0), `NOTICE`, and the
  attribution inventory.
* **Does not:** retroactively relicense older commits, tags, or copies that
  were distributed under the proprietary terms before the cutover date. Those
  copies remain governed by the terms they were received under. Anyone may,
  however, take the code as of the cutover commit and later under Apache-2.0.
* **Does not:** relicense the vendored `uesf/` tree (MIT, its own copyright
  holder), the bundled fonts (SIL OFL 1.1), the Maven and Google SDK
  dependencies, or any `skills-pack/` material with third-party provenance.

## Compatibility check performed

* The dependency graph (`gradle/libs.versions.toml` plus the resolved runtime
  classpath) contains no GPL, AGPL or SSPL component. The only non-permissive
  entries are Google's proprietary Firebase, Play services, ML Kit and
  MediaPipe LLM Inference SDKs, which are consumed under Google's own terms and
  do not constrain the license of Aivance's own code.
* The vendored `uesf/` tree is MIT, which is compatible with an Apache-2.0
  combined work as long as its notice is preserved (`uesf/LICENSE` is kept and
  the NOTICE names it).
* The bundled fonts are SIL OFL 1.1, which permits bundling and redistribution
  provided the license text ships with them (`licenses/OFL-*.txt`).

## How to verify the state

```bash
# canonical text, byte for byte
diff <(curl -s https://www.apache.org/licenses/LICENSE-2.0.txt) LICENSE
# no proprietary wording left in the advertised terms
! grep -rniE "proprietary|all rights reserved" README.md LICENSE NOTICE
# inventory regenerates and passes the copyleft gate
./gradlew generateLicenseReport
```

## Rollback

The change is a single commit that touches `LICENSE`, `NOTICE`, `README.md`,
`docs/legal/` and `.github/`. Reverting that commit restores the proprietary
terms for the repository head; it cannot recall copies already distributed
under Apache-2.0, which is why the cutover is recorded here with a date.

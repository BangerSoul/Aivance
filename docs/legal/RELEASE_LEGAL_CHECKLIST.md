# Release legal checklist

Run through this before every Play Store release. It is the legal half of
`docs/RELEASE_CHECKLIST.md`; both must be complete before a track is promoted.

## Before the build

- [ ] `LICENSE`, `NOTICE`, `TRADEMARK.md` are unchanged since the last release,
      or the change is recorded in `docs/legal/RELICENSING.md`.
- [ ] Every new dependency was added to `gradle/libs.versions.toml` only, and
      its license is on the allow-list in `docs/legal/THIRD_PARTY_POLICY.md`.
- [ ] `./gradlew generateLicenseReport` passes and
      `THIRD_PARTY_NOTICES.md` is committed in the same pull request.
- [ ] `reuse lint` reports `1204 / 1204` files with license information (the
      count grows; what matters is the "Congratulations" line).
- [ ] The CI job "6. License & Provenance" is green on the release commit.

## Data and privacy

- [ ] `DATA_SAFETY_DECLARATION.md` still matches what the app collects. If a
      new field is stored or a new SDK is added, update §1–§5 first.
- [ ] The Play Console data-safety form was re-submitted if anything changed;
      the store does not accept a code change alone.
- [ ] Privacy Center still deletes everything (`GATES.md` G29) and the export
      produces a restorable envelope.
- [ ] Crash reporting is still consent-gated and off by default.

## Third-party content in the build

- [ ] Bundled fonts are unmodified and `LICENSES/OFL-1.1.txt` ships.
- [ ] No image, icon or dataset was added without a license entry.
- [ ] `uesf/` is unmodified or the modification is documented.
- [ ] No `skills-pack/`-style unlicensed bulk import was re-added.

## Store listing

- [ ] The description does not claim a certification (GDPR, SOC 2, "official
      partner") the project does not hold.
- [ ] Screenshots show data the project owns: invented résumés only, no real
      recruiter names, no real e-mail addresses.
- [ ] The privacy-policy URL matches `DATA_SAFETY_DECLARATION.md` and is live.

## Release artefacts

- [ ] A CycloneDX SBOM (`app/build/reports/sbom.json`) is attached to the
      GitHub release.
- [ ] `THIRD_PARTY_NOTICES.md` and `LICENSES/` are included in the release
      source archive (they are, because they are in the repository).

## Who signs off

The maintainer (see `GOVERNANCE.md`) ticks this list in the release pull
request. A release without it is not promoted to production.

# Aivance — Roadmap to the full product loop

Goal: find job → tailor documents → apply → track → reach HR → prep, as one
closed loop with trustworthy data at every step.

Status legend: [x] shipped and tested, [ ] not started.

## Phase 0 — Close the loop seams (done)

- [x] `PrepareApplicationDocumentsUseCase`: resolve/tailor resume version, cover
      letter and ATS report for one job.
- [x] Apply and submit store the document ids on the `Application` row instead
      of nulls (`ApplyBrowserViewModel`, `JobDetailsViewModel`).
- [x] Job details "Tailor documents for this job" action saves the packet.
- [x] Tracker shows the real ATS score and the documents actually sent;
      hardcoded 85% / "High" removed.
- [x] Paged job search: `page` forwarded to providers, load-more appends with
      URL de-duplication and stops when a page adds nothing.

## Phase 1 — Apply/track loop defects (done)

- [x] Saving a job no longer sets `dateApplied`; only a detected submission does.
- [x] Follow-up worker no longer requires device idle + charging.
- [x] `nextFollowUpDate` survives entity↔domain mapping in both directions.
- [x] Batched job lookup and one company row per name per search.
- [x] `CareerStateEngineGraphPersistenceTest` waits for the asynchronous writer
      hand-off instead of asserting it on the emission path.

## Phase 2 — Release hardening (done; owner steps remain in the Console)

Security slice (done):

- [x] `SafeUrlPolicy` (core/common/validation): allow-list for apply links —
      public http(s) only; script/data/file/content/intent schemes, embedded
      userinfo, private/loopback/link-local/metadata and malformed numeric hosts
      are refused; sub-frame navigations never reach the OS.
- [x] `JobDetailsViewModel`: `resolveApplyUrl` returns null unless the policy
      allows the URL; `resolveExternalUrl` keeps mailto:/tel: for the external
      "open" path.
- [x] `ApplyBrowserScreen`: second gate before `WebView.loadUrl`, `isForMainFrame`
      check in the navigation callback, allow-listed `ACTION_VIEW`.
- [x] Regression tests: policy cases, resolver cases, sub-frame Intent case.

Release build (done):

- [x] `./gradlew :app:assembleRelease` (G22) builds minified, resource-shrunk
      release APKs and `mapping.txt` on the current tree; the packaged manifest
      is not debuggable and cleartext HTTP stays disabled.
- [x] Signing is credential-driven; `-Paivance.requireSigning=true` fails at
      configuration with a clear message when no keystore is present, so CI
      cannot ship an unsigned artifact by accident.
- [x] Cleartext in release is limited to device loopback
      (`localhost`/`127.0.0.1`, needed by the shipped local-Ollama path); the
      emulator host `10.0.2.2` moved to `app/src/debug/res/xml/`, pinned by
      `ExampleUnitTest`.
- [x] Production network config allows cleartext only for device loopback and
      the debug overlay restores `10.0.2.2`; both verified in
      `app/build/intermediates/packaged_res/` (release: 2 domains, debug: 3).
- [x] `:app:lintRelease` (G23): 0 errors, 31 warnings — dependency-update
      suggestions, 3 unused resources, and `TrustAllX509TrustManager` hits inside
      pdfbox-android's BouncyCastle 1.72 jars (the mapping shows those classes are
      kept, but no app code path instantiates them).
- [x] Delete `app/src/main/res/raw/keep_rules.xml` — unreferenced leftover whose
      placeholder pins were replaced with an empty, exception-free stub; the file
      is deleted and `:app:processDebugResources` still passes.
- [x] Play data-safety answers and staged rollout plan, written from the code
      (`DATA_SAFETY_DECLARATION.md` §2–§4, §7): data types, third-party
      recipients, the real wipe path and the 10% → 50% → 100% rollout gates.
      Submitting the form and starting the rollout stay with the Console owner.
- [x] Delete-all-data is a real wipe now: `DataWipeRepository` +
      `DataWipeRepositoryImpl` clear every Room table, every DataStore
      preference and every encrypted secret, replacing the old
      "All personal data wipe initiated." message that deleted nothing.
- [x] Certificate pins re-checked here with `security_scan.py`:
      openrouter.ai matched the live chain (2/3 pins), while api.groq.com,
      api.openai.com, api.anthropic.com, generativelanguage.googleapis.com,
      remoteok.com and the remaining hosts returned no chain at all — filtered
      egress, i.e. missing evidence rather than a pin mismatch. A re-run from a
      trusted network is still listed under owner steps.
- [x] HR/POC outreach automation (contact discovery → approved send → reply
      tracking).
      - [x] Contact discovery and AI drafts (`FindRecruitersUseCase`,
            `GenerateOutreachDraftUseCase`).
      - [x] Approved send: `RecordOutreachSentUseCase` refuses unapproved,
            invalid or empty messages, caps outreach at 10 messages per 24 h,
            stores the message as SENT and schedules a 1–30 day follow-up;
            recruiter screen asks for confirmation and shows the follow-up date.
      - [x] Reply tracking: `RecordOutreachReplyUseCase` stores the inbound
            reply (blank allowed, 10k char cap) and closes every pending
            follow-up for that recruiter by flipping SENT → RESPONDED with no
            next date; refused when nothing is pending. The recruiter screen
            offers "Log a reply" once a message is sent and swaps to
            "Reply logged — follow-ups closed".
      - [x] Reply tracking survives a restart: selecting a recruiter reloads
            the pending send and any logged reply from the store
            (`OutreachRepository.getPendingOutreach` / `getHistoryForRecruiter`),
            so a reply that lands the next day can still be logged and the card
            shows the closed state instead of asking to send again.
- [x] Voice interview practice and scoring.
      - [x] `SpokenAnswerAnalyzer` (core/domain): deterministic per-answer score
            — STAR coverage via `STARAnswerScorer`, fluency = 100 − 8 per filler
            (capped at 48) − 20 if under 40 words − 10 if over 400, practice
            score = 60% STAR + 40% fluency. Problems are `PracticeTip` codes so
            the UI localises them.
      - [x] `InterviewViewModel`: each submitted answer is scored and counted,
            shown immediately in `Active.answerScore`/`answeredCount`; blank
            submits are refused before the write; `NextQuestion` clears the card
            so a score never looks like it belongs to the next question.
      - [x] Completing a session puts a `PracticeReport` (averages + repeat
            gaps over more than half the answers) in `Review`; a session with no
            answers carries `null`, so the review shows no invented numbers.
      - [x] `PrepStudioScreen`: mic button (RecognizerIntent + RECORD_AUDIO via
            Accompanist) appends the transcript to the answer box, ASR-missing
            devices get a message instead of a crash, and the review's hardcoded
            85%/70% cards now show the measured fluency/STAR values.
- [x] Cloud sync of career data over the existing AES-GCM export format.
      - [x] `CloudSyncPolicy` (core/util/sync): endpoint must be `https` with no
            userinfo/query/fragment; `http` only for loopback, so a sync target
            is never a cleartext or credential-leaking URL.
      - [x] `HttpSyncTransport`: PUT/GET of the opaque envelope with an optional
            bearer token, 15 s connect / 30 s read timeouts, 404 and 204 treated
            as "server empty", other non-2xx surfaced as `SyncException`.
      - [x] `CloudSyncEngine`: uploads when the remote copy is absent or not
            newer than this device's last upload; hands back the remote envelope
            when another device wrote after us, so the newer copy wins.
      - [x] `CloudSyncRepositoryImpl` (core/data): stores the endpoint in
            DataStore and the token in encrypted preferences, exports the local
            envelope in memory (`BackupExporter.exportBackupBytes`), restores the
            remote one through `BackupImporter.importBackupBytes`, and keeps the
            last-upload stamp for the conflict rule.
      - [x] Privacy Center: endpoint + token fields, "Save" and "Sync now", with
            English and Hindi strings; saving an invalid endpoint reports the
            reason instead of storing it.
      - [x] Tests: policy cases, engine cases over a fake transport, transport
            round-trip/auth/500 against a local HTTP server, wipe repository
            cases.

## Phase 3 — Open-source licence and hardening (L0–L3, H1–H6)

Licensing (L0–L3, done):

- [x] L0: `LICENSE` is the canonical Apache-2.0 text; `NOTICE`,
      `docs/legal/RELICENSING.md`, rewritten `README.md`; no proprietary wording
      left in the repo.
- [x] L1: unlicensed `skills-pack/` removed; bundled fonts licensed
      (`LICENSES/OFL-1.1.txt`, `docs/legal/FONTS.md`); dataset provenance
      recorded; `google-services.json` replaced by a gitignored placeholder and
      the Firebase plugin applied only when a real config exists.
- [x] L2: `REUSE.toml` with SPDX headers on every file; `generateLicenseReport`
      writes `THIRD_PARTY_NOTICES.md`, fails on copyleft/unknown, and feeds the
      About screen through `LicenseInventory`; CI job “License & Provenance”.
- [x] L3: `GOVERNANCE.md`, `CODE_OF_CONDUCT.md`, `TRADEMARK.md`,
      `docs/legal/{THIRD_PARTY_POLICY,DATA_PROTECTION,SCRAPING_POLICY,RELEASE_LEGAL_CHECKLIST}.md`,
      PR template, DCO section in `CONTRIBUTING.md`.

Hardening (H1–H6):

- [x] H1: `CrashReporter` gates on consent, scrubs through `PiiScrubber`, and
      fans out to `CrashSink`s; `FirebaseCrashSink` uploads a rebuilt throwable so
      raw messages never leave the device.
- [x] H2: `ProviderHealthRegistry` circuit-breaker wired into `searchJobs`; a
      dead board is skipped for the cooldown instead of retried every search.
- [x] H3: `RecruiterContactPolicy` refuses bulk-scraped contacts.
- [x] H4: `evaluation/harness/eval_runner.py --baseline` compares the
      deterministic corpus against `evaluation/benchmarks/quality_baseline.json`
      (7 thresholds × 5 providers) and exits 1 on any breach; CI job
      “AI Quality Baseline”; evidence in `docs/evidence/ai-quality-baseline.md`;
      `verify.sh` runs it as the `ai-quality` step.
- [x] H5: release path verified to produce `app/build/outputs/bundle/release/app-release.aab`
      with `-Paivance.disableAbiSplits=true` (per-ABI APK splits stay the default
      for sideload); pillar screens are exercised by the gallery smoke
      (`:app:testDebugUnitTest --tests '*ScreenGalleryTest*'`).
- [x] H6: `./verify.sh` is the single entry point; it writes
      `verification/latest.json` for the ledger.

Known gap for H5: the workspace has no `/dev/kvm`, so the instrumented smoke
suite (`android-emulator.yml`) runs only on CI runners, not here.

## Owner steps (not code, cannot be done from this workspace)

- Play Console: paste the answers from `DATA_SAFETY_DECLARATION.md` §1–§5 into
  the Data safety form, then start the staged rollout from §7 (internal →
  closed → 10% → 50% → 100%) and hold each stage until its gates are met.
- Certificate-pin verification: run `security_scan.py` from a trusted network.
  Here only openrouter.ai completes TLS (2/3 pins matched); the other eight
  pinned hosts returned no chain, so those results are missing evidence, not
  mismatches.
- Cloud sync: choose the endpoint the app will be pointed at (a WebDAV folder,
  an object-store PUT URL or a small self-hosted endpoint) and give it to the
  first user; the app itself needs no further code.

## Known limits

- No emulator in the workspace: UI changes are compiled and unit-tested, never
  visually verified.
- BouncyCastle 1.72 arrives transitively from `com.tom-roush:pdfbox-android`;
  its trust-all helpers are kept by R8. No app code path instantiates them, and
  upgrading means waiting for the PDF library to move.

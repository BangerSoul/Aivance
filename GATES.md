# GATES.md — Aurora Design System (Kit B + N1 + F1 + I3)

Acceptance ledger for the AI-native rework. Every gate is a runnable command;
a gate passes only when its command exits 0 with the expected tokens.

## G1 — Design tokens compile and compose per kit
```bash
./gradlew :core:designsystem:compileDebugKotlin :core:designsystem:testDebugUnitTest --console=plain
```
EXPECT: `BUILD SUCCESSFUL`; DesignTokensTest green (three kits expose distinct
radii; Aurora gradient is teal→indigo; forKit round-trips).

## G2 — Design-kit preference persists and falls back safely
```bash
./gradlew :core:datastore:compileDebugKotlin --console=plain
```
EXPECT: `BUILD SUCCESSFUL`. `UserPreferences.designKit` defaults to
`AURORA_GLASS`; unknown serialized names fall back to Aurora in
AppThemeViewModel (runCatching guard).

## G3 — F1 type system (Space Grotesk + Inter) is bundled offline
```bash
ls core/designsystem/src/main/res/font/spacegrotesk_variable.ttf \
   core/designsystem/src/main/res/font/inter_variable.ttf
./gradlew :core:designsystem:compileDebugKotlin --console=plain
```
EXPECT: both TTFs exist with OFL license files; BUILD SUCCESSFUL (AuroraTypefaces
maps weights onto the variable axis; app renders identically with no network).

## G4 — I3 duotone icon intents: every destination resolves in both variants
```bash
./gradlew :navigation:compileDebugKotlin :navigation:testDebugUnitTest --console=plain
```
EXPECT: BUILD SUCCESSFUL; DestinationTest proves every authenticated destination
has a non-null outlined AND filled resolution, gate destinations an empty intent.

## G5 — N1 navigation: four workspaces + AI orb, back-integrity intact
```bash
./gradlew :navigation:testDebugUnitTest --console=plain
```
EXPECT: BUILD SUCCESSFUL; DestinationTest asserts rootDestinations is exactly
[Dashboard, Discovery(), Pipeline(), Studio()], the orb is not a root, every root
is authenticated, and no auth/authenticated overlap.

## G5b — Subtraction-first nav prune (AUDIT §3.2)
```bash
grep -rn --include=*.kt --exclude-dir=build -E "Destination\.(Assistant|Intelligence|PrepStudio|LearnSkill|DiscoverBySkill|TrackApplication)\b" app feature core navigation
grep -rn --include=*.xml --exclude-dir=build -E 'name="dest_(prep_studio|providers)"' navigation
./gradlew :navigation:testDebugUnitTest :navigation:compileDebugAndroidTestKotlin --console=plain
```
EXPECT: both greps print **no matches** (the six legacy destinations are gone, and the
label resources orphaned by the prune — `dest_prep_studio`, `dest_providers` — are deleted);
BUILD SUCCESSFUL; seeded variants (`Studio(PRACTICE)`, `Discovery(query)`,
`Pipeline(jobId)`) still resolve as authenticated, `Resources` is in
`authenticatedDestinations`, and DeepLinkHandler maps chat → AssistantOrb,
interview → Studio ▸ Practice, resume → Studio ▸ Resumes.

## G7 — Blocker remediation (B1–B5)
```bash
./gradlew :feature:resume:testDebugUnitTest :feature:jobs:testDebugUnitTest --console=plain
```
EXPECT: BUILD SUCCESSFUL; ResumeEngineViewModelTest asserts an imported JSON/OCR
resume is persisted as a draft (preview carries the stored resume + version ids,
so ATS and Save have FK parents), and JobsViewModelTest asserts Discovery opens
on the cached corpus when no search has run.

## G8 — Whole-suite release gate
```bash
./gradlew testDebugUnitTest --console=plain
```
EXPECT: `BUILD SUCCESSFUL` across every module — zero test breakages.

## G9 — Discovery is selection-first, not filter-first (AUDIT 46/48/49)
```bash
./gradlew :feature:jobs:testDebugUnitTest :app:compileDebugKotlin --console=plain
```
EXPECT: BUILD SUCCESSFUL; JobsViewModelTest asserts a pending search reports
`isSearching` with nothing on screen (so the skeleton — never "No matches
found" — covers the wait) and that a settled empty search clears it. The screen
keeps four controls (keywords, location, experience, remote-only) and pushes
type / workplace / remote policy / tech stack / must-include / exclude behind
one Filters sheet; the Discovery hero card is gone; Quick Match is guarded and
offers "Set target role" when the profile has none.

## G10 — One assistant surface, and a badge that tells the truth (AUDIT 15/32/41)
```bash
grep -rn --include=*.kt --exclude-dir=build "showAssistantAction = true" feature core navigation
./gradlew :feature:assistant:testDebugUnitTest :app:compileDebugKotlin --console=plain
```
EXPECT: the grep matches **only JobDetailsScreen** — the one job-context entry;
every other top-bar assistant action is gone (the orb owns the plain
assistant). BUILD SUCCESSFUL; AssistantViewModelTest asserts a provider that is
`Ready` but has no persisted configuration does not light the badge, and a
configured + ready provider does.

## G11 — Studio ▸ Practice is two tabs, not five (AUDIT 10–14)
```bash
grep -c "stringResource(R.string.practice)\|stringResource(R.string.question_bank)" \
  feature/interview/src/main/java/com/bangersoul/aivance/feature/interview/ui/PrepStudioScreen.kt
grep -rn --include=*.kt --exclude-dir=build -E "ResearchTab|HistoryTab" feature navigation app core
./gradlew :feature:interview:testDebugUnitTest :app:compileDebugKotlin --console=plain
```
EXPECT: the first grep prints **2** (the tab row is Practice + Question Bank
only); the second grep prints **no matches** (the Research and History tab
composables are gone). BUILD SUCCESSFUL. Research is folded into Practice as the
`RoleIntelligenceCard` (rendered only when `targetRole` + `skills` are non-blank),
History is folded in as `HistorySection`, and `LearnTab` is reachable only when a
skill seed arrives from the dashboard skill-gap chip — the tab-jump
`LaunchedEffect` that used to switch tabs on seed is removed. Practice keeps one
`verticalScroll` surface (no nested same-direction scroll).

## G12 — Analytics is one surface, showing only measured numbers (AUDIT 19)
```bash
! grep -q "TabRow" feature/analytics/src/main/java/com/bangersoul/aivance/feature/analytics/AnalyticsScreen.kt && echo "no tab row: ok"
! grep -rq --include=*.kt --exclude-dir=build -E "CareerTrendsTab|CareerSimulatorTab|buildHeatMapData|RecommendationCard" feature/analytics && echo "legacy sections gone: ok"
./gradlew :feature:analytics:testDebugUnitTest :app:compileDebugKotlin --console=plain
```
EXPECT: both guards print `ok` — the 3-tab row is gone, and the
Trends/Simulator tab composables plus the two dead helpers
(`buildHeatMapData`, `RecommendationCard`) are deleted — and BUILD SUCCESSFUL.
The single surface folds the Trends **Score Progression** chart in as a section
rendered only when two or more snapshots exist (one point is the empty 160 dp
canvas the audit flagged, `AnalyticsCharts.LineChart` bails on empty values); the
"Dimension Trends" bar chart is dropped because it duplicates Health Dimensions
from the same source. The Outcome Simulator renders only when `careerScore !=
null` — the model's own "nothing has been measured" signal (R3-1) — and its
projected score falls back to the current score instead of `—`. When nothing is
measured the surface shows one honest empty state pointing at scoring, rather
than the `—` / `0%` placeholders across three tabs.

## G13 — Identity Hub is one profile editor, not two (AUDIT 20)
```bash
! grep -q "fun PreferencesTab\|Save Preferences" feature/profile/src/main/java/com/bangersoul/aivance/feature/profile/IdentityHubScreen.kt && echo "one editor: ok"
grep -q 'listOf(stringResource(R.string.profile_tab_identity), stringResource(R.string.providers_title), stringResource(R.string.profile_tab_system))' feature/profile/src/main/java/com/bangersoul/aivance/feature/profile/IdentityHubScreen.kt && echo "three tabs: ok"
./gradlew :feature:profile:testDebugUnitTest :app:compileDebugKotlin --console=plain
```
EXPECT: both guards print `ok` — the `PreferencesTab` composable and its second
`Save Preferences` button are gone, and the hub is one editor (three tabs, since
G16 later folded Vault into Studio ▸ Resumes) — and BUILD
SUCCESSFUL. Identity and Preferences were the same `UserProfile`: both wrote
`draftProfile` through `UpdateDraftProfile` and both committed the whole record
through `SaveDraftProfile`, so the career preferences (remote/visa, target role,
skills, salary, industries, with their Add dialogs) are now a section of the
Identity tab under the same single Edit → Save flow. Read mode renders them
through the existing `IdentityField` (blank values still read "Not provided"
rather than a fake `—`), which also stops a preference edit from being stranded
when the user leaves without pressing the second Save. Tab indices shift
(Providers 2→1, System 3→2; Vault left the hub in G16), and the `when` falls back to Identity so
a `selectedTab` saved before the merge cannot land on a blank screen.

## G14 — One pre-auth entry: Welcome is gone, Auth carries the brand (AUDIT 6)
```bash
! grep -rq --include=*.kt --exclude-dir=build "WelcomeScreen\|Destination\.Welcome" feature core app navigation && echo "welcome gone: ok"
./gradlew :navigation:testDebugUnitTest :feature:profile:testDebugUnitTest :app:compileDebugKotlin --console=plain
```
EXPECT: the guard prints `ok` — `WelcomeScreen`, its `Destination.Welcome`
label arm and its membership of `authDestinations` are all deleted — and BUILD
SUCCESSFUL. `Splash`'s unauthenticated arm now resolves to `Destination.Auth`
directly, and Auth absorbs the brand wordmark + tagline that Welcome carried,
single-sourcing the pre-auth surface. Welcome's two affordances went to the same
place ("Skip for now" and "Get Started" were both `Destination.Auth`), and its
six marketing bullets and shimmer CTA are deleted with the screen.

**Back-integrity:** because Splash was the screen *below* Welcome, Auth's
`onBackToWelcome` return path is gone; `onNavigate` now replaces Splash when it
hands off to the first pre-auth destination. The auth stack root becomes the
destination itself (single entry), so `BackHandler(enabled = size > 1)` leaves
system back alone and it exits the app, instead of popping to Splash and
re-running the splash forever.

## G15 — One Providers surface, two groups, no duplicate route (AUDIT 22)
```bash
! grep -rqE --include=*.kt --exclude-dir=build "ProviderManagementScreen|Destination\.ProviderManagement" feature navigation && echo "single provider surface: ok"
./gradlew :navigation:testDebugUnitTest :feature:profile:testDebugUnitTest :app:compileDebugKotlin --console=plain
```
EXPECT: the guard prints `ok` — `ProvidersTab`/`ProviderManagementScreen` and the
`Destination.ProviderManagement` arm are all gone, and every provider list in the
hub ships the same metadata-driven list (AI providers, then Job providers) from a
single `ProviderInfo` source. The second surface — the Identity Hub ▸ Providers
tab with its own badges plus the separate Provider Management screen — collapsed
into one "Providers" surface: AI first, then Job boards (the enrichment group
stays out of the default list, since enrichment is a step in the onboarding
gate, not a user-facing surface). The hub now owns provider management end to
end: card, enable/disable switch, health chip, model picker, credentials card,
download/delete for on-device models, Test connection, and Save. The config is
still the single source of truth (`ProviderRepository.getProviderConfigs()`),
so no provider list can drift from what is persisted.

## G16 — Vault folds into Studio ▸ Resumes; the hub is three tabs (AUDIT 23)
```bash
! grep -rqE --include=*.kt --exclude-dir=build "DocumentVaultTab|Document Vault" feature/profile && echo "vault tab gone: ok"
grep -q 'listOf(stringResource(R.string.profile_tab_identity), stringResource(R.string.providers_title), stringResource(R.string.profile_tab_system))' feature/profile/src/main/java/com/bangersoul/aivance/feature/profile/IdentityHubScreen.kt && echo "three tabs: ok"
./gradlew :feature:profile:testDebugUnitTest :app:compileDebugKotlin --console=plain
```
EXPECT: both guards print `ok` — the `DocumentVaultTab` composable and the
"Vault" tab are deleted, and the Identity Hub is three tabs
(Identity, Providers, System) — and BUILD SUCCESSFUL. The vault was a second
document surface over the same `ResumeRepository.getResumes()` that Studio ▸
Resumes already owns, but with dead Upload / More-options stubs the resume flow
never used. Studio ▸ Resumes stays the single documents surface (import via its
FAB, real ATS history), so the hub drops the tab and its `documents` state
rather than duplicating the list. Tab indices shift again (Providers stays 1,
System 3→2), and the `when` still falls back to Identity so a `selectedTab`
saved before the merge cannot land on a blank screen.

## G17 — One backup surface: Privacy Center owns export/restore (AUDIT 24)
```bash
! grep -rqE --include=*.kt --exclude-dir=build "Export Career Data|CloudDownload" feature/profile && echo "duplicate export gone: ok"
grep -q "backupExporter.exportBackup" feature/profile/src/main/java/com/bangersoul/aivance/feature/profile/PrivacyViewModel.kt && echo "privacy owns backup: ok"
./gradlew :feature:profile:testDebugUnitTest :app:compileDebugKotlin --console=plain
```
EXPECT: both guards print `ok` — the Identity Hub ▸ System "Export Career
Data" row and its `CloudDownload` icon are deleted — and BUILD SUCCESSFUL. The
row shared a plaintext profile dump through an ACTION_SEND chooser, a second
backup affordance that duplicated Privacy Center's Export/Restore. Privacy
Center stays the single backup surface: it exports the whole account as an
encrypted, passphrase-protected backup through `BackupExporter.exportBackup()`
and restores it through `BackupImporter.importBackup()`, so there is one
authoritative, secure path for the user's data instead of two with different
formats and security properties. The System tab keepsReset All Settings and Sign Out under Data Management.

## G18 — About drops the duplicate Resources card, keeps the link (AUDIT 25)
```bash
! grep -rqE --include=*.kt --exclude-dir=build "about_resources_title|onNavigateToResources" feature/profile/src/main/java/com/bangersoul/aivance/feature/profile/AboutScreen.kt && echo "about card gone: ok"
grep -q "Destination.Resources -> RemoteResourcesScreen" navigation/src/main/java/com/bangersoul/aivance/navigation/AivanceNavGraph.kt && echo "resources screen intact: ok"
./gradlew :feature:profile:testDebugUnitTest :navigation:compileDebugKotlin :app:compileDebugKotlin --console=plain
```
EXPECT: both guards print `ok` — the About screen's "Remote Work Resources"
section header + `DashboardCard` and its `onNavigateToResources` parameter are
deleted — and BUILD SUCCESSFUL. The card opened the very same
`RemoteResourcesScreen` (`Destination.Resources`) that the Identity Hub ▸
System tab already links to, so About carried a second entry into a screen it
does not own. About keeps its brand header, contact rows, "How AiVance is
made", and licenses; the single Resources entry stays the System-tab link, and
the `Destination.Resources` route is untouched.

## G19 — No orphaned string resources anywhere in the project (AUDIT §3.2 follow-up)
```bash
grep -q "modulesWithStringResources" navigation/src/test/java/com/bangersoul/aivance/navigation/StringResourceReferenceTest.kt && echo "guard is repo-wide: ok"
./gradlew :navigation:testDebugUnitTest --console=plain
```
EXPECT: the guard prints `ok` and BUILD SUCCESSFUL, with
`StringResourceReferenceTest` green. The test discovers every module that ships
string resources, and every locale overlay, from the file tree — there is no
hand-maintained module list to fall out of date — and fails when either
invariant breaks: a string declared by some default locale has no
`R.string.<name>` / `@string/<name>` reference anywhere in the repository, or a
locale overlay translates a name no default locale declares. A global canary
fails if fewer than half the declared names resolve, so a scan that cannot see
references reports itself instead of masquerading as a clean project.
An unreferenced `<string>` is invisible to both the compiler and the runtime, so
orphans accumulate silently. The subtractions caused most of the rot — the
workspace prune (§3.2), the providers merge (row 22), the Export row (row 24) and
the About Resources card (row 25) each deleted UI without deleting the strings
that labelled it — and whole screen vocabularies (Prep Studio, the Analytics
Insights entry, the dashboard's Quick Actions) stayed behind when their screens
were rewritten.
The gate is a floor: delete a dead resource, never add it to an allowlist.

## G20 — No hardcoded user-visible literals in any composable (i18n guard)

```bash
./gradlew :navigation:testDebugUnitTest --console=plain
```

EXPECT: `BUILD SUCCESSFUL` with `HardcodedUiLiteralTest` green. The test scans
every `src/main` Kotlin file that declares a `@Composable`, tokenizes it
(comments and string contents blanked, `${}` templates tracked), and fails when
a string literal sits directly inside a render site — `Text(...)`,
`Toast.makeText(...)`, or a `text`/`title`/`label`/`placeholder`/`description`/
`contentDescription` argument — unless that literal lives inside a
`stringResource(...)`/`pluralStringResource(...)` call, inside a `@Preview`
span, is interpolation-only (`"$score%"`), or labels an animation
(`AnimatedContent`, `animate*AsState`, ...): tooling identifiers, never
rendered. Canaries fail the scan itself if fewer than 40 composable sources are
found or fewer than 250 render sites fire, so a broken walk cannot masquerade as
a clean project.
`Text("Save")` compiles, runs, and looks finished - it just never speaks Hindi.
Unlike a missing resource, nothing downstream catches it: the string never
enters the resource tables that G19 guards. The remedy is to extract the copy
into the module's `values/strings.xml` and `values-hi/strings.xml` and render it
with `stringResource`; the failure list prints `file:line:literal` to make each
fix mechanical.
The gate is a floor: extract the literal, never allowlist it.

## G6 — Whole-graph verification (all touched modules)
```bash
./gradlew :core:designsystem:testDebugUnitTest :navigation:testDebugUnitTest \
  :app:compileDebugKotlin --console=plain
```
EXPECT: `BUILD SUCCESSFUL` — the release gate for the full combo.

## G21 — HR outreach is recorded only after approval, within the daily cap
```bash
./gradlew :core:domain:testDebugUnitTest :feature:recruiter:testDebugUnitTest --console=plain
```
EXPECT: `BUILD SUCCESSFUL`; `RecordOutreachSentUseCaseTest` proves an unapproved
request writes nothing, an approved one stores status SENT with a follow-up date
clamped to 1–30 days, an invalid address or empty message is refused, and the
11th message in 24 h fails with `RateLimitError`; `RecruiterViewModelTest` proves
the screen event records the real contact address and surfaces a refusal instead
of showing a sent message.

## G22 — Release variant survives R8, resource shrinking and manifest merge
```bash
./gradlew :app:assembleRelease --console=plain
```
EXPECT: `BUILD SUCCESSFUL` and release APK(s) under
`app/build/outputs/apk/release/` plus `app/build/outputs/mapping/release/mapping.txt`
(ABI splits are on by default: `app-<abi>-release-unsigned.apk`). R8
(`isMinifyEnabled`), resource shrinking and `proguard-rules.pro` keep rules must
survive the whole graph; the APK is unsigned here by design, and CI additionally
runs `-Paivance.requireSigning=true` so a missing keystore fails the build
instead of silently shipping unsigned.

The production network security config must stay HTTPS-only apart from device
loopback: `ExampleUnitTest.releaseNetworkSecurityConfigAllowsCleartextOnlyForDeviceLoopback`
pins `localhost`/`127.0.0.1` and rejects the emulator host `10.0.2.2`, which the
debug overlay under `app/src/debug/res/xml/` adds back for local development.

## G23 — Release lint reports no errors
```bash
./gradlew :app:lintRelease --console=plain
```
EXPECT: `BUILD SUCCESSFUL` and `app/build/reports/lint-results-release.txt`
ending in `0 errors`. Remaining warnings are dependency-update suggestions,
unused resources, and `TrustAllX509TrustManager` hits inside pdfbox-android's
BouncyCastle 1.72 jars; the app never instantiates those classes.
## G24 — A recruiter reply closes the follow-up instead of leaving it pending
```bash
./gradlew :core:domain:testDebugUnitTest :feature:recruiter:testDebugUnitTest --console=plain
```
EXPECT: `BUILD SUCCESSFUL`; `RecordOutreachReplyUseCaseTest` proves a reply
stores an inbound REPLY/`RESPONDED` entry, flips every pending SENT message for
that recruiter to `RESPONDED` with no follow-up date, substitutes a readable
note for a blank reply, refuses a blank recruiter id, an oversized reply and a
reply with nothing pending (writing nothing in each refusal);
`RecruiterViewModelTest` proves the screen shows the logged reply, clears the
follow-up on the sent card, and surfaces a refusal as an error instead of a
phantom reply. It also proves a pending send recorded in an earlier session is
restored when the recruiter is selected (so the reply can still be logged) and
that the restore asks the store only for the selected recruiter.
`RecruiterDaoOutreachTest` runs the same rules against a real in-memory SQLite
database (Robolectric): pending-only query, the reply update closing follow-ups
for that recruiter and no other, newest-first history, and the rolling window
used by the daily cap.
## G25 — A spoken answer gets a real score, and no score is invented
```bash
./gradlew :core:domain:testDebugUnitTest :feature:interview:testDebugUnitTest --console=plain
```
EXPECT: `BUILD SUCCESSFUL`; `SpokenAnswerAnalyzerTest` proves a blank answer is
empty with an EMPTY_ANSWER tip, a complete structured answer scores 100, filler
phrases are counted and penalised (cap 48), "like" is not counted as a filler,
short answers lose the 20-point length penalty (92 for a 16-word STAR answer),
session summaries ignore blank submissions and only repeat a gap that appears in
more than half the answers.
`InterviewViewModelTest` proves a submitted answer is scored, counted and
persisted trimmed, a blank answer is refused without persisting, moving to the
next question clears the previous score, completing a session reviews it with a
measured report, and completing with no answers yields a null report (the review
shows no numbers rather than placeholders).
## G26 — Every screen renders, and the screenshot gallery catches clipped UI
```bash
./gradlew :app:testDebugUnitTest --tests '*ScreenGalleryTest*' --console=plain
```
EXPECT: `BUILD SUCCESSFUL` with 17 tests and 0 failures; a PNG per screen in
`docs/screenshots/01-splash.png` … `17-privacy.png` (regenerate the contact
sheet with `montage docs/screenshots/0[1-9]-*.png docs/screenshots/1[0-7]-*.png
-tile 4x -geometry 476x1032+8+8 -background '#101014'
docs/screenshots/00-contact-sheet.png`). Each screen renders its production
composable at 411×891 dp in the dark theme inside a `Surface` that supplies
`onBackground` content colour, so headings are never black-on-black.
## G27 — Cloud sync moves only the encrypted envelope, and the newer copy wins
```bash
./gradlew :core:util:testDebugUnitTest :core:data:testDebugUnitTest --console=plain
```
EXPECT: `BUILD SUCCESSFUL`; `CloudSyncPolicyTest` proves an `https` endpoint is
kept, `http` is refused except loopback, and userinfo/query/fragment/other
schemes are refused; `CloudSyncEngineTest` proves an empty server receives the
local envelope, an unchanged remote is replaced, a remote written after our last
upload is handed back for restore, and an unreadable remote timestamp leads to
an upload; `HttpSyncTransportTest` proves a PUT/GET round-trip through a local
HTTP server, the bearer header, and a non-2xx answer surfaced as `SyncException`.

## G28 — Delete all data clears tables, preferences and secrets
```bash
./gradlew :core:data:testDebugUnitTest --tests '*DataWipeRepositoryImplTest*' --console=plain
```
EXPECT: `BUILD SUCCESSFUL`; the wipe calls `clearAllTables()`, `clearAll()` and
`clearAllSecrets()` exactly once each, and a failing wipe is returned as a
failure instead of being reported as success.


---

## Legal and release hardening (L0–L3, H1, H6)

## G29 — The project is Apache-2.0 and every file carries an SPDX header
```bash
reuse lint
head -2 LICENSE
```
EXPECT: `Congratulations! Your project is compliant`; `1215 / 1215` files with
copyright *and* licence information; LICENSE line 1 is blank and line 2 is
`Apache License`.

## G30 — The third-party licence gate is generated, committed and copyleft-free
```bash
./gradlew --offline generateLicenseReport --console=plain
git diff --exit-code -- THIRD_PARTY_NOTICES.md
```
EXPECT: `BUILD SUCCESSFUL`; `THIRD_PARTY_NOTICES.md` is unchanged by the run
(the committed copy matches the resolved runtime classpath); the only GPL entry
is `checker-compat-qual` under the Classpath Exception; no AGPL or SSPL.

## G31 — Governance, trademark and legal protocol docs exist
```bash
ls GOVERNANCE.md CODE_OF_CONDUCT.md TRADEMARK.md docs/legal/*.md \
   .github/PULL_REQUEST_TEMPLATE.md
grep -c "Signed-off-by" CONTRIBUTING.md
```
EXPECT: every path listed; `grep -c` prints at least 1 (the DCO section).

## G32 — Crash reports respect consent and never carry PII (H1)
```bash
./gradlew --offline :core:data:testDebugUnitTest --tests '*AnalyticsEngineTest*' --console=plain
```
EXPECT: `BUILD SUCCESSFUL`; 32 tests, 0 failures; a report with consent off
reaches no sink; with consent on the sink sees `[redacted]` where the message
held an email or phone, and sensitive context keys are redacted while
`step=apply` survives.

## G33 — One command verifies the tree and writes the ledger (H6)
```bash
./verify.sh --fast
python3 -c "import json;print(json.load(open('verification/latest.json'))['passed'])"
```
EXPECT: workflow YAML parses and `actionlint` is clean, `reuse lint` is
compliant, the licence report is unchanged, `:app:compileDebugKotlin` succeeds,
and the ledger prints `True` as the last line.

## G34 — A dead job board is skipped, not retried on every search (H2)
```bash
./gradlew --offline :core:data:testDebugUnitTest --tests '*JobRepositoryImplTest*' --console=plain
```
EXPECT: `BUILD SUCCESSFUL`; 12 tests, 0 failures; a provider that fails twice is
not called on the third search and the failure names the cooldown; the registry
reports DOWN inside the 5-minute window, available after it, and HEALTHY again
after one success.

## G35 — Bulk-scraped recruiter contacts cannot be messaged (H3)
```bash
./gradlew --offline :core:domain:testDebugUnitTest --tests '*RecordOutreachSentUseCaseTest*' --console=plain
```
EXPECT: `BUILD SUCCESSFUL`, 0 failures; a `BULK_SCRAPED` contact is refused with a
`DomainError` and stores nothing, while a `COMPANY_CAREERS_PAGE` contact is
recorded.

## G36 — AI quality is gated against a frozen baseline (H4)
```bash
python3 evaluation/harness/eval_runner.py --mock --runs 3 \
  --output evaluation/benchmarks/latest_results.md \
  --baseline evaluation/benchmarks/quality_baseline.json
```
EXPECT: exit 0 and `[GATE] PASSED against quality_baseline.json`
(7 thresholds × 5 providers). Negative control: a copy of the baseline with
`overall_score.min` raised to 99 exits 1 and prints one line per breaching
provider naming the metric, the measured value and the threshold.

## G37 — Release path ships an App Bundle and the pillar screens render (H5)
```bash
./gradlew --offline :app:bundleRelease -Paivance.disableAbiSplits=true --console=plain
ls -l app/build/outputs/bundle/release/app-release.aab
./gradlew --offline :app:testDebugUnitTest --tests '*ScreenGalleryTest*' --console=plain
```
EXPECT: `BUILD SUCCESSFUL`; `app-release.aab` exists; the gallery smoke renders
every pillar screen (dashboard, jobs, tracker, resume studio, cover letter,
interview prep, assistant, recruiters) without a Compose exception.

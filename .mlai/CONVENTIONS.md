# Conventions

## Guards (added after a mistake repeated)
- Before finishing, stop the servers and background commands you started; long-lived work goes in a job or the preview.

## Scoring
- Every readiness/score number shown to the user must be computed by a deterministic owner in `core/domain` and covered by a test; hardcoded percentages (e.g. 85%/70% on the interview review) are defects, not placeholders.
- Interview practice scores come from `SpokenAnswerAnalyzer` (STAR coverage 60% + fluency 40%, filler and length penalties); voice answers are transcribed to text and go through the same scorer and submit path.
- Interview checks: `./gradlew :core:domain:testDebugUnitTest :feature:interview:testDebugUnitTest :app:compileDebugKotlin`.
- Report a test, build or fix as passing only after running it in the same task; quote the command and its result, and write "Not verified:" otherwise.

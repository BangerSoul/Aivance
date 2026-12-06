# AI quality evidence (H4)

Every AI-facing number the app shows — ATS score, resume extraction, interview
scoring — is only as good as the model behind it. This document records how we
prove that quality has not regressed, so a change to a prompt, to
`SpokenAnswerAnalyzer`, or to the scoring mappers cannot quietly ship worse
output.

## What runs

```bash
python3 evaluation/harness/eval_runner.py \
  --mock --runs 3 \
  --output evaluation/benchmarks/latest_results.md \
  --baseline evaluation/benchmarks/quality_baseline.json
```

- `--mock` runs the deterministic corpus: the same fixtures, the same
  scoring, no API keys. It is what CI gates on, because a gate that depends on
  a provider's mood is not a gate.
- `--runs 3` repeats each ATS scoring three times and reports the standard
  deviation, so non-deterministic scoring shows up as a number.
- `--baseline` compares the run against the frozen thresholds in
  `quality_baseline.json`. Any breach prints the provider, the metric, the
  measured value and the threshold, then exits 1.

Live-provider runs (no `--mock`, keys in the environment) are for humans
reading the report; they are not comparable to the frozen thresholds and the
gate refuses them (`requires_mock: true`).

## Frozen thresholds

| Metric | Threshold | Why this one |
| --- | --- | --- |
| `overall_score` | ≥ 85.0 | The blended quality score across all four datasets. |
| `resume_extraction.f1_score` | ≥ 0.85 | A missed skill is a missed ATS keyword; precision keeps the letter from inventing skills. |
| `ats_scoring.std_dev` | ≤ 1.0 | The app tells the user their score; a score that moves between runs is a trust defect. |
| `ats_scoring.range_compliance_pct` | ≥ 95 % | Scores must stay inside 0–100 and inside the bands the UI describes. |
| `interview_evaluation.rubric_alignment_pct` | ≥ 90 % | `SpokenAnswerAnalyzer` is deterministic, so this should be 100; the margin is slack, not permission. |
| `hallucination.grounding_score` | ≥ 95 % | Generated text must be supported by the input. |
| `hallucination.hallucination_rate` | ≤ 2 % | Unsupported claims per answer. |

The values were frozen on 2026-12-01 from a `--mock --runs 3` run; the lowest
provider (Gemma 2 9B, the on-device path) sets the floor for the per-provider
thresholds.

## Changing a threshold

Lowering a threshold is a product decision, not a CI fix. A pull request that
touches `quality_baseline.json` must also change this file and say:

1. which metric moved and by how much,
2. which change caused it,
3. why the new number is acceptable for users.

The CI job `AI Quality Baseline` fails the pull request until both files
agree, because it re-runs the gate against the committed baseline.

## What this does not prove

The mock corpus is a fixture set, not real resumes and real job posts. It
catches regressions in the scoring pipeline and in the shaping of model output;
it cannot tell you whether a live model writes a good cover letter for a real
candidate. That judgement needs the live run and a human read.

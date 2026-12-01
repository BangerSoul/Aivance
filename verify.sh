#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 AiVance contributors
#
# SPDX-License-Identifier: Apache-2.0
#
# Canonical local gate runner. Every step is the same command CI runs, so a
# green run here means the same checks passed. Results are appended to
# verification/latest.json, which the state reports read instead of quoting
# numbers from an older run.
#
# Usage: ./verify.sh [--fast]
#   --fast   skip the unit-test sweep (workflow + licence + compile only)

set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT" || exit 1

FAST=0
[[ "${1:-}" == "--fast" ]] && FAST=1

export ANDROID_HOME="${ANDROID_HOME:-/vercel/sandbox/android-sdk}"
OUT_DIR="$ROOT/verification"
mkdir -p "$OUT_DIR"
RESULT_FILE="$OUT_DIR/latest.json"

STEP_NAMES=()
STEP_STATUS=()
STEP_DURATION=()
STARTED_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

run_step() {
  local name="$1"; shift
  local start end status
  printf '\n==> %s\n' "$name"
  start=$(date +%s)
  "$@"
  status=$?
  end=$(date +%s)
  STEP_NAMES+=("$name")
  STEP_STATUS+=("$status")
  STEP_DURATION+=("$((end - start))")
  if [[ $status -ne 0 ]]; then
    printf '!! %s failed (exit %d)\n' "$name" "$status"
  fi
  return 0
}

check_workflows() {
  local failed=0
  python3 - <<'PY' || failed=1
import glob, sys, yaml
bad = 0
for path in sorted(glob.glob(".github/workflows/*.yml") + glob.glob(".github/workflows/*.yaml")):
    try:
        yaml.safe_load(open(path))
    except Exception as exc:
        print(f"invalid YAML: {path}: {exc}")
        bad += 1
sys.exit(1 if bad else 0)
PY
  if command -v actionlint >/dev/null 2>&1; then
    actionlint -shellcheck= .github/workflows/*.yml || failed=1
  elif [[ -x "$(go env GOPATH 2>/dev/null)/bin/actionlint" ]]; then
    "$(go env GOPATH)/bin/actionlint" -shellcheck= .github/workflows/*.yml || failed=1
  else
    echo "actionlint not installed; YAML parse only"
  fi
  return $failed
}

check_licences() {
  local failed=0
  reuse lint || failed=1
  ./gradlew --offline generateLicenseReport --console=plain -q || failed=1
  git diff --exit-code -- THIRD_PARTY_NOTICES.md || {
    echo "THIRD_PARTY_NOTICES.md is stale: commit the regenerated file"
    failed=1
  }
  return $failed
}

check_compile() {
  ./gradlew --offline :app:compileDebugKotlin :core:data:compileDebugKotlin :core:domain:compileDebugKotlin --console=plain
}

check_unit() {
  ./gradlew --offline testDebugUnitTest --console=plain
}

check_quality() {
  python3 evaluation/harness/eval_runner.py \
    --mock --runs 3 \
    --output evaluation/benchmarks/latest_results.md \
    --baseline evaluation/benchmarks/quality_baseline.json
}

run_step "workflows" check_workflows
run_step "licences" check_licences
run_step "ai-quality" check_quality
run_step "compile" check_compile
if [[ $FAST -eq 0 ]]; then
  run_step "unit-tests" check_unit
fi

OVERALL=0
for status in "${STEP_STATUS[@]}"; do
  [[ $status -ne 0 ]] && OVERALL=1
done

export VERIFY_NAMES="${STEP_NAMES[*]:-}"
export VERIFY_STATUSES="${STEP_STATUS[*]:-}"
export VERIFY_DURATIONS="${STEP_DURATION[*]:-}"
export VERIFY_OVERALL="$OVERALL"
export VERIFY_STARTED_AT="$STARTED_AT"
export VERIFY_RESULT_FILE="$RESULT_FILE"
export VERIFY_COMMIT="$(git rev-parse HEAD 2>/dev/null || echo unknown)"
export VERIFY_BRANCH="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo unknown)"

python3 - <<'PY' || exit 1
import datetime, json, os

names = os.environ["VERIFY_NAMES"].split()
statuses = os.environ["VERIFY_STATUSES"].split()
durations = os.environ["VERIFY_DURATIONS"].split()
payload = {
    "commit": os.environ["VERIFY_COMMIT"],
    "branch": os.environ["VERIFY_BRANCH"],
    "startedAt": os.environ["VERIFY_STARTED_AT"],
    "finishedAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    "passed": os.environ["VERIFY_OVERALL"] == "0",
    "steps": [
        {"name": n, "exit": int(s), "seconds": int(d)}
        for n, s, d in zip(names, statuses, durations)
    ],
}
with open(os.environ["VERIFY_RESULT_FILE"], "w") as handle:
    json.dump(payload, handle, indent=2)
print(json.dumps(payload, indent=2))
PY

exit $OVERALL

#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd -- "${SCRIPT_DIR}/../.." && pwd)"
cd "$REPO_ROOT"

FAILED=()

run_step() {
  local label="$1"
  shift
  printf '[check] %s\n' "$label"
  if "$@"; then
    printf '[ok]    %s\n' "$label"
  else
    printf '[fail]  %s\n' "$label" >&2
    FAILED+=("$label")
  fi
}

verify_generated_artifacts() {
  local missing=()
  local path
  for path in \
    public/index.html \
    public/site.json \
    public/css/style.css \
    public/js/site.js; do
    if [[ ! -s "$path" ]]; then
      missing+=("$path")
    fi
  done
  if (( ${#missing[@]} > 0 )); then
    printf 'Missing or empty generated artifacts: %s\n' "${missing[*]}" >&2
    return 1
  fi
}

run_step "npm run check (syntax, unit tests, hexo build)" npm run check
run_step "unit tests (TZ=UTC)" env TZ=UTC npm test
run_step "unit tests (TZ=America/New_York)" env TZ=America/New_York npm test
run_step "generated artifacts present" verify_generated_artifacts

if (( ${#FAILED[@]} > 0 )); then
  printf '\n[check] FAILED (%d):\n' "${#FAILED[@]}" >&2
  for item in "${FAILED[@]}"; do
    printf '  - %s\n' "$item" >&2
  done
  exit 1
fi

printf '\n[check] ALL PASSED (4/4)\n'

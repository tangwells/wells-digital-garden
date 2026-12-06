#!/usr/bin/env bash

set -euo pipefail

: "${PAGE_URL:?PAGE_URL must point to the deployed site}"

base="${PAGE_URL%/}"
origin=$(printf '%s' "$base" | sed -E 's#(https?://[^/]+).*#\1#')
verification_id="${GITHUB_SHA:-$(date +%s)}"
curl_flags=(--retry 8 --retry-delay 3 --retry-all-errors -fsSL)

verify_once() {
  local attempt="$1"
  local token="${verification_id}-${attempt}"

  local home
  home=$(curl "${curl_flags[@]}" "${base}/?verify=${token}")
  [[ "$home" == *'personal-profile'* ]] || { echo "missing personal-profile on home page" >&2; return 1; }

  local css_path
  css_path=$(printf '%s' "$home" | sed -n 's/.*href="\([^"]*css\/style\.css?v=[^"]*\)".*/\1/p' | head -n 1)
  [[ -n "$css_path" ]] || { echo "missing versioned style.css link" >&2; return 1; }

  local css
  css=$(curl "${curl_flags[@]}" "${origin}${css_path}")
  [[ "$css" == *'.personal-profile'* ]] || { echo "missing .personal-profile in ${css_path}" >&2; return 1; }

  local article
  article=$(curl "${curl_flags[@]}" "${base}/S26Q4_004/?verify=${token}")
  [[ "$article" == *'id="MathJax-script"'* ]] || { echo "missing MathJax-script on article page" >&2; return 1; }

  local js_path
  js_path=$(printf '%s' "$article" | sed -n 's/.*src="\([^"]*js\/site\.js?v=[^"]*\)".*/\1/p' | head -n 1)
  [[ -n "$js_path" ]] || { echo "missing versioned site.js link" >&2; return 1; }

  local js
  js=$(curl "${curl_flags[@]}" "${origin}${js_path}")
  [[ "$js" == *'graph-domain-shape'* ]] || { echo "missing graph-domain-shape in ${js_path}" >&2; return 1; }
}

for attempt in 1 2 3 4 5 6; do
  if verify_once "$attempt"; then
    exit 0
  fi
  echo "Smoke check attempt ${attempt} failed; retrying in 5s..." >&2
  sleep 5
done

echo "Deployed-site smoke check failed after 6 attempts." >&2
exit 1

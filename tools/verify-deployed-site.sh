#!/usr/bin/env bash

set -euo pipefail

: "${PAGE_URL:?PAGE_URL must point to the deployed site}"

base="${PAGE_URL%/}"
verification_id="${GITHUB_SHA:-$(date +%s)}"
curl_flags=(--retry 8 --retry-delay 3 --retry-all-errors -fsSL)

home=$(curl "${curl_flags[@]}" "${base}/?verify=${verification_id}")
printf '%s' "$home" | grep -q 'personal-profile'

css_path=$(printf '%s' "$home" | sed -n 's/.*href="\([^"]*css\/style\.css?v=[^"]*\)".*/\1/p')
test -n "$css_path"
origin=$(printf '%s' "$base" | sed -E 's#(https?://[^/]+).*#\1#')
curl "${curl_flags[@]}" "${origin}${css_path}" | grep -q '\.personal-profile'

article=$(curl "${curl_flags[@]}" "${base}/S26Q4_004/?verify=${verification_id}")
printf '%s' "$article" | grep -q 'id="MathJax-script"'

js_path=$(printf '%s' "$article" | sed -n 's/.*src="\([^"]*js\/site\.js?v=[^"]*\)".*/\1/p')
test -n "$js_path"
curl "${curl_flags[@]}" "${origin}${js_path}" | grep -q 'graph-domain-shape'

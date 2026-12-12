#!/usr/bin/env bash
# Build the static site into docs/ for GitHub Pages (main branch /docs).
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p docs/assets
cp index.html docs/index.html
cp assets/*.css assets/*.js docs/assets/
echo "Built docs/ — serve with: python3 -m http.server 5173 -d docs"

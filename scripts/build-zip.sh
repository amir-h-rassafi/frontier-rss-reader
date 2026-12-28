#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VERSION="$(python3 -c 'import json, pathlib, sys; print(json.loads(pathlib.Path(sys.argv[1]).read_text())["version"])' "$ROOT/manifest.json")"
OUT_DIR="$ROOT/dist"
OUT_ZIP="$OUT_DIR/frontier-ai-feed-reader-v${VERSION}.zip"

mkdir -p "$OUT_DIR"
rm -f "$OUT_ZIP"

(
  cd "$ROOT"
  zip -r "$OUT_ZIP" \
    manifest.json \
    feeds.js \
    ui.js \
    terrain.js \
    theme.css \
    fonts/mona-sans.woff2 \
    fonts/OFL.txt \
    newtab.html \
    newtab.css \
    newtab.js \
    panel.css \
    panel.js \
    background.js \
    sidepanel.html \
    icons/icon-16.png \
    icons/icon-32.png \
    icons/icon-48.png \
    icons/icon-128.png \
    -x "*.DS_Store"
)

echo "Built: $OUT_ZIP"
unzip -l "$OUT_ZIP"

#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 || $# -gt 2 ]]; then
  echo "Usage: ./scripts/release.sh <version> [--dry-run]" >&2
  echo "Example: ./scripts/release.sh 1.0.1" >&2
  exit 1
fi

VERSION="$1"
DRY_RUN="${2:-}"
if [[ -n "$DRY_RUN" && "$DRY_RUN" != "--dry-run" ]]; then
  echo "ERROR: Unknown flag: $DRY_RUN (expected --dry-run)" >&2
  exit 1
fi

if [[ ! "$VERSION" =~ ^[0-9]+(\.[0-9]+){1,3}$ ]]; then
  echo "ERROR: Invalid version format '$VERSION' (expected e.g. 1.0.1)" >&2
  exit 1
fi

TAG="v${VERSION}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

# Ensure clean working tree and main branch
if [[ -n "$(git status --porcelain)" ]]; then
  echo "ERROR: Working tree is not clean. Commit or stash changes first." >&2
  exit 1
fi

BRANCH="$(git branch --show-current)"
if [[ "$BRANCH" != "main" ]]; then
  echo "ERROR: Releases must be created from 'main' (currently on '$BRANCH')." >&2
  exit 1
fi

if git rev-parse "$TAG" >/dev/null 2>&1; then
  echo "ERROR: Local tag '$TAG' already exists." >&2
  exit 1
fi

if git ls-remote --exit-code --tags origin "refs/tags/${TAG}" >/dev/null 2>&1; then
  echo "ERROR: Remote tag '$TAG' already exists on origin." >&2
  exit 1
fi

# Bump manifest.json version
python3 - "$VERSION" <<'PY'
import json
import sys
from pathlib import Path

path = Path("manifest.json")
data = json.loads(path.read_text(encoding="utf-8"))
data["version"] = sys.argv[1]
path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
PY

python3 scripts/validate.py --tag "$TAG"
./scripts/build-zip.sh

if [[ "$DRY_RUN" == "--dry-run" ]]; then
  git checkout -- manifest.json
  echo ""
  echo "DRY RUN complete. No commit, tag, or push performed."
  echo "Would have committed manifest.json ('Release ${TAG}'), tagged '${TAG}', and pushed main + ${TAG}."
  exit 0
fi

git add manifest.json
git commit -m "Release ${TAG}"
git tag -a "$TAG" -m "Frontier AI Feed Reader ${TAG}"
git push origin main "$TAG"

echo ""
echo "Released ${TAG}! Track GitHub Actions progress at:"
echo "  https://github.com/amir-h-rassafi/frontier-rss-reader/actions"

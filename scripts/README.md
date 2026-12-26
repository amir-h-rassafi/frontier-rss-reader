# Scripts

Zero-dependency helper scripts (Python 3 stdlib + Bash) for validation, asset generation, packaging, feed health checks, and automated releases.

| Script | Purpose | Example |
| :--- | :--- | :--- |
| `validate.py` | Checks `manifest.json`, OPML/JS feed parity, `host_permissions`, CSP safety, documentation & architecture consistency, and optional `--tag` | `python3 scripts/validate.py --tag v1.1.3` |
| `build-zip.sh` | Builds clean Chrome Web Store archive in `dist/` (15 runtime files only) | `./scripts/build-zip.sh` |
| `render-assets.py` | Renders `icons/icon-*.png` and `store-assets/*.png` via headless Chrome + Pillow | `python3 scripts/render-assets.py` |
| `check-feeds.py` | Fetches & parses all 10 feeds in `frontier-ai.opml` and prints a Markdown report | `python3 scripts/check-feeds.py --report feed-report.md` |
| `cws-publish.py` | Uploads & submits a built `.zip` via Chrome Web Store Publish API | `python3 scripts/cws-publish.py dist/frontier-ai-feed-reader-v1.1.3.zip` |
| `release.sh` | Bumps `manifest.json`, validates, commits, tags `vX.Y.Z`, and pushes | `./scripts/release.sh 1.1.3 --dry-run` |

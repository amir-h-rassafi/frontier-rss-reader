# Releasing & Automation Guide

This repository uses **per-version Git tags** (`v1.0.1`, `v1.1.0`, …) to validate, package, publish GitHub Releases, and automatically submit updates to the Chrome Web Store.

## Workflows

| Workflow | Trigger | What it does |
| :--- | :--- | :--- |
| [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) | Every push / PR to `main` | Validates `manifest.json`, feed URL parity, `host_permissions`, CSP safety, and builds/verifies the `.zip`. Never publishes. |
| [`.github/workflows/release.yml`](../.github/workflows/release.yml) | Pushing a `v*` tag (or manual run) | Verifies tag matches `manifest.json` version, cuts a **GitHub Release** with the `.zip` and `frontier-ai.opml` attached, and uploads/submits to the Chrome Web Store (if API secrets are configured). |
| [`.github/workflows/check-feeds.yml`](../.github/workflows/check-feeds.yml) | Mondays 09:00 UTC (or manual run) | Fetches all 17 RSS/Atom feeds, parses XML, and opens or comments on a GitHub issue if any feed breaks. |

---

## Shipping a New Version

From a clean `main` branch, run:

```bash
# Optional dry run (validates & builds ZIP without committing or pushing)
./scripts/release.sh 1.0.1 --dry-run

# Real release: bumps manifest.json, validates, commits, tags v1.0.1, and pushes
./scripts/release.sh 1.0.1
```

GitHub Actions automatically builds `frontier-ai-feed-reader-v1.0.1.zip`, creates the `v1.0.1` GitHub Release with auto-generated notes, and submits it to the Chrome Web Store.

> **Note:** Chrome Web Store requires each uploaded `.zip` to have a strictly higher `version` than the currently published or pending-review version.

---

## One-Time Setup: Automatic Chrome Web Store Uploads

Until these secrets are added, tag releases still succeed and publish the GitHub Release cleanly while skipping the Chrome Web Store upload step.

### 1. Create Google OAuth Credentials
1. Open the [Google Cloud Console](https://console.cloud.google.com/) and create (or select) a project.
2. Enable the **Chrome Web Store API** under **APIs & Services → Library**.
3. Configure the **OAuth consent screen** (External, add your Google account as a test user).
4. Under **APIs & Services → Credentials**, click **Create Credentials → OAuth client ID** → **Desktop app** (or **Web application** with redirect URI `https://developers.google.com/oauthplayground`).
5. Copy your **Client ID** and **Client Secret**.

### 2. Generate a Refresh Token
1. Visit the [OAuth 2.0 Playground](https://developers.google.com/oauthplayground/).
2. Click the gear icon (top right) → check **Use your own OAuth credentials** → paste your Client ID & Client Secret.
3. In Step 1, enter scope: `https://www.googleapis.com/auth/chromewebstore` → click **Authorize APIs**.
4. In Step 2, click **Exchange authorization code for tokens** and copy the **Refresh token**.

### 3. Add GitHub Repository Secrets
In GitHub, open **Settings → Secrets and variables → Actions → New repository secret** and add:

| Secret Name | Value |
| :--- | :--- |
| `CHROME_CLIENT_ID` | Your OAuth Client ID |
| `CHROME_CLIENT_SECRET` | Your OAuth Client Secret |
| `CHROME_REFRESH_TOKEN` | Your OAuth Refresh Token |
| `CHROME_EXTENSION_ID` | *(Optional)* `fahecahilojnminbenmjifpaopiofghk` (already set as the default) |

Once added, every `./scripts/release.sh <version>` push will automatically upload and submit the new version to Chrome Web Store review.

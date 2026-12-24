# GitHub Actions Workflows

| Workflow | Trigger | Purpose |
| :--- | :--- | :--- |
| [`ci.yml`](ci.yml) | Push / PR to `main` | Validates `manifest.json`, feed parity, `host_permissions`, CSP rules, and ZIP integrity. |
| [`release.yml`](release.yml) | Tag push (`v*`) or manual | Verifies tag matches `manifest.json`, creates a GitHub Release with the `.zip` + OPML, and submits to Chrome Web Store when API secrets are set. |
| [`check-feeds.yml`](check-feeds.yml) | Mondays 09:00 UTC or manual | Checks all 10 feeds and opens/comments on an issue if any feed fails. |

For one-time Chrome Web Store API secret setup and release instructions, see [`../../docs/RELEASING.md`](../../docs/RELEASING.md).

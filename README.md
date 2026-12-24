<p align="center">
  <img src="store-assets/promo-marquee-1400x560.png" alt="Frontier AI Feed Reader Banner" width="100%">
</p>

<h1 align="center">Frontier AI Feed Reader</h1>

<p align="center">
  <strong>A minimal, zero-dependency Chrome extension (Manifest V3) for reading 10 frontier AI blogs &amp; research lab RSS/Atom feeds in one clean editorial popup.</strong>
</p>

<p align="center">
  <a href="https://github.com/amir-h-rassafi/frontier-rss-reader/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/amir-h-rassafi/frontier-rss-reader/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="Manifest V3" src="https://img.shields.io/badge/Chrome-Manifest%20V3-4f46e5?style=flat-square&logo=googlechrome&logoColor=white">
  <img alt="Zero Dependencies" src="https://img.shields.io/badge/Dependencies-0-10b981?style=flat-square">
  <img alt="OPML Included" src="https://img.shields.io/badge/Export-OPML%202.0-7c3aed?style=flat-square">
  <img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-334155?style=flat-square">
</p>

---

## Preview

| Light & Dark Editorial Themes | Live Search & Feature Breakdown |
| :---: | :---: |
| ![Showcase](store-assets/screenshot-1-showcase.png) | ![Filtering](store-assets/screenshot-2-filtering.png) |

## Features

- **Curated Frontier AI Feed List** — 10 high-signal AI research labs and engineering writers in one popup.
- **Zero-Dependency RSS 2.0 & Atom Engine** — Native `DOMParser` parsing with HTML-entity decoding, relative-URL resolution, and strict `http`/`https` link sanitization.
- **Concurrent & Resilient Fetching** — Uses `Promise.allSettled` with 10-second `AbortController` timeouts so one slow or broken feed never blocks the rest; displays a subtle inline warning banner if any feed fails.
- **Instant Local Caching** — Persists parsed items in `chrome.storage.local` with a 30-minute TTL and preserves cached entries if you go offline.
- **Fast Search & Filtering** — Color-coded source badges, source dropdown (`All sources` + each blog), and live title search with keyboard shortcuts (`/` to focus, `Esc` to clear).
- **Modern AI Editorial UI** — Crisp typography, custom brand mark, skeleton loading placeholders, subtle hover transitions, reduced-motion support, and automatic light/dark theming via `prefers-color-scheme`.
- **OPML 2.0 Export Included** — Import all 10 feeds into any desktop or mobile RSS reader via [`frontier-ai.opml`](frontier-ai.opml).

## Included Feeds

| Source | Author / Lab | Feed URL | Format |
| :--- | :--- | :--- | :--- |
| **Lil'Log** | Lilian Weng | `https://lilianweng.github.io/index.xml` | RSS |
| **Interconnects** | Nathan Lambert | `https://www.interconnects.ai/feed` | RSS |
| **Ahead of AI** | Sebastian Raschka | `https://magazine.sebastianraschka.com/feed` | RSS |
| **Chip Huyen** | Chip Huyen | `https://huyenchip.com/feed.xml` | RSS |
| **Eugene Yan** | Eugene Yan | `https://eugeneyan.com/rss/` | RSS |
| **Simon Willison** | Simon Willison | `https://simonwillison.net/atom/everything/` | Atom |
| **BAIR Blog** | UC Berkeley | `https://bair.berkeley.edu/blog/feed.xml` | RSS |
| **Google DeepMind** | Google DeepMind | `https://deepmind.google/blog/rss.xml` | RSS |
| **Hugging Face** | Hugging Face Blog | `https://huggingface.co/blog/feed.xml` | RSS |
| **SAIL** | Stanford AI Lab | `https://ai.stanford.edu/blog/feed.xml` | RSS |

## Install Unpacked in Chrome

1. Clone or download this repository:
   ```bash
   git clone https://github.com/amir-h-rassafi/frontier-rss-reader.git
   ```
2. Open `chrome://extensions/` in Chrome and enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select the `frontier-rss-reader` directory.
4. Pin **Frontier AI Feed Reader** from the Extensions menu and click the icon.

## Package for Chrome Web Store

Build a clean release archive containing only runtime extension files (`manifest.json`, `popup.{html,css,js}`, and `icons/icon-{16,32,48,128}.png`):

```bash
./scripts/build-zip.sh
```

The archive is written to `dist/frontier-ai-feed-reader-v1.0.0.zip`. Ready-to-paste Chrome Web Store metadata, permission justifications, and asset paths are in [`STORE_LISTING.md`](STORE_LISTING.md).

## Automated Releases & Feed Monitoring

- **Per-version releases:** Run `./scripts/release.sh 1.0.1` to bump `manifest.json`, validate, tag `v1.0.1`, create a GitHub Release with the `.zip` and OPML attached, and upload/submit to the Chrome Web Store via GitHub Actions. See [`RELEASING.md`](RELEASING.md) for one-time CWS API secret setup.
- **CI validation:** Every push and PR to `main` validates `manifest.json`, feed URL parity, `host_permissions`, CSP safety, and ZIP integrity.
- **Weekly feed health check:** Every Monday at 09:00 UTC, GitHub Actions tests all 10 RSS/Atom feeds and opens or updates a GitHub issue if any feed breaks.

## Regenerate Icons & Store Assets

All PNG icons and Chrome Web Store promotional graphics are reproducibly generated from `icons/icon.svg` and the real `popup.html` + `popup.css` using headless Chrome and Pillow:

```bash
python3 scripts/render-assets.py
```

## OPML Import

Want these feeds in NetNewsWire, Feedly, Readwise Reader, Miniflux, or Inoreader? Download and import [`frontier-ai.opml`](frontier-ai.opml).

## Privacy

Zero data collection, zero analytics, zero remote code. See the full [Privacy Policy](PRIVACY.md).

## License

Released under the [MIT License](LICENSE).

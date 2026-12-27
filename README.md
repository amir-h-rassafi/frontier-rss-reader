<p align="center">
  <img src="store-assets/promo-marquee-1400x560.png" alt="Frontier AI Feed Reader" width="100%">
</p>

<h1 align="center">Frontier AI Feed Reader</h1>

<p align="center">
  <a href="https://github.com/amir-h-rassafi/frontier-rss-reader/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/amir-h-rassafi/frontier-rss-reader/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://chromewebstore.google.com/detail/frontier-ai-feed-reader/fahecahilojnminbenmjifpaopiofghk"><img alt="Chrome Web Store" src="https://img.shields.io/badge/Chrome%20Web%20Store-Live-1a73e8?style=flat-square&logo=googlechrome&logoColor=white"></a>
  <img alt="Manifest V3" src="https://img.shields.io/badge/Manifest-V3-0b57d0?style=flat-square">
  <img alt="Zero Dependencies" src="https://img.shields.io/badge/Dependencies-0-10b981?style=flat-square">
  <img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-334155?style=flat-square">
</p>

## Goal

Keep up with **14** high-signal AI research labs and engineering blogs organized into **9 human-readable AI categories** (*Major Releases & Labs, Agent Harnesses, Robotics, Self-Improvement & RL, LLM Knowledge, Inference & Systems, Evals & Safety, Multimodal & Vision, Essays & Notes*) with local cross-lab trend correlation across a **New Tab dashboard (Web Search via Chrome's default search engine + `Stream`, `By Category`, `By Source`)**, **Chrome Side Panel**, and **toolbar popup** — styled in Chrome Refresh 2023 / Material Design 3 with zero dependencies, zero accounts, and zero tracking.

## Architecture

```mermaid
flowchart LR
    F["14 Frontier AI Feeds (RSS 2.0 & Atom)"]
    N["Concurrent Fetch (Promise.allSettled, 10s)"]
    P["Shared feeds.js (DOMParser, Sanitizer, 9-Category & Trend Engine)"]
    C["chrome.storage.local (30m TTL, onChanged Sync)"]
    NT["New Tab (Web Search · Stream · By Category · By Source)"]
    SP["Chrome Side Panel (Category Chips + Stream)"]
    PP["Toolbar Popup (Category Chips + Launchers)"]

    F --> N --> P --> C
    C --> NT
    C --> SP
    C --> PP
    N -.->|per-feed warning| NT
```

For module breakdown, classifier weights, and storage schema, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Preview

| New Tab: By Category & Stream (Dark & Light) | Side Panel, Popup & 9-Category Breakdown |
| :---: | :---: |
| <img src="store-assets/screenshot-1-showcase.png" alt="New Tab By Category dark and Stream light showcase" width="100%"> | <img src="store-assets/screenshot-2-filtering.png" alt="Side Panel, Popup, and 9-category feature breakdown" width="100%"> |

## Quick Install

1. Clone this repo: `git clone https://github.com/amir-h-rassafi/frontier-rss-reader.git`
2. Open `chrome://extensions/`, enable **Developer mode**, and click **Load unpacked**.
3. Select the `frontier-rss-reader` folder and pin the extension. *(Live on the [Chrome Web Store](https://chromewebstore.google.com/detail/frontier-ai-feed-reader/fahecahilojnminbenmjifpaopiofghk).)*

## Explore the Repository

| Directory / File | What's inside |
| :--- | :--- |
| [`docs/`](docs/) | Architecture, feed & category guide, Chrome Web Store listing copy, and release guide |
| [`DESIGN.md`](DESIGN.md) | Chrome Refresh 2023 / Material Design 3 tokens and UI rules |
| [`store-assets/`](store-assets/) | Screenshots, small/marquee promo tiles (`RGB`), and studio backdrop textures |
| [`icons/`](icons/) | Master SVG mark and `16`–`128px` extension icons (`RGBA`) |
| [`scripts/`](scripts/) | Validation, packaging, asset rendering, feed health check, and release automation |
| [`.github/workflows/`](.github/workflows/) | CI validation, per-version release pipeline, and weekly feed monitor |
| [`frontier-ai.opml`](frontier-ai.opml) | OPML 2.0 export of all 14 feeds for any RSS reader |
| [`PRIVACY.md`](PRIVACY.md) | Zero-data-collection privacy policy ([MIT License](LICENSE)) |

<h1 align="center">Frontier AI Feed Reader</h1>

<p align="center">
  <a href="https://github.com/amir-h-rassafi/frontier-rss-reader/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/amir-h-rassafi/frontier-rss-reader/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://chromewebstore.google.com/detail/frontier-ai-feed-reader/fahecahilojnminbenmjifpaopiofghk"><img alt="Chrome Web Store" src="https://img.shields.io/badge/Chrome%20Web%20Store-Live-1a73e8?style=flat-square&logo=googlechrome&logoColor=white"></a>
  <img alt="Manifest V3" src="https://img.shields.io/badge/Manifest-V3-0b57d0?style=flat-square">
  <img alt="Zero Dependencies" src="https://img.shields.io/badge/Dependencies-0-10b981?style=flat-square">
  <img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-334155?style=flat-square">
</p>

## Goal

See what changed at the AI frontier, and find it by title. **17** labs, newsrooms and engineering blogs are sorted on your device into seven layers (Models, Features, Funding & Companies, Research, Infrastructure, Safety & Policy, Perspectives), each with topic filters, across a **New Tab** page (boxes first, full listing below) and a **Side Panel** opened from the toolbar icon. Zero dependencies, accounts or tracking.

## Architecture

```mermaid
flowchart LR
    F["17 Frontier AI Feeds (RSS 2.0 & Atom)"]
    N["Concurrent Fetch (Promise.allSettled, 10s)"]
    P["Shared feeds.js (DOMParser, Sanitizer, Layers, Topics, Lead Story)"]
    C["chrome.storage.local (30m TTL, onChanged Sync)"]
    NT["New Tab (Briefing · Layers · Find)"]
    SP["Chrome Side Panel (Titles by Layer)"]

    F --> N --> P --> C
    C --> NT
    C --> SP
    N -.->|per-feed warning| NT
```

For module breakdown, classifier weights, and storage schema, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Preview

| Light | Dark |
| :---: | :---: |
| <img src="docs/new-tab-light.png" alt="New Tab briefing, light" width="100%"> | <img src="docs/new-tab-dark.png" alt="New Tab briefing, dark" width="100%"> |

## Quick Install

1. Clone this repo: `git clone https://github.com/amir-h-rassafi/frontier-rss-reader.git`
2. Open `chrome://extensions/`, enable **Developer mode**, and click **Load unpacked**.
3. Select the `frontier-rss-reader` folder and pin the extension. *(Live on the [Chrome Web Store](https://chromewebstore.google.com/detail/frontier-ai-feed-reader/fahecahilojnminbenmjifpaopiofghk).)*

## Explore the Repository

| Directory / File | What's inside |
| :--- | :--- |
| [`docs/`](docs/) | Architecture, feed & category guide, Chrome Web Store listing copy, and release guide |
| [`DESIGN.md`](DESIGN.md) | Color, type and hierarchy rules and UI rules |
| [`store-assets/`](store-assets/) | Screenshots, small/marquee promo tiles (`RGB`), and studio backdrop textures |
| [`icons/`](icons/) | Master SVG mark and `16`–`128px` extension icons (`RGBA`) |
| [`scripts/`](scripts/) | Validation, packaging, asset rendering, feed health check, and release automation |
| [`.github/workflows/`](.github/workflows/) | CI validation, per-version release pipeline, and weekly feed monitor |
| [`frontier-ai.opml`](frontier-ai.opml) | OPML 2.0 export of all 17 feeds for any RSS reader |
| [`PRIVACY.md`](PRIVACY.md) | Zero-data-collection privacy policy ([MIT License](LICENSE)) |

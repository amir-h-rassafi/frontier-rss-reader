<p align="center">
  <img src="store-assets/promo-marquee-1400x560.png" alt="Frontier AI Feed Reader" width="100%">
</p>

<h1 align="center">Frontier AI Feed Reader</h1>

<p align="center">
  <a href="https://github.com/amir-h-rassafi/frontier-rss-reader/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/amir-h-rassafi/frontier-rss-reader/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://chromewebstore.google.com/detail/fahecahilojnminbenmjifpaopiofghk"><img alt="Chrome Web Store" src="https://img.shields.io/badge/Chrome%20Web%20Store-Pending%20Review-4f46e5?style=flat-square&logo=googlechrome&logoColor=white"></a>
  <img alt="Manifest V3" src="https://img.shields.io/badge/Manifest-V3-6366f1?style=flat-square">
  <img alt="Zero Dependencies" src="https://img.shields.io/badge/Dependencies-0-10b981?style=flat-square">
  <img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-334155?style=flat-square">
</p>

## Goal

Keep up with the 10 highest-signal AI research labs and technical writers in **one click** — inside a fast, zero-dependency, private Chrome extension popup with zero accounts, zero tracking, and zero algorithmic noise.

## Architecture

```mermaid
flowchart LR
    F["10 Frontier AI Feeds<br/>(RSS 2.0 &amp; Atom)"]
    N["Concurrent Fetch<br/>(Promise.allSettled · 10s)"]
    P["Native DOMParser<br/>&amp; URL Sanitizer"]
    C["chrome.storage.local<br/>(30m TTL · Offline Fallback)"]
    U["Editorial Popup UI<br/>(Search · Filter · Light/Dark)"]

    F --> N --> P --> C --> U
    N -. "per-feed error" .-> U
```

## Quick Install

1. Clone this repo: `git clone https://github.com/amir-h-rassafi/frontier-rss-reader.git`
2. Open `chrome://extensions/`, enable **Developer mode**, and click **Load unpacked**.
3. Select the `frontier-rss-reader` folder and pin the extension. *(Chrome Web Store listing: [fahecahilojnminbenmjifpaopiofghk](https://chromewebstore.google.com/detail/fahecahilojnminbenmjifpaopiofghk).)*

## Explore the Repository

| Directory / File | What's inside |
| :--- | :--- |
| [`docs/`](docs/) | Feed list & OPML guide, Chrome Web Store listing copy, and release guide |
| [`store-assets/`](store-assets/) | Screenshots, small/marquee promo tiles (`RGB`), and studio backdrop textures |
| [`icons/`](icons/) | Master SVG mark and `16`–`128px` extension icons (`RGBA`) |
| [`scripts/`](scripts/) | Validation, packaging, asset rendering, feed health check, and release automation |
| [`.github/`](.github/) | CI validation, per-version release pipeline, and weekly feed monitor |
| [`frontier-ai.opml`](frontier-ai.opml) | OPML 2.0 export of all 10 feeds for any RSS reader |
| [`PRIVACY.md`](PRIVACY.md) | Zero-data-collection privacy policy ([MIT License](LICENSE)) |

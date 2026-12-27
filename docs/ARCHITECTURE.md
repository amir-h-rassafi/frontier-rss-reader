# Architecture

Frontier AI Feed Reader is a **zero-dependency, client-side Chrome Extension (Manifest V3)** with no backend server, no background service worker, no content scripts, and no external network calls beyond the 14 curated RSS/Atom feeds.

## Dataflow & Cross-Surface Sync

```mermaid
flowchart LR
    F["14 Public RSS 2.0 / Atom Feeds"]
    N["Concurrent Fetch\nPromise.allSettled · 10s timeout"]
    P["feeds.js\nDOMParser · Sanitizer · Excerpt (60/feed cap)"]
    C["chrome.storage.local\nfrontierAiFeedCache (30m TTL)"]
    E["feeds.js\n9-Category & Trend Engine"]
    NT["New Tab (newtab.html)\nWeb Search · Stream · By Category · By Source"]
    SP["Side Panel (sidepanel.html)\nCategory Chips + Stream"]
    PP["Toolbar Popup (popup.html)\nCategory Chips + Launchers"]

    F --> N --> P --> C
    C -->|onChanged sync| E
    E --> NT
    E --> SP
    E --> PP
    N -.->|inline warning| NT
```

When any surface refreshes, it writes parsed posts and per-feed errors to `chrome.storage.local`. All open surfaces listen to `chrome.storage.onChanged` via `FrontierFeeds.onCacheChanged` and re-render immediately without refetching.

## Runtime Bundle (15 files)

Only these 15 runtime files are packaged by [`scripts/build-zip.sh`](../scripts/build-zip.sh) into `dist/frontier-ai-feed-reader-v<version>.zip`:

| File | Role |
| :--- | :--- |
| `manifest.json` | MV3 manifest (`storage`, `sidePanel`, `search`, 14 `host_permissions`, `newtab` override, `side_panel` path) |
| `feeds.js` | Shared feed registry, RSS/Atom `DOMParser` (newest-first, `MAX_ITEMS_PER_FEED = 60`), URL sanitizer, excerpt extractor, cache sync, 9-category classifier, and trend analyzer |
| `newtab.html`, `newtab.css`, `newtab.js` | Full-page dashboard with sticky topbar Web Search bar (`chrome.search.query` via the browser's default search engine), 3-column cross-source Spotlight, Topics & Cross-Lab Pulse strip, and `Stream`, `By Category`, and `By Source` views |
| `sidepanel.html`, `sidepanel.css`, `sidepanel.js` | Persistent Chrome Side Panel reader with search, source dropdown, scrollable category chip bar, and compact stream with excerpts |
| `popup.html`, `popup.css`, `popup.js` | Compact 420px toolbar popup with Side Panel & Full Page launchers, search, source dropdown, and scrollable category chip bar |
| `icons/icon-{16,32,48,128}.png` | Extension toolbar, favicon, and Chrome Web Store icons (`RGBA`) |

Visual tokens and layout rules are documented in [`DESIGN.md`](../DESIGN.md).

## Local Category & Trend Engine (`feeds.js`)

All classification and trend correlation run 100% locally on post titles and plain-text excerpts (up to 155 characters):

| Category | Role |
| :--- | :--- |
| **Major Releases & Labs** | Model launches & updates across OpenAI, Google, Anthropic, Meta & NVIDIA |
| **Agent Harnesses** | Agents, harnesses, tool use, MCP, coding agents & orchestration |
| **Robotics** | Embodied AI, manipulation, VLA models, sim-to-real & world models |
| **Self-Improvement & RL** | Self-improvement, RLHF/RLVR, reasoning, test-time scaling & reward learning |
| **LLM Knowledge** | Architectures, scaling laws, pre-training, RAG, memory & interpretability |
| **Inference & Systems** | Speed, quantization, GPUs, serving, caching & data systems |
| **Evals & Safety** | Benchmarks, evals, alignment, red-teaming, security & AI risk |
| **Multimodal & Vision** | Vision, video, audio, speech, diffusion & generative media |
| **Essays & Notes** | Fallback category for commentary, release notes, essays & general reflections |

### Scoring & Momentum Rules
- **Classifier weights:** `weight = titleHits * 4 + excerptHits + (specific && titleHits > 0 ? 1.5 : 0)`. Ties preserve curated order. Up to **2 categories** are assigned per post (`primaryCategory = categories[0]`). Unmatched posts fall back to **Essays & Notes**.
- **Weekly sparklines:** 4 contiguous 7-day buckets covering the last 28 days (`buckets[0..3]`).
- **Momentum badges** (non-fallback categories only):
  - `Hot`: ≥ 3 distinct sources in the last 30 days **or** ≥ 5 posts in the last 14 days.
  - `Rising`: last 14 days > prior 14 days **and** ≥ 2 posts in the last 14 days.
  - `Steady`: all other active categories.
- **Cross-source Spotlight:** Picks 3 stories from **3 strictly distinct sources** tied to top-ranked non-fallback trends.

## Storage & Sync Schema

| Storage API | Key | Contents |
| :--- | :--- | :--- |
| `chrome.storage.local` | `frontierAiFeedCache` | `{ timestamp, items: [{ title, link, excerpt, sourceId, sourceName, timestamp }], failedFeeds: [{ id, name, error }] }` (30-minute TTL; shared across all 3 surfaces via `onChanged`) |
| `localStorage` | `frontierAiNewTabView` | Selected New Tab layout view (`"stream"`, `"category"`, or `"source"`) |

## Security & MV3 Invariants

- **Zero runtime dependencies** and **zero remote code** — all HTML, CSS, JS, and icons are bundled locally.
- **Zero `innerHTML`** — all DOM nodes are built with `createElement` / `createElementNS` and `textContent`.
- **Strict URL sanitization** — every article and site URL is validated to `http:` or `https:` via `sanitizeHttpUrl`.
- **Strict MV3 CSP** — external deferred scripts only; no inline `<script>` blocks and no `on*=` handler attributes.
- **Minimal surface area** — no content scripts, no background service worker, no `chrome.storage.sync`, and no telemetry.
- **Native Web Search delegation** — the New Tab Web Search bar uses Chrome's official `chrome.search.query` API to search strictly via the browser's configured default search engine without altering default search settings or routing queries through any intermediary.
- **CI enforcement** — [`scripts/validate.py`](../scripts/validate.py) verifies manifest integrity, OPML/`feeds.js` parity, `host_permissions`, JS syntax, CSP cleanliness, runtime bundle count, and documentation consistency on every push, PR, and release tag.

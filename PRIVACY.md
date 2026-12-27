# Privacy Policy — Frontier AI Feed Reader

**Last updated:** December 27, 2026

**Frontier AI Feed Reader** is designed to be private by default.

## Data Collection
Frontier AI Feed Reader **does not collect, transmit, sell, or share any personal data, browsing history, analytics, telemetry, or user identifiers.** There is no backend server, no account system, and no third-party analytics or advertising SDK.

## Network Requests
When you open the extension (or click **Refresh**) and the local cache is missing or older than 30 minutes, the extension makes direct HTTPS `GET` requests solely to the 14 public RSS/Atom feeds listed in `manifest.json`:

- `https://lilianweng.github.io/index.xml`
- `https://www.interconnects.ai/feed`
- `https://magazine.sebastianraschka.com/feed`
- `https://huyenchip.com/feed.xml`
- `https://eugeneyan.com/rss/`
- `https://simonwillison.net/atom/everything/`
- `https://bair.berkeley.edu/blog/feed.xml`
- `https://deepmind.google/blog/rss.xml`
- `https://huggingface.co/blog/feed.xml`
- `https://ai.stanford.edu/blog/feed.xml`
- `https://openai.com/news/rss.xml`
- `https://blog.google/technology/ai/rss/`
- `https://engineering.fb.com/category/ml-applications/feed/`
- `https://developer.nvidia.com/blog/feed/`

These requests are made directly from your browser to each publisher's server. Each publisher's own privacy policy applies to those standard HTTP requests.

## Web Search Bar
When you submit a query in the New Tab topbar Web Search bar, the extension calls Chrome's native `chrome.search.query` API to send that query directly to your browser's configured default search engine. Queries are never logged, stored, or routed through any intermediary server, and the extension never modifies your default search settings.

## Local Storage
The extension uses Chrome's `chrome.storage.local` API solely to cache parsed feed entries (post titles, links, plain-text excerpts, source labels, publication timestamps, and per-feed error messages) and the last refresh timestamp on your device for 30 minutes so the New Tab dashboard, Side Panel, and toolbar popup open instantaneously, stay synchronized, and work offline. All category and trend classification runs purely on-device over those cached entries. The New Tab page also stores your selected layout view (`stream`, `category`, or `source`) in `localStorage`. No data is synced via `chrome.storage.sync` or sent anywhere else.

## Remote Code
The extension executes **zero remote code**. All HTML, CSS, JavaScript, and icon assets are bundled directly inside the extension package.

## Changes to This Policy
If future versions introduce any changes affecting privacy, this document will be updated in the public repository:
https://github.com/amir-h-rassafi/frontier-rss-reader/blob/main/PRIVACY.md

## Contact
For questions or concerns, please open an issue at:
https://github.com/amir-h-rassafi/frontier-rss-reader/issues

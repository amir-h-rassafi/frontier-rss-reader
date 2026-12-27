# Chrome Web Store Listing Kit

Use the ready-to-copy fields below in the [Chrome Web Store Developer Console](https://chrome.google.com/webstore/devconsole).

## Files to Upload
- **Extension package (ZIP):** `dist/frontier-ai-feed-reader-v<version>.zip` (currently `v1.3.0`; rebuild anytime with `./scripts/build-zip.sh`)
- **Store icon (`128x128` PNG, RGBA):** `icons/icon-128.png`
- **Screenshot 1 (`1280x800` PNG, RGB):** `store-assets/screenshot-1-showcase.png`
- **Screenshot 2 (`1280x800` PNG, RGB):** `store-assets/screenshot-2-filtering.png`
- **Small promo tile (`440x280` PNG, RGB):** `store-assets/promo-small-440x280.png`
- **Marquee promo tile (`1400x560` PNG, RGB):** `store-assets/promo-marquee-1400x560.png`

---

## Store Listing Copy

- **Title:** `Frontier AI Feed Reader`
- **Summary (99 / 132 chars):**
  `Zero-dependency RSS & Atom reader for 14 frontier AI blogs & labs — New Tab, Side Panel, and popup.`
- **Category:** `Productivity` (or `News & Weather`)
- **Language:** `English`
- **Homepage URL:** `https://github.com/amir-h-rassafi/frontier-rss-reader`
- **Support URL:** `https://github.com/amir-h-rassafi/frontier-rss-reader/issues`
- **Privacy Policy URL:** `https://github.com/amir-h-rassafi/frontier-rss-reader/blob/main/PRIVACY.md`

### Detailed Description
```text
Read the latest articles from 14 curated AI research labs and technical engineering blogs across a clean New Tab dashboard, Chrome Side Panel, and toolbar popup.

Frontier AI Feed Reader is a minimal, zero-dependency Chrome extension built with Manifest V3 and styled to match Chrome Refresh 2023 / Material Design 3 in both light and dark modes. Instead of checking multiple websites or signing up for a cloud aggregator, open a new tab, pin the Side Panel, or click the toolbar icon to browse recent posts sorted newest first.

What it does:
- Includes a built-in New Tab web search bar powered by Chrome's native Search API so you can search directly with your browser's configured default search engine from the top bar.
- Organizes posts into 9 clear, human-readable AI categories (Major Releases & Labs, Agent Harnesses, Robotics, Self-Improvement & RL, LLM Knowledge, Inference & Systems, Evals & Safety, Multimodal & Vision, and Essays & Notes) entirely on your device.
- Offers three New Tab layouts — Stream (chronological with 2-line readable summaries), By Category (2-column hairline desk grid), and By Source — plus a 3-story cross-source Spotlight and 4-week sparklines.
- Includes compact category filter chip bars and source dropdowns in both the Chrome Side Panel and toolbar popup, with live keyboard search ("/" to search, "Esc" to clear).
- Parses both RSS 2.0 and Atom feeds natively in your browser using DOMParser.
- Fetches feeds concurrently with automatic timeouts so one slow or unreachable site never blocks the rest, showing a subtle inline notice if any feed fails to load.
- Caches parsed entries locally in chrome.storage.local for 30 minutes and keeps all three views synchronized via onChanged, with a manual refresh button whenever you want fresh updates.
- Opens articles cleanly in a new tab.

Privacy:
No account, no analytics, no remote code, and no third-party backend servers. The extension connects directly to the 14 public RSS and Atom feeds configured in its manifest and stores cached entries strictly on your device. An OPML file is also included in the open-source repository if you want to import the same reading list into another reader.
```

---

## Privacy Practices Tab

### Single Purpose Description
```text
Fetches, parses, categorizes, caches, and displays the latest blog posts from 14 curated public AI research and engineering RSS/Atom feeds locally inside the New Tab dashboard, Chrome Side Panel, and toolbar popup.
```

### Permission Justifications

- **`storage`**
  ```text
  Used exclusively with chrome.storage.local to cache parsed RSS/Atom entries (titles, URLs, plain-text excerpts, source labels, timestamps, and per-feed fetch errors) locally for 30 minutes so the New Tab dashboard, Side Panel, and popup open immediately and stay synced offline.
  ```

- **`sidePanel`**
  ```text
  Allows users to open the reader inside Chrome's native Side Panel alongside any active webpage when clicking the Side Panel button in the toolbar popup.
  ```

- **`search`**
  ```text
  Used exclusively with chrome.search.query when the user submits a query in the New Tab page's search bar, delegating the search directly to the browser's configured default search engine without changing default search settings or routing queries through any third-party service.
  ```

- **`chrome_url_overrides.newtab`**
  ```text
  Displays the full-page editorial feed dashboard (Stream, By Category, and By Source views with local topic correlation) whenever the user opens a New Tab.
  ```

- **`host_permissions` (14 specific feed domains)**
  ```text
  Grants direct read-only fetch access solely to the 14 public RSS/Atom feed origins displayed across the New Tab dashboard, Side Panel, and toolbar popup: lilianweng.github.io, www.interconnects.ai, magazine.sebastianraschka.com, huyenchip.com, eugeneyan.com, simonwillison.net, bair.berkeley.edu, deepmind.google, huggingface.co, ai.stanford.edu, openai.com, blog.google, engineering.fb.com, and developer.nvidia.com. No content scripts are injected into any web page.
  ```

### Remote Code Declaration
- **Are you using remote code?** `No, I am not using Remote code`
  *(All HTML, CSS, JavaScript, and icons are bundled inside the extension package.)*

### Data Usage Certification
- **Do you collect or use any user data?** `None` — leave all data collection checkboxes **unchecked**.
- Check all three required Chrome Web Store Limited Use / privacy certification boxes confirming you do not sell or transfer data.

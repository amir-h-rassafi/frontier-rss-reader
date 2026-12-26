# Chrome Web Store Listing Kit

Use the ready-to-copy fields below in the [Chrome Web Store Developer Console](https://chrome.google.com/webstore/devconsole).

## Files to Upload
- **Extension package (ZIP):** `dist/frontier-ai-feed-reader-v1.1.0.zip` (rebuild anytime with `./scripts/build-zip.sh`)
- **Store icon (`128x128` PNG, RGBA):** `icons/icon-128.png`
- **Screenshot 1 (`1280x800` PNG, RGB):** `store-assets/screenshot-1-showcase.png`
- **Screenshot 2 (`1280x800` PNG, RGB):** `store-assets/screenshot-2-filtering.png`
- **Small promo tile (`440x280` PNG, RGB):** `store-assets/promo-small-440x280.png`
- **Marquee promo tile (`1400x560` PNG, RGB):** `store-assets/promo-marquee-1400x560.png`

---

## Store Listing Copy

- **Title:** `Frontier AI Feed Reader`
- **Summary (110 / 132 chars):**
  `Zero-dependency RSS & Atom reader for 10 frontier AI blogs — New Tab dashboard, Side Panel, and toolbar popup.`
- **Category:** `Productivity` (or `News & Weather`)
- **Language:** `English`
- **Homepage URL:** `https://github.com/amir-h-rassafi/frontier-rss-reader`
- **Support URL:** `https://github.com/amir-h-rassafi/frontier-rss-reader/issues`
- **Privacy Policy URL:** `https://github.com/amir-h-rassafi/frontier-rss-reader/blob/main/PRIVACY.md`

### Detailed Description
```text
Read the latest articles from 10 curated AI research labs and technical engineering blogs in one fast, distraction-free browser popup.

Frontier AI Feed Reader is a minimal, zero-dependency Chrome extension built with Manifest V3. Instead of checking multiple websites or signing up for a cloud aggregator, click the toolbar icon to browse recent posts sorted newest first.

What it does:
- Parses both RSS 2.0 and Atom feeds natively in your browser using DOMParser.
- Fetches feeds concurrently with automatic timeouts so one slow or unreachable site never blocks the rest, showing a subtle inline notice if any feed fails to load.
- Caches parsed entries locally in chrome.storage.local for 30 minutes so the popup opens immediately and keeps working offline, with a manual refresh button whenever you want fresh updates.
- Lets you filter posts by source or search titles live using keyboard shortcuts ("/" to search, "Esc" to clear).
- Adapts automatically to your system light or dark theme.
- Opens articles cleanly in a new tab.

Privacy:
No account, no analytics, no remote code, and no third-party backend servers. The extension connects directly to the 10 public RSS and Atom feeds configured in its manifest and stores cached entries strictly on your device. An OPML file is also included in the open-source repository if you want to import the same reading list into another reader.
```

---

## Privacy Practices Tab

### Single Purpose Description
```text
Fetches, parses, caches, and displays the latest blog posts from 10 curated public AI research and engineering RSS/Atom feeds inside a single browser toolbar popup.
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

- **`chrome_url_overrides.newtab`**
  ```text
  Displays the full-page editorial feed dashboard (Latest card grid and By Source view) whenever the user opens a New Tab.
  ```

- **`host_permissions` (10 specific feed domains)**
  ```text
  Grants direct read-only fetch access solely to the 10 public RSS/Atom feed origins displayed in the popup: lilianweng.github.io, www.interconnects.ai, magazine.sebastianraschka.com, huyenchip.com, eugeneyan.com, simonwillison.net, bair.berkeley.edu, deepmind.google, huggingface.co, and ai.stanford.edu. No content scripts are injected into any web page.
  ```

### Remote Code Declaration
- **Are you using remote code?** `No, I am not using Remote code`
  *(All HTML, CSS, JavaScript, and icons are bundled inside the extension package.)*

### Data Usage Certification
- **Do you collect or use any user data?** `None` — leave all data collection checkboxes **unchecked**.
- Check all three required Chrome Web Store Limited Use / privacy certification boxes confirming you do not sell or transfer data.

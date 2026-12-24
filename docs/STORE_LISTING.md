# Chrome Web Store Listing Kit

Use the ready-to-copy fields below in the [Chrome Web Store Developer Console](https://chrome.google.com/webstore/devconsole).

## Files to Upload
- **Extension package (ZIP):** `dist/frontier-ai-feed-reader-v1.0.0.zip` (rebuild anytime with `./scripts/build-zip.sh`)
- **Store icon (`128x128` PNG, RGBA):** `icons/icon-128.png`
- **Screenshot 1 (`1280x800` PNG, RGB):** `store-assets/screenshot-1-showcase.png`
- **Screenshot 2 (`1280x800` PNG, RGB):** `store-assets/screenshot-2-filtering.png`
- **Small promo tile (`440x280` PNG, RGB):** `store-assets/promo-small-440x280.png`
- **Marquee promo tile (`1400x560` PNG, RGB):** `store-assets/promo-marquee-1400x560.png`

---

## Store Listing Copy

- **Title:** `Frontier AI Feed Reader`
- **Summary (84 / 132 chars):**
  `Minimal, zero-dependency RSS & Atom reader for 10 frontier AI blogs and research labs.`
- **Category:** `Productivity` (or `News & Weather`)
- **Language:** `English`
- **Homepage URL:** `https://github.com/amir-h-rassafi/frontier-rss-reader`
- **Support URL:** `https://github.com/amir-h-rassafi/frontier-rss-reader/issues`
- **Privacy Policy URL:** `https://github.com/amir-h-rassafi/frontier-rss-reader/blob/main/PRIVACY.md`

### Detailed Description
```text
Stay on top of frontier AI research and engineering — in one fast, distraction-free popup.

Frontier AI Feed Reader is a minimal, zero-dependency Chrome extension (Manifest V3) that aggregates 10 leading AI research labs and technical blogs into a clean editorial reader with automatic light and dark themes.

CURATED SOURCES
• Lil'Log (Lilian Weng)
• Interconnects (Nathan Lambert)
• Ahead of AI (Sebastian Raschka)
• Chip Huyen
• Eugene Yan
• Simon Willison
• BAIR Blog (UC Berkeley)
• Google DeepMind
• Hugging Face Blog
• Stanford AI Lab (SAIL)

FEATURES
• Instant loading — caches parsed posts locally for 30 minutes with offline fallback
• Manual refresh — one click to fetch the latest posts concurrently across all 10 feeds
• Live title search — press "/" to jump into search and "Esc" to clear
• Source filtering — color-coded badges let you scan or focus on any single blog
• Resilient RSS 2.0 & Atom parser — built on native DOMParser and Promise.allSettled, with subtle inline warnings if any single feed is temporarily unavailable
• Modern AI Editorial design — crisp typography, skeleton loaders, and automatic light/dark mode via prefers-color-scheme
• OPML included — the open-source repository includes frontier-ai.opml for importing all 10 feeds into any RSS reader

PRIVATE & ZERO-DEPENDENCY
No accounts. No analytics. No remote code. No third-party servers. Requests go directly from your browser to the 10 public RSS/Atom feeds listed above, and cached entries stay strictly on your device.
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
  Used exclusively with chrome.storage.local to cache parsed RSS/Atom entries (titles, URLs, source labels, timestamps, and per-feed fetch errors) locally for 30 minutes so the popup opens immediately and preserves cached posts when offline.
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

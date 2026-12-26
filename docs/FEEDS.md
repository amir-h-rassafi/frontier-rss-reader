# Curated Frontier AI Feeds

All 10 feeds are fetched concurrently via `Promise.allSettled` with 10-second `AbortController` timeouts, parsed with native `DOMParser` (supporting both RSS 2.0 `<item>` and Atom `<entry>`), sanitized strictly to `http:` / `https:` URLs, and cached in `chrome.storage.local` for 30 minutes.

| Source | Author / Lab | Feed URL | Format | Badge Dot |
| :--- | :--- | :--- | :---: | :---: |
| **Lil'Log** | Lilian Weng | `https://lilianweng.github.io/index.xml` | RSS 2.0 | Violet |
| **Interconnects** | Nathan Lambert | `https://www.interconnects.ai/feed` | RSS 2.0 | Sky |
| **Ahead of AI** | Sebastian Raschka | `https://magazine.sebastianraschka.com/feed` | RSS 2.0 | Indigo |
| **Chip Huyen** | Chip Huyen | `https://huyenchip.com/feed.xml` | RSS 2.0 | Rose |
| **Eugene Yan** | Eugene Yan | `https://eugeneyan.com/rss/` | RSS 2.0 | Emerald |
| **Simon Willison** | Simon Willison | `https://simonwillison.net/atom/everything/` | Atom | Amber |
| **BAIR Blog** | UC Berkeley | `https://bair.berkeley.edu/blog/feed.xml` | RSS 2.0 | Blue |
| **Google DeepMind** | Google DeepMind | `https://deepmind.google/blog/rss.xml` | RSS 2.0 | Cyan |
| **Hugging Face** | Hugging Face Blog | `https://huggingface.co/blog/feed.xml` | RSS 2.0 | Yellow |
| **SAIL** | Stanford AI Lab | `https://ai.stanford.edu/blog/feed.xml` | RSS 2.0 | Red |

## Curated Categories

Posts are organized 100% locally in [`../feeds.js`](../feeds.js) using title-weighted keyword rules (no backend or LLM calls):

| Category | Description |
| :--- | :--- |
| **Agent Harnesses** | Agents, harnesses, tool use, MCP, coding agents & orchestration |
| **Robotics** | Embodied AI, manipulation, VLA models, sim-to-real & world models |
| **Self-Improvement & RL** | Self-improvement, RLHF/RLVR, reasoning, test-time scaling & reward learning |
| **LLM Knowledge** | Architectures, scaling laws, pre-training, RAG, memory & interpretability |
| **Inference & Systems** | Speed, quantization, GPUs, serving, caching & data systems |
| **Evals & Safety** | Benchmarks, evals, alignment, red-teaming, security & AI risk |
| **Multimodal & Vision** | Vision, video, audio, speech, diffusion & generative media |
| **Essays & Notes** | Industry commentary, release notes, essays & general reflections (fallback) |

See [`ARCHITECTURE.md`](ARCHITECTURE.md) for the exact scoring weights, 4-week sparkline buckets, and momentum badges.

## OPML Import

Want the exact same reading list in NetNewsWire, Feedly, Readwise Reader, Miniflux, or Inoreader? Import [`../frontier-ai.opml`](../frontier-ai.opml).

## Health Monitoring

Every Monday at 09:00 UTC, [`.github/workflows/check-feeds.yml`](../.github/workflows/check-feeds.yml) verifies HTTP 200 responses, valid XML, and non-empty `<item>`/`<entry>` entries for every feed above. Run it manually anytime:

```bash
python3 scripts/check-feeds.py
```

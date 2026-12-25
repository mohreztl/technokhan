# Mizfa Tools Technical Crawl, Speed & Backlink Archive — `technokhan.com` (2026-12-21)

- **Date:** 2026-12-21 (Monday / 1405-09-30)
- **Target Project:** `technokhan.com` (Project ID: `82f55683`)
- **Live Browser Execution Status (`2026-12-21` Scheduled Run):** **BLOCKED (`WEBVIEW_HUB_WINDOW_REQUIRED`)**
  - The `browser` subagent could not open `https://panel.mizfa.tools` during this scheduled run because `webview_browser` (`open` and `list-tabs`) returned: `conversation is not open in any Hub window; please open this conversation in a Hub window and try again`.
  - No Mizfa pages were loaded or modified in this live session (`visited_origins: none`), and no new live Re-Crawl (`خزش مجدد`) or live Speed/Backlink/Quota refresh could be executed.
- **Same-Day Archived Reference Data:** Recorded below from earlier `2026-12-21` Mizfa captures in `seo-reports/mizfa/2026-12-21-audit-summary.md` (`c3d181aa`), `seo-reports/mizfa/2026-12-21-post-deploy-verification.md` (`c1c11b8f`), and `seo-reports/mizfa/exports/2026-12-21-backlinks.xlsx`.

---

## 1. Site Crawl Delta (`c3d181aa` → `c1c11b8f` — Same-Day Archived)

| Metric | BEFORE (`c3d181aa`) | AFTER (`c1c11b8f`) | Delta |
|---|---:|---:|---:|
| **Health Score & Grade** | `86% (Grade B)` | **`90% (Grade A)`** | **`+4% (B → A)`** |
| **Errors (`خطا`)** | `336` | **`186`** | **`-150 (-44.6%)`** |
| **Warnings (`هشدار`)** | `1,750` | **`1,174`** | **`-576 (-32.9%)`** |
| **Notices (`اطلاعیه`)** | `1,691` | **`1,418`** | **`-273 (-16.1%)`** |

### Zeroed Issue Categories (`→ 0`)
- `5xx_error` (`1 → 0`)
- `duplicate_title` (`9 → 0`)
- `robots_is_multiple` (`3 → 0`)
- `multiple_h1` (`1 → 0`)
- `short_char_title` (`8 → 0`)
- `underscore_urls` (`3 → 0`)
- `dont_have_h1` (`5 → 0`)
- `dont_have_meta` (`1 → 0`)
- `schema_product_missing` (`3 → 0`)
- `long_char_title` (`292 → 0`)
- `long_px_title` (`301 → 0`)
- `long_char_meta` (`4 → 0`)
- `duplicate_meta` (`5 → 0`)
- `dont_have_h2` (`6 → 0`)
- `short_px_meta` (`1 → 0`)

### Remaining Crawl Issues & Notable Deltas
- `long_px_meta`: `391 → 140` (`-64.2%`)
- `title_not_using_in_text`: `247 → 131` (`-47.0%`)
- `short_px_title`: `12 → 1` (`-91.7%`)
- `dont_have_h3`: `49 → 36`
- `low_word`: `54 → 47`
- `4xx_error`: Baseline `c3d181aa` flagged `technokhan.com/_next/image` (HTTP `400`, referenced `5,757` times); post-crawl `c1c11b8f` also encountered 5 comma-joined 404 URLs from ISR `permanentRedirect()` dual `Location` headers, which were subsequently moved to `apps/web/next.config.js` `redirects()` (`HTTP 308`). **Pending live Mizfa re-crawl verification** once Hub window is available.

---

## 2. Speed Test Delta (Mizfa Lighthouse — Same-Day Archived)

> Note: Today (`2026-12-21`) is Monday; rotating Thursday Speed Tests and live verification of `/category/headphones` and `/category/powerbank` remain pending live browser access.

| URL | Device | Overall | Perf | Acc | BP | SEO | CLS | TBT | Non-Composited Animations |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| `/` | Desktop | `98% → 99%` | `98 → 99` | `97` | `100` | `100` | `0` | `110ms → 90ms` | Contrast & headings passed |
| `/` | Mobile | `99%` | `99 → 100` | `94` | `100` | `100` | `0` | `100ms → 60ms` | `0` |
| `/shop` | Desktop | `82% → 87%` | `74 → 81` | `97 → 100` | `100` | `100` | `0.221 → 0` | `340ms → 420ms` | `53 → 0` |
| `/shop` | Mobile | `98% → 100%` | `98 → 100` | `95 → 100` | `100` | `100` | `0` | `150ms → 70ms` | `0` |
| `/product/12130004` | Desktop | `82% → 98%` | `74 → 97` | `100` | `100` | `100` | `0.319 → 0` | `260ms → 140ms` | `1` |
| `/product/12130004` | Mobile | `99%` | `98` | `100` | `100` | `100` | `0` | `160ms` | `0` |
| `/category/cables-chargers` | Desktop | `91% → 92%` | `87 → 88` | `97 → 100` | `100` | `100` | `0` | `310ms → 280ms` | `53 → 0` |
| `/category/cables-chargers` | Mobile | `99%` | `99` | `95 → 100` | `100` | `100` | `0` | `100ms` | `0` |
| `/category/headphones` *(baseline `c3d181aa` only)* | Mobile / Desktop | `100%` / `92%` | `100` / `89` | `95` / `97` | — | `100` / `100` | `0` / `0` | `50ms` / `270ms` | `53` on Desktop (pre-deploy) |

---

## 3. Backlinks, Disavow & Plan Quotas (Same-Day Archived)

- **Backlinks (`2026-12-21-backlinks.xlsx`):** `34` backlinks / `34` referring domains (`100%` targeting `technokhan.com/`).
  - **Keep:** `dmhira.com` (`dmhira.com/portfolio/technokhan`).
  - **Disavow (`33` domains):** Saved in `seo-reports/disavow/technokhan-disavow-2026-12-21.txt` (negative-SEO PBN / casino / spam redirect domains). No live refresh possible in this run due to `WEBVIEW_HUB_WINDOW_REQUIRED`.
- **Mizfa Plan & Quotas (`2026-12-21-audit-summary.md`):**
  - Plan: طرح استاندارد (ماهانه) — **expires in 3 days**
  - Domains: `3 / 25` (`22` remaining)
  - Rank Tracker Keywords: `50 / 50` (`0` remaining — occupied by `drkamalhadi.com`, untouched)
  - Rank Tracker Competitors (`technokhan.com`): `10 / 10` (`0` remaining)
  - Keyword Planner: `14 / 300` (`286` remaining)
  - SERP Tool: `17 / 300` (`283` remaining)
  - Search Volume: `0 / 300` (`300` remaining)
  - Tracker Extension: `27 / 30` (`3` remaining)

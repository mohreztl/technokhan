# Mizfa Tools Technical Crawl, Speed & Backlink Archive — `technokhan.com` (2026-12-28)

- **Date:** 2026-12-28 (Monday / 1405-10-07)
- **Target Project:** `technokhan.com` (Project ID: `82f55683`; `drkamalhadi.com` and `ariyatechno.com` untouched)
- **Live Browser Execution Status (`2026-12-28` Scheduled Run):** **Blocked — Interactive Hub Window Required**
  - The built-in browser could not access `https://panel.mizfa.tools` during this scheduled run because the conversation is not open in an interactive Hub window.
  - No Mizfa pages were loaded, crawled, tested, or modified in this session.
  - **Monday Re-Crawl (`خزش مجدد`) Due:** Today (`2026-12-28`) is Monday and the latest archived crawl (`c1c11b8f`, `2026-12-21`) is now **7 days old (> 5 days)**. Triggering a fresh Site Re-Crawl (`خزش مجدد`), verifying live Backlink Analysis (`آنالیز بکلینک`), checking Thursday's pending Speed Tests, and verifying Plan Renewal / Quotas remain pending an interactive Hub window session.
- **Latest Archived Mizfa Reference Data:** Carried forward from `2026-12-21` captures in `seo-reports/mizfa/2026-12-21-audit-summary.md` (`c3d181aa`), `seo-reports/mizfa/2026-12-21-post-deploy-verification.md` (`c1c11b8f`), and `seo-reports/mizfa/exports/2026-12-21-backlinks.xlsx`.

---

## 1. Site Crawl Delta (`c3d181aa` → `c1c11b8f` — Latest Archived Baseline)

> Note: A fresh Monday Site Re-Crawl (`خزش مجدد`) was scheduled for `2026-12-28` (crawl `c1c11b8f` is 7 days old), but could not be triggered because Mizfa panel access requires an interactive Hub window.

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

### Remaining Crawl Issues & Notable Deltas (Pending Live Re-Crawl)
- `long_px_meta`: `391 → 140` (`-64.2%`)
- `title_not_using_in_text`: `247 → 131` (`-47.0%`)
- `short_px_title`: `12 → 1` (`-91.7%`)
- `dont_have_h3`: `49 → 36`
- `low_word`: `54 → 47` (`/compare`, `/track`, `/contact`, `/faq`, `/brands`, `/about`, `/privacy`, `/terms`, etc.)
- `4xx_error`: Baseline `c3d181aa` flagged `technokhan.com/_next/image` (HTTP `400`, referenced `5,757` times); post-crawl `c1c11b8f` encountered `5` comma-joined 404 URLs from ISR `permanentRedirect()` dual `Location` headers, which were subsequently moved to `apps/web/next.config.js` `redirects()` (`HTTP 308`). **Pending live Mizfa re-crawl verification** once Hub window access is available.
- Baseline (`c3d181aa`) high-count items to verify on next live crawl: `orphan_pages` (`238` in baseline), `heavy_html` (`368` in baseline), and `images_without_alt` (`1` on homepage in baseline).

---

## 2. Speed Test Delta (Mizfa Lighthouse — Latest Archived Baseline)

> Note: Today (`2026-12-28`) is Monday (Speed Tests run on Thursdays or upon key-page regression). However, because both `2026-12-24` (Thursday) and `2026-12-28` lacked interactive Hub window browser access, live tests for `/category/powerbank` and post-deploy `/category/headphones` remain pending alongside verification of all rotating URLs.

| URL | Device | Overall | Perf | Acc | BP | SEO | CLS | TBT | Non-Composited Animations / Notes |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| `/` | Desktop | `98% → 99%` | `98 → 99` | `97` | `100` | `100` | `0` | `110ms → 90ms` | Baseline LCP `0.8s`; contrast & headings passed |
| `/` | Mobile | `99%` | `99 → 100` | `94` | `100` | `100` | `0` | `100ms → 60ms` | Baseline LCP `0.3s`; `0` non-composited animations |
| `/shop` | Desktop | `82% → 87%` | `74 → 81` | `97 → 100` | `100` | `100` | `0.221 → 0` | `340ms → 420ms` | Baseline LCP `0.6s`; non-composited `53 → 0` |
| `/shop` | Mobile | `98% → 100%` | `98 → 100` | `95 → 100` | `100` | `100` | `0` | `150ms → 70ms` | Baseline LCP `0.5s`; `0` non-composited animations |
| `/product/12130004` | Desktop | `82% → 98%` | `74 → 97` | `100` | `100` | `100` | `0.319 → 0` | `260ms → 140ms` | Baseline LCP `0.6s`; `1` non-composited animation |
| `/product/12130004` | Mobile | `99%` | `98` | `100` | `100` | `100` | `0` | `160ms` | Baseline LCP `0.5s`; `0` non-composited animations |
| `/category/cables-chargers` | Desktop | `91% → 92%` | `87 → 88` | `97 → 100` | `100` | `100` | `0` | `310ms → 280ms` | Baseline LCP `0.5s`; non-composited `53 → 0` |
| `/category/cables-chargers` | Mobile | `99%` | `99` | `95 → 100` | `100` | `100` | `0` | `100ms` | Baseline LCP `0.6s`; `0` non-composited animations |
| `/category/headphones` *(baseline `c3d181aa` only)* | Mobile / Desktop | `100%` / `92%` | `100` / `89` | `95` / `97` | — | `100` / `100` | `0` / `0` | `50ms` / `270ms` | Baseline LCP `0.5s` / `0.6s`; `53` non-composited on Desktop (pre-deploy) |
| `/category/powerbank` | Mobile / Desktop | — | — | — | — | — | — | — | Pending first live test in Hub window |

---

## 3. Backlinks, Disavow & Plan Quotas (Latest Archived Baseline)

- **Backlinks (`2026-12-21-backlinks.xlsx`):** `34` backlinks / `34` referring domains (`100%` targeting `technokhan.com/`).
  - **Keep:** `dmhira.com` (`dmhira.com/portfolio/technokhan`).
  - **Disavow (`33` domains):** Saved in `seo-reports/disavow/technokhan-disavow-2026-12-21.txt` (negative-SEO PBN / casino / spam redirect domains). No live backlink refresh could be performed on `2026-12-28`, so no new disavow file was written today.
- **Mizfa Plan & Quotas (`2026-12-21-audit-summary.md`):**
  - Plan: طرح استاندارد (ماهانه) — reported **expires in 3 days** on `2026-12-21`, meaning **scheduled expiry fell on `2026-12-24` (4 days ago)** unless renewed; live verification required.
  - Domains: `3 / 25` (`22` remaining)
  - Rank Tracker Keywords: `50 / 50` (`0` remaining — occupied by `drkamalhadi.com`, untouched)
  - Rank Tracker Competitors (`technokhan.com`): `10 / 10` (`0` remaining)
  - Keyword Planner: `14 / 300` (`286` remaining)
  - SERP Tool: `17 / 300` (`283` remaining)
  - Search Volume: `0 / 300` (`300` remaining)
  - Tracker Extension: `27 / 30` (`3` remaining)

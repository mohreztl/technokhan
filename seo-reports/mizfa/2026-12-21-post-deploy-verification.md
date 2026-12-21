# Mizfa Tools Post-Deploy Verification Report — `technokhan.com`

- **Date:** 2026-12-21
- **Release Commits:** `f070865`, `4200d0b` (+ router-level slug redirect hardening)
- **Mizfa Crawl Comparison:** BEFORE `c3d181aa` → AFTER `c1c11b8f`

---

## 1. Site Crawl Score & Issue Reduction (BEFORE vs AFTER)

| Metric | BEFORE (`c3d181aa`) | AFTER (`c1c11b8f`) | Delta |
|---|---:|---:|---:|
| **Health Score & Grade** | `86% (Grade B)` | **`90% (Grade A)`** | **`+4% (B → A)`** |
| **Errors (`خطا`)** | `336` | **`186`** | **`-150 (-44.6%)`** |
| **Warnings (`هشدار`)** | `1,750` | **`1,174`** | **`-576 (-32.9%)`** |
| **Notices (`اطلاعیه`)** | `1,691` | **`1,418`** | **`-273 (-16.1%)`** |

### 15 Issue Categories Zeroed Completely (`→ 0`)
- `5xx_error`: `1 → 0`
- `duplicate_title`: `9 → 0`
- `robots_is_multiple`: `3 → 0`
- `multiple_h1`: `1 → 0`
- `short_char_title`: `8 → 0`
- `underscore_urls`: `3 → 0`
- `dont_have_h1`: `5 → 0`
- `dont_have_meta`: `1 → 0`
- `schema_product_missing`: `3 → 0`
- `long_char_title`: `292 → 0`
- `long_px_title`: `301 → 0`
- `long_char_meta`: `4 → 0`
- `duplicate_meta`: `5 → 0`
- `dont_have_h2`: `6 → 0`
- `short_px_meta`: `1 → 0`

### Major Reductions
- `long_px_meta`: `391 → 140` (`-64.2%`)
- `title_not_using_in_text`: `247 → 131` (`-47.0%`)
- `short_px_title`: `12 → 1` (`-91.7%`)
- `dont_have_h3`: `49 → 36`
- `low_word`: `54 → 47`

### Follow-Up Fix Applied After Re-Crawl
- Re-crawl uncovered a Next.js 16.3.5 ISR `X-Nextjs-Cache: MISS` quirk where `permanentRedirect()` inside `/product/[slug]` emitted two identical `Location:` headers on first hit, producing 5 comma-joined 404 URLs in Mizfa. All 7 normalized product slug redirects were promoted to `apps/web/next.config.js` `redirects()` so they return a single clean HTTP `308` header before ISR.

---

## 2. Speed & Core Web Vitals Jump (Mizfa Lighthouse — BEFORE vs AFTER)

| URL | Device | Overall | Perf | Acc | BP | SEO | CLS | TBT | Non-Composited Animations |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| `/` | Desktop | `98% → 99%` | `98 → 99` | `97` | `100` | `100` | `0` | `110ms → 90ms` | Contrast & headings passed |
| `/` | Mobile | `99%` | `99 → 100` | `94` | `100` | `100` | `0` | `100ms → 60ms` | `0` |
| `/shop` | Desktop | `82% → 87%` | `74 → 81` | **`97 → 100`** | `100` | `100` | **`0.221 → 0`** | `340ms → 420ms` | **`53 → 0`** |
| `/shop` | Mobile | **`98% → 100%`** | **`98 → 100`** | **`95 → 100`** | `100` | `100` | `0` | **`150ms → 70ms`** | **`0`** |
| `/product/12130004` | Desktop | **`82% → 98%`** | **`74 → 97`** | `100` | `100` | `100` | **`0.319 → 0`** | **`260ms → 140ms`** | `1` |
| `/product/12130004` | Mobile | `99%` | `98` | `100` | `100` | `100` | `0` | `160ms` | `0` |
| `/category/cables-chargers` | Desktop | `91% → 92%` | `87 → 88` | **`97 → 100`** | `100` | `100` | `0` | `310ms → 280ms` | **`53 → 0`** |
| `/category/cables-chargers` | Mobile | `99%` | `99` | **`95 → 100`** | `100` | `100` | `0` | `100ms` | **`0`** |

---

## 3. Published Content & Live Visual Verification
- **`/shop` & Top 5 Category Hubs** (`/category/cables-chargers`, `/category/phone-cables`, `/category/headphones`, `/category/airpods`, `/category/powerbank`): Live SERP-brief editorial sections, technical comparison tables, and FAQ accordions verified (`0` broken images, `0` failed network requests, single `H1` per page).
- **2 New Keyword-Gap Articles with Bespoke Studio Covers:**
  - `https://technokhan.com/blog/bluetooth-handsfree-buying-guide` (`/images/blog/bluetooth-handsfree-guide.jpg`)
  - `https://technokhan.com/blog/type-c-fast-cable-buying-guide` (`/images/blog/type-c-cable-guide.jpg`)
- **Automated Technical SEO Audit (`scripts/seo-audit.mjs`):** **`100/100`** (`seo-reports/technical/2026-12-21.md`).

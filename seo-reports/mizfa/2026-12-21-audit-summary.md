# Mizfa Tools Full SEO Audit & Setup Report — `technokhan.com`

- **Date:** 2026-12-21 (1405-09-30)
- **Domain:** `https://technokhan.com` (تکنو خان)
- **Mizfa Project ID:** `82f55683` | **Crawl ID:** `c3d181aa`
- **Account Plan:** طرح استاندارد (ماهانه) — expires in 3 days

---

## 1. Account Quotas & Rank Tracker Setup

| Resource | Used / Total | Remaining | Notes |
|---|---:|---:|---|
| Domains | `3 / 25` | `22` | Created `technokhan.com` without modifying other projects |
| Rank Tracker Keywords | `50 / 50` | `0` | All 50 slots currently occupied by another project (`drkamalhadi.com`, untouched) |
| Rank Tracker Competitors (`technokhan.com`) | `10 / 10` | `0` | Added: `janebi.com`, `kalatik.com`, `mobilekomak.com`, `technolife.ir`, `alldigitall.ir`, `dastresi.com`, `irananker.com`, `oricoiran.com`, `chargerasli.com`, `masterkala.com` |
| Keyword Planner | `14 / 300` | `286` | Executed 5 primary money keywords + gap research |
| SERP Tool | `17 / 300` | `283` | Extracted 5 full SERP & content briefs |
| Search Volume | `0 / 300` | `300` | — |
| Tracker Extension | `27 / 30` | `3` | — |

- **Rank Tracker Scheduling:** Weekly automatic updates enabled for `technokhan.com` (Tuesdays) + Manual update triggered.
- **Note for Account Owner:** Free up keyword slots on the plan (or upgrade plan) to import the prioritized 50 commercial Persian keywords for `technokhan.com` into Rank Tracker.

---

## 2. Site Crawl Baseline (`c3d181aa`)

- **Health Score:** `86%` (Grade B)
- **URLs Crawled:** `468` (`425` HTML pages: `424` 2xx, `1` 5xx; `100%` HTTPS)
- **Crawl Depth:** L0: `1` | L1: `57` | L2: `309` | L3: `54` | L4: `2` | L5: `1`

### Errors (`336`)
| Issue | Count | Affected URLs / Root Cause |
|---|---:|---|
| `4xx_error` | 1 | `technokhan.com/_next/image` (HTTP `400`, referenced `5,757` times via stripped query URLs or unblocked `/_next/image`) |
| `5xx_error` | 1 | `technokhan.com/blog/home` (HTTP `500` — leftover migrated WordPress page) |
| `duplicate_title` | 9 | 6 product pairs (`f1`/`f3`, `ca-846`/`mcdodo-563`, `20160052`/`20160053`) + 3 soft-404 product URLs (`pws08`, `pws12`, `kms-140`) |
| `robots_is_multiple` | 3 | Soft-404 product URLs (`pws08`, `pws12`, `kms-140`) |
| `short_char_title` | 8 | Leftover WordPress `/blog/*` pages (`/blog/sample-page`, `/blog/cart`, `/blog/checkout`, `/blog/my-account`, `/blog/shop`, `/blog/about-us`, `/blog/contact-us`, `/blog/wishlist`) |
| `short_px_title` | 12 | Same leftover WordPress pages + short static titles |
| `unused_title_words_in_body` | 247 | Title words not reflected in body text |
| `low_word` | 54 | `/compare`, `/track`, `/contact`, `/faq`, `/brands`, `/about`, `/privacy`, `/terms`, `/brand/og`, leftover `/blog/*`, soft-404 products |
| `images_without_alt` | 1 | 1 image on homepage missing `alt` |

### Warnings (`1,750`) & Notices (`1,691`)
- **High-impact Warnings:** Heavy HTML payload (`368`), Long meta title px (`301`) / char (`292`), Orphan pages (`238`), Unused H1 words (`148`), Short meta desc (`19`), Missing H1 (`5`: `/compare`, `/track`, 3 soft-404s), Duplicate meta (`5`: 3 soft-404s + `/blog/e1`, `/blog/e3` Lorem Ipsum), Missing Product schema (`3` soft-404s), Missing meta (`/blog/shop`), Multiple H1 (`1`: `/` has 2 H1 tags).
- **High-impact Notices:** Long meta desc px (`391`) / char (`4`), Missing H2 (`6`: `/shop`, `/compare`, `/faq`, 3 soft-404s), Underscore URLs (`3` product slugs), Canonical slash mismatch on `/` (`1`).

---

## 3. Speed Test Baseline (Iran Server / WIFI)

| URL | Mobile Overall (Perf/Acc/SEO) | Desktop Overall (Perf/Acc/SEO) | Key Bottlenecks |
|---|---:|---:|---|
| `https://technokhan.com/` | `99%` (`99/94/100`, LCP `0.3s`, CLS `0`, TBT `100ms`) | `98%` (`98/97/100`, LCP `0.8s`, CLS `0`, TBT `110ms`) | 1/47 img missing `alt`, desktop color contrast, long main-thread tasks |
| `https://technokhan.com/shop` | `98%` (`98/95/100`, LCP `0.5s`, CLS `0`, TBT `150ms`) | `82%` (`74/97/100`, LCP `0.6s`, **CLS `0.221`**, **TBT `340ms`**) | **CLS `0.221`**, **53 non-composited animations**, invalid ARIA, non-descending heading order |
| `https://technokhan.com/category/cables-chargers` | `99%` (`99/95/100`, LCP `0.6s`, CLS `0`, TBT `130ms`) | `91%` (`87/97/100`, LCP `0.5s`, CLS `0`, **TBT `310ms`**) | **53 non-composited animations**, long tasks, ARIA & heading order |
| `https://technokhan.com/category/headphones` | `100%` (`100/95/100`, LCP `0.5s`, CLS `0`, TBT `50ms`) | `92%` (`89/97/100`, LCP `0.6s`, CLS `0`, **TBT `270ms`**) | **53 non-composited animations**, invalid ARIA, heading order |
| `https://technokhan.com/product/12130004` | `99%` (`99/100/100`, LCP `0.5s`, CLS `0`, TBT `110ms`) | `82%` (`74/100/100`, LCP `0.6s`, **CLS `0.319`**, **TBT `260ms`**) | **CLS `0.319`**, TBT `260ms`, 1 non-composited animation |

---

## 4. Backlink Profile & Disavow Summary

- **Total:** `34` backlinks from `34` referring domains (`100%` targeting `technokhan.com/`).
- **Legitimate link (keep):** `dmhira.com` (`dmhira.com/portfolio/technokhan`, Iran, Persian).
- **Spam/PBN/Casino Redirect links (disavow):** **`33 / 34` domains (97%)** — primarily negative-SEO PBN anchors (`"High Quality Dofollow Backlinks DA 50 PA 40..."`).
- **Disavow File:** `seo-reports/disavow/technokhan-disavow-2026-12-21.txt` (ready to upload to Google Search Console Disavow Tool).
- **Raw Export:** `seo-reports/mizfa/exports/2026-12-21-backlinks.xlsx`.

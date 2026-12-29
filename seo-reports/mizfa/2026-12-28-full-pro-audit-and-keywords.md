# Mizfa Tools Pro Plan Full Audit, Keywords & Telemetry Archive — `technokhan.com`

- **Date:** 2026-12-28 (1405-10-07)
- **Domain:** `https://technokhan.com` (تکنو خان)
- **Mizfa Project ID:** `82f55683` | **Other projects untouched:** `drkamalhadi.com`, `ariyatechno.com`
- **Account Plan:** `طرح حرفه‌ای (ماهانه)` + `افزونه ردیاب کلمات` (renewed `1405-10-07`, valid until **`1405-11-07`**)

---

## 1. Plan & Quotas (Before → After)

| Resource | Total | Before | After | Remaining |
|---|---:|---:|---:|---:|
| Domains (`دامنه`) | 80 | 3 | 3 | **77** |
| Rank Tracker Keywords (`ردیاب کلمات`) | 200 | 50 | **115** (+65) | **85** |
| Rank Tracker Competitors (`technokhan.com`) | 25 | 10 | 10 | **15** |
| Site Crawl (`خزش سایت`) | Unlimited | — | Crawl `e74871c0` | **Unlimited** |
| Keyword Planner (`کیورد پلنر`) | 4,500/mo | 0 | 0 | **4,500** |
| SERP Tool (`ابزار SERP`) | 1,500 counter | 0 | **5** | **1,495** |
| Search Volume (`میزان جستجو`) | 4,500/mo | 0 | **2** | **4,498** |
| Backlink Monitoring (`ابزار بکلینک`) | 80 domains | 3 | 3 | **77** |
| Tracker Extension (`افزونه ردیاب`) | 30 | 1 | 1 | **29** |

---

## 2. Site Crawl Comparison (`c3d181aa` → `c1c11b8f` → `e74871c0`)

| Metric | Baseline `c3d181aa` (1405-09-30) | Post-Deploy `c1c11b8f` (1405-09-30) | Fresh Pro Crawl `e74871c0` (1405-10-07) |
|---|---:|---:|---:|
| **Health Score & Grade** | `86% (B)` | `90% (A)` | **`90% (A)`** |
| **URLs Crawled** | 468 (425 HTML) | — | **`489` (447 HTML, 100% HTTPS)** |
| **Status Breakdown** | 424×2xx, 1×5xx | — | **`442×2xx`, `5×3xx`, `0×4xx HTML`, `0×5xx`** |
| **Errors (`خطا`)** | 336 | 186 | **`177`** (`-47.3%` vs baseline) |
| **Warnings (`هشدار`)** | 1,750 | 1,174 | **`2,897`** (incl. `1,610` nofollow internal links) |
| **Notices (`اطلاعیه`)** | 1,691 | 1,418 | **`1,373`** (`-18.8%` vs baseline) |

### Crawl `e74871c0` Issue Breakdown
- **Errors (`177`):** Unused title words in body (`119`), `low_word` (`37`), `duplicate_title` (`9`), `robots_is_multiple` (`5`), short title px (`5`), `4xx_error` (`1`: `technokhan.com/_next/image` HTTP `400`, `5,555` references), `images_without_alt` (`1`). Zero `5xx_error` (`0`), zero `heavy_html` >2MB (`0`).
- **Warnings (`2,897`):** Nofollow internal links (`1,610`), large pages (`414`), `orphan_pages` (`253`), unused H1 words (`108`), short meta desc chars (`82`), missing H1 (`6`), duplicate meta desc (`5`).
- **Notices (`1,373`):** Internal links (`447`), unused H3 words (`430`), unused H2 words (`424`), JS (`35`), no H3 (`12`), no H2 (`6`), CSS (`6`), noindex (`5`), missing `ItemList` schema (`5`), canonical to other (`1`), image (`1`), `long_px_meta` (`1`, down from `391` → `140` → **`1`**!).
- **Crawl Depth:** L0=`1`, L1=`60`, L2=`309`, L3=`69`, L4=`2`, L5=`1`.

---

## 3. Speed Tests (`تست سرعت` — Iran Server / WIFI, `1405-10-07`)

| URL | Device | UUID | Overall | Perf | Acc | BP | SEO | Load | LCP | CLS | TBT | FCP | SI | Key Warnings |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `/` | Mobile | `fad19ed9` | **99%** | 99 | 97 | 100 | 100 | 4.1s | 0.5s | 0 | 120ms | 0.2s | 0.6s | 21 non-composited animations; 6 long tasks |
| `/` | Desktop | `e865f239` | **90%** | 85 | 100 | 100 | 100 | 5.0s | 0.9s | 0 | 320ms | 0.3s | 1.0s | 24 non-composited animations; 11 long tasks |
| `/shop` | Mobile | `f354ac44` | **87%** | 81 | 100 | 100 | 100 | 4.2s | 0.7s | 0 | 830ms | 0.2s | 1.0s | 12 long tasks (JS exec 1.6s, main-thread 3.3s) |
| `/shop` | Desktop | `e39ccd66` | **90%** | 86 | 100 | 100 | 100 | 5.2s | 0.7s | 0.007 | 330ms | 0.2s | 0.7s | 1 non-composited; 11 long tasks |
| `/category/cables-chargers` | Mobile | `5d7fed5b` | **84%** | 77 | 100 | 100 | 100 | 4.8s | 1.1s | 0 | 1,130ms | 0.2s | 1.4s | 12 long tasks (JS exec 1.8s, main-thread 3.8s) |
| `/category/cables-chargers` | Desktop | `a7eaf677` | **86%** | 81 | 100 | 100 | 92 | 5.2s | 0.7s | 0.007 | 420ms | 0.2s | 0.8s | Lighthouse transient `robots.txt` fetch warning |
| `/category/headphones` | Mobile | `0fde940b` | **97%** | 95 | 100 | 100 | 100 | 4.4s | 0.6s | 0 | 260ms | 0.2s | 0.8s | 8 long tasks; forced reflow |
| `/category/headphones` | Desktop | `27f8e46d` | **91%** | 87 | 100 | 100 | 100 | 5.2s | 0.7s | 0.008 | 300ms | 0.2s | 0.9s | 1 non-composited; 9 long tasks |
| `/category/powerbank` | Mobile | `07c00968` | **98%** | 97 | 100 | 100 | 100 | 4.3s | 0.7s | 0 | 210ms | 0.2s | 0.8s | 6 long tasks; root doc 250ms |
| `/category/powerbank` | Desktop | `f1f4da21` | **89%** | 84 | 100 | 100 | 100 | 5.3s | 0.7s | 0.007 | 350ms | 0.2s | 0.8s | 1 non-composited; 11 long tasks |
| `/product/12130004` | Mobile | `e055fad2` | **95%** | 93 | 100 | 96 | 100 | 4.1s | 0.7s | 0 | 300ms | 0.2s | 0.7s | 8 long tasks; JS exec 0.8s |
| `/product/12130004` | Desktop | `b5c8134c` | **89%** | 85 | 100 | 96 | 100 | 3.0s | 0.4s | 0 | 350ms | 0.2s | 0.5s | 1 non-composited; 9 long tasks |

---

## 4. Backlink Analysis (`آنالیز بکلینک`)

- **Total:** `34` backlinks across `34` referring domains (`0` new domains vs `2026-12-21`).
- **Active vs Lost:** `4` active (`12%`) | `30` lost (`88%`)
- **Follow vs Nofollow:** `30` follow (`88%`) | `4` nofollow (`12%`)
- **Authority:** Avg Moz DA `55` | Avg Ahrefs DR `7.2`
- **Actionable:**
  - **KEEP (`1`):** `dmhira.com` (`dmhira.com/portfolio/technokhan`, Iran, `fa`, SS `0`).
  - **DISAVOW (`33` — 97%):** Includes 3 currently **active** SS `60` spam domains (`onvaxs.com`, `seopxl-organic-boost-lab.shop`, `seopxl-ranking-boost-lab.shop`) plus 30 lost/redirected PBN/casino domains. Existing disavow file `seo-reports/disavow/technokhan-disavow-2026-12-21.txt` remains 100% current and ready for Google Search Console upload.

---

## 5. Rank Tracker Setup — `65` Keywords Registered (`85` Free Slots Remaining)

- **Competitors (`10/25`):** `janebi.com`, `kalatik.com`, `mobilekomak.com`, `technolife.ir`, `alldigitall.ir`, `dastresi.com`, `irananker.com`, `oricoiran.com`, `chargerasli.com`, `masterkala.com`.
- **Settings:** `کل ایران` | `فارسی` | Desktop | Auto-Update: **Weekly (`سه‌شنبه` / Tuesdays)** | Initial 24-hour ranking pull automatically queued by Mizfa.
- **Registered Keywords (`#1–#65`):**
  1. خرید شارژر فست شارژ (60/mo)
  2. خرید کابل شارژ تایپ سی (60/mo, KD 17)
  3. خرید هندزفری بلوتوثی (770/mo, KD 29)
  4. خرید پاور بانک (2,730/mo, KD 29)
  5. خرید ایرپاد (3,840/mo, KD 45)
  6. خرید لوازم جانبی موبایل (180/mo, KD 28)
  7. خرید شارژر آیفون ۲۰ وات (KD 14)
  8. خرید شارژر سامسونگ ۲۵ وات (60/mo)
  9. خرید شارژر سامسونگ ۴۵ وات (60/mo, KD 20)
  10. خرید کابل شارژ آیفون (60/mo, KD 20–25)
  11. خرید کابل دوسر تایپ سی (60/mo)
  12. قیمت هندزفری بلوتوثی (1,470/mo, KD 37)
  13. بهترین هندزفری بلوتوثی (1,470/mo, KD 37)
  14. خرید شارژر فندکی خودرو (KD 21)
  15. خرید چندراهی برق هوشمند (KD 19)
  16. خرید قاب گوشی آیفون (60/mo, KD 14)
  17. خرید قاب گوشی سامسونگ (60/mo, KD 14)
  18. خرید گلس محافظ صفحه گوشی
  19. خرید گلس محافظ لنز آیفون
  20. خرید باتری قلمی آلکالاین (60/mo)
  21. خرید باتری نیم قلمی آلکالاین
  22. خرید پاوربانک ۲۰۰۰۰ سامسونگ
  23. خرید شارژر سامسونگ ۱۵ وات
  24. خرید کابل شارژ سامسونگ نوت ۲۰
  25. خرید هندزفری سیمی سامسونگ (60/mo)
  26–50. خرید کیبورد گیمینگ، خرید کیبورد باسیم، خرید دسته بازی هیسکا، خرید چندراهی برق هیسکا، خرید شارژر فندکی آلیسون، خرید کابل شارژ الدینیو، خرید مبدل otg تایپ سی، خرید کابل hdmi هیسکا، خرید جاکارتی مگ سیف آیفون، خرید فندک شارژی تایپ سی، خرید هندزفری ترانیو، خرید کابل شارژ سلبریت، خرید ایرپاد پرو ۲، خرید شارژر تایپ سی سامسونگ، قیمت شارژر آیفون ۲۰ وات، قیمت شارژر سامسونگ ۴۵ وات، قیمت کابل تایپ سی سامسونگ، خرید شارژر فست شارژ اپل، خرید گلس اوجی، خرید هولدر موبایل خودرو، خرید فلش مموری ۶۴ گیگ سامسونگ، خرید کابل شارژ آیفون ۱۶، خرید بند آویز گردنی موبایل، بهترین پاوربانک فست شارژ، راهنمای خرید هندزفری بلوتوثی
  51–65. راهنمای خرید پاوربانک، بهترین شارژر فندکی فست شارژ، خرید هدفون بی سیم، خرید اسپیکر بلوتوثی، خرید محصولات هیسکا، خرید محصولات الدینیو، خرید محصولات اولتراسور، خرید محصولات مک دودو، خرید محصولات سلبریت، خرید شارژر اصلی اپل، خرید کابل تایپ سی ۶۰ وات اپل، خرید کابل usb به لایتنینگ، قیمت پاوربانک سامسونگ ۲۰۰۰۰، بهترین کابل تایپ سی، خرید عمده لوازم جانبی موبایل

- **Search Volume Top-25 Aggregate:** **`11,060`/month** (`~3.44K` est. Rank-1 clicks).

---

## 6. Keyword Gap Update (`کیورد گپ`)

- **Indexed Footprints:** `technokhan.com`: `0` | `janebi.com`: **`13.23K`** | `kalatik.com`: **`11.11K`** | `mobilekomak.com`: **`5.08K`**
- **Gap Opportunity Pool:** Missing (`فراموش شده`): **`931`** (`512` Commercial) | Unused (`استفاده نشده`): **`22,584`** (`17,005` Commercial)
- **Top Missing High-Volume Commercial Terms:** `کیبورد` (48,600, KD 55), `پاوربانک` (9,000, KD 47), `هدست` (7,920, KD 50), `شارژر آیفون` (5,760, KD 40), `هدفون بلوتوثی` (4,720, KD 42), `مونوپاد` (3,510, KD 50), `گلس گوشی` (3,120, KD 47), `هدفون jbl` (3,120, KD 44), `خرید پاور بانک` (2,730, KD 29), `اسمارت واچ` (2,560, KD 44), `کابل آیفون` (1,680, KD 33), `هدست بلوتوثی` (1,120, KD 40), `هندزفری بلوتوث` (720, KD 37), `هدفون بلوتوث` (560, KD 45), `تبدیل یو اس بی به تایپ سی` (300, KD 30), `راهنمای خرید پاور بانک` (180, KD 20).

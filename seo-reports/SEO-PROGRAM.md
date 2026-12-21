# برنامه جامع اتوماسیون سئو، لینک‌سازی و رشد ارگانیک تکنو خان (TechnoKhan 360° B2C SEO Program)

## ۱. مشخصات زیرساخت، فیدها و دارایی‌های سئو
- **دامنه اصلی فروشگاه**: `https://technokhan.com`
- **داشبورد مدیریت سئو و اتوماسیون**: `https://technokhan.com/admin/seo`
- **سرور API**: `https://technokhan.com/api/v1` (پروکسی داخلی Caddy به Fastify پورت `5000`)
- **شناسه Google Analytics 4**: `G-94034K8FHD` (Account: `420147857`, Property: `569434846`, Stream: `16537136256`)
- **دارایی Google Search Console**: `sc-domain:technokhan.com` (متصل به پراپرتی GA4)
- **پروژه Mizfa Tools (`panel.mizfa.tools`)**: دامنه `technokhan.com` (Project ID: `82f55683` · آپدیت هفتگی خودکار ردیاب کلمات سه‌شنبه‌ها · ۱۰ رقیب SERP ثبت‌شده: `janebi.com`, `kalatik.com`, `mobilekomak.com`, `technolife.ir`, `alldigitall.ir`, `dastresi.com`, `irananker.com`, `oricoiran.com`, `chargerasli.com`, `masterkala.com`)
- **کلید IndexNow**: `https://technokhan.com/94034k8fhd2026technokhanindexnow.txt`
- **نقشه‌های سایت**:
  - `https://technokhan.com/sitemap.xml` (شامل ۱۱ صفحه اصلی، ۲۰ دسته‌بندی استاندارد لاتین، ۳۵+ هاب برند، محصولات فعال و ۳۸+ مقاله مجله)
  - `https://technokhan.com/sitemap_index.xml` (سازگار با ساختار قدیمی وردپرس در Search Console)
- **فیدهای زنده مارکت‌پلیس، خبرخوان و هوش مصنوعی (GEO / AI Search)**:
  - ترب: `https://technokhan.com/torob.xml`
  - ایمالز: `https://technokhan.com/emalls.xml`
  - گوگل مرچنت (Free Listings): `https://technokhan.com/merchant-feed.xml`
  - فید RSS مجله (مجهز به Google WebSub Hub): `https://technokhan.com/blog/rss.xml`
  - نمایه‌ساز هوش مصنوعی (GEO / AEO): `https://technokhan.com/llms.txt` و `https://technokhan.com/llms-full.txt`

## ۲. معماری گراف لینک‌سازی داخلی (Multi-Hub Internal Linking Architecture)
- **صفحه اصلی (`/`)**: لینک مستقیم ۱ کلیکی به تمام ۲۰ دسته‌بندی استاندارد (`/category/*`)، ۱۴+ برند شاخص (`/brand/*`) و آخرین راهنماهای خرید مجله (`/blog/*`).
- **فوتر سراسری سایت (`Footer`)**: توزیع اعتبار دامنه به ۱۲ دسته‌بندی پرفروش و ۱۵ برند پرتعداد کاتالوگ (بدون هدررفت لینک روی مسیرهای `noindex` مانند `/design-system`).
- **صفحات دسته‌بندی (`/category/[slug]`)**: لینک‌سازی افقی به ۵ دسته‌بندی مکمل (`CATEGORY_CLUSTER_LINKS`) + برندهای فعال همان دسته + مقالات راهنمای خرید مرتبط + نمایش بصری سوالات متداول (`FAQPage`).
- **صفحات برند (`/brand/[slug]`)**: لینک‌سازی به دسته‌بندی‌های فعال همان برند + ۸ برند هم‌رده جایگزین + مقالات مرتبط + اسکیمای `CollectionPage` + `Brand` + `FAQPage`.
- **صفحات محصول (`/product/[slug]`)**: مسیر راهنمای کامل (`خانه > فروشگاه > دسته‌بندی > برند > محصول`) + نوار مسیرهای مرتبط دسته/برند/دسته‌های مکمل + جایگزین‌های موجود هنگام اتمام موجودی + اسکیمای کامل `Product` (`OfferShippingDetails` با `shippingRate` و `deliveryTime`، `MerchantReturnPolicy` و `PropertyValue`).
- **صفحات مقاله مجله (`/blog/[slug]`)**: نمایش بصری سوالات متداول (`<details>`) منطبق بر اسکیمای `FAQPage` + باکس دسته‌بندی‌ها و برندهای مرتبط + کارت محصولات موجود مرتبط.

## ۳. لایه‌های اتوماسیون سئو (بدون نیاز به کلید LLM خارجی)
1. **موتور سرور-ساید Fastify (`apps/api/src/services/seo/*` + همگام‌ساز سپیدار)**:
   - اجرای خودکار هر ۶ ساعت توسط زمان‌بند داخلی بک‌اند (`scheduler.ts`) + اجرای خودکار بلافاصله پس از سینک روزانه سپیدار در ساعت `04:00` بامداد.
   - استخراج هوشمند برند، کد مدل، توان (وات)، ظرفیت، نوع رابط، طول کابل و سازگاری دستگاه‌ها و تولید خودکار `seoTitle`، `seoDescription`، جدول مشخصات `PropertyValue` و فعال‌سازی پیش‌نویس‌های واجد تصویر (`seoScore >= 75`).
   - تولید و بروزرسانی خودکار راهنماهای خرید مجله (`/blog/buying-guide-*`) همراه با اسکیمای `FAQPage` و لینک‌سازی دوطرفه.
   - نگهبان ریدایرکت `301` (`SeoRedirect`)، ارسال دسته‌جمعی کل مسیرها (شامل `/category/*` و `/brand/*`) به `IndexNow`، پینگ آنی `WebSub` (`pubsubhubbub.appspot.com`) و پاک‌سازی کش ISR و کش حافظه فیدهای XML (`/api/revalidate`).
2. **اسکریپت‌های خط فرمان سئو (`scripts/`)**:
   - `node scripts/seo-audit.mjs` (و `--json`): ممیزی زنده سلامت تکنیکال، دلتای خودکار نسبت به اجرای قبل، تحلیل موجودی و برندهای فید ترب، ممیزی گراف لینک‌سازی داخلی، بررسی `/llms.txt` و ذخیره اسنپ‌شات در `seo-reports/technical/`.
   - `node scripts/seo-syndicate.mjs` (و `--dry-run` / `--json`): ارسال زنده تمام URLهای `/sitemap.xml` به روتر جهانی `IndexNow` و `Yandex` + پینگ زنده `WebSub` گوگل برای `/blog/rss.xml` و `/merchant-feed.xml` با ثبت لاگ در `seo-reports/offpage/syndication-log.json`.
   - `node scripts/publish-article.mjs --all --json` (یا `--file <path>` / `--latest`): انتشار خودکار و Idempotent مقالات `seo-reports/content/*.md` روی سایت زنده (`https://technokhan.com/blog/<slug>`) از طریق API ادمین (`.env.automation`) همراه با پاک‌سازی کش ISR، پینگ آنی `IndexNow` و `WebSub` و تایید وضعیت HTTP `200`.
3. **اتوماسیون‌های زمان‌بندی‌شده بومی Antigravity (یکپارچه‌شده با Mizfa Tools)**:
   - **`TechnoKhan Technical SEO Audit`** (`technokhan-seo-tech`): هر دوشنبه و پنجشنبه ساعت ۱۰:۰۰ صبح (`Asia/Tehran`)، اجرای هم‌زمان ممیزی تکنیکال زنده (`seo-audit.mjs`)، ارسال آنی URLهای جدید به `IndexNow` و `WebSub` (`seo-syndicate.mjs`) و عملیات سئو در `panel.mizfa.tools` شامل خزش سایت و خزش مجدد دوشنبه‌ها، تست سرعت موبایل/دسکتاپ صفحات کلیدی پنجشنبه‌ها، پایش بکلینک‌های اسپم و بروزرسانی خودکار فایل `Disavow` در `seo-reports/disavow/`، و ذخیره گزارش ترکیبی در `seo-reports/technical/YYYY-MM-DD.md` و `seo-reports/mizfa/`.
   - **`TechnoKhan Weekly SEO & Content Program`** (`technokhan-seo-content`): هر چهارشنبه ساعت ۱۰:۳۰ صبح (`Asia/Tehran` — دقیقاً فردای آپدیت خودکار سه‌شنبه ردیاب کلمات میزفا)، استخراج کامل داده‌های `panel.mizfa.tools` (ردیاب کلمات، رشدکرده‌ها و افت‌کرده‌ها، فرصت‌های صفحه ۲ رتبه‌های ۴ تا ۳۰، پر کردن خودکار ظرفیت خالی ردیاب، مقایسه ۱۰ رقیب SERP، دلتای خزش و سرعت CWV، پایش بکلینک/Disavow، کیورد گپ، کیورد پلنر و بریف SERP)، تولید گزارش جامع مدیریتی ۹‌بخشی در `seo-reports/weekly/YYYY-MM-DD.md`، بایگانی بریف هفته در `seo-reports/mizfa/`، نگارش ۱ مقاله ستونی ۱,۸۰۰+ کلمه‌ای بر اساس بریف SERP میزفا در `seo-reports/content/`، انتشار مستقیم و خودکار مقاله در وبسایت (`publish-article.mjs`) و آماده‌سازی بسته بازنشر Canonical در `seo-reports/offpage/`.

## ۴. استراتژی کلمات کلیدی هدف (خوشه‌های B2C خرده‌فروشی)
- **خوشه ۱ — شارژ و کابل اورجینال**: خرید شارژر فست شارژ سامسونگ و آیفون، خرید کابل تایپ سی و دوسر Type-C، خرید کابل شارژ آیفون کنفی، خرید شارژر فندکی خودرو و چندراهی برق USB دار.
- **خوشه ۲ — صوتی و مکالمه**: خرید هندزفری بلوتوثی و ایرپاد، خرید هدفون بی‌سیم نویزکنسلینگ، خرید هندزفری سیم‌دار تایپ سی و سوزنی، خرید اسپیکر بلوتوثی قابل حمل.
- **خوشه ۳ — انرژی همراه و باتری**: خرید پاوربانک فست شارژ ۱۰ و ۲۰ هزار میلی‌آمپر، خرید پاوربانک مگ‌سیف، خرید باتری قلمی و نیم‌قلم آلکالاین.
- **خوشه ۴ — گجت پوشیدنی، نگهدارنده و ذخیره‌سازی**: خرید ساعت هوشمند مکالمه‌دار، خرید هولدر موبایل خودرویی و رومیزی، خرید فلش مموری ۳۲ و ۶۴ گیگ USB 3.1 و کارت حافظه، خرید مبدل OTG و هاب تایپ سی.
- **خوشه ۵ — برندهای کلیدی و پرتعداد فروشگاه**: Samsung (57), LDNIO (56), Celebrat (29), Hiska (29), UltraSur (24), Earldom (22), ProOne (16), Mcdodo (15), Grand (14), Apple (9), Buku (9), Philips (9), SanDisk, Xiaomi, XO, Allison, HP, Haino Teko.

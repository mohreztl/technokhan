# برنامه جامع اتوماسیون سئو و رشد ارگانیک تکنو خان (TechnoKhan B2C SEO Program)

## ۱. مشخصات زیرساخت و دارایی‌ها
- **دامنه اصلی فروشگاه**: `https://technokhan.com`
- **داشبورد مدیریت سئو و اتوماسیون**: `https://technokhan.com/admin/seo`
- **سرور API**: `https://technokhan.com/api/v1` (پروکسی داخلی Caddy به Fastify پورت `5000`)
- **شناسه Google Analytics 4**: `G-94034K8FHD` (Account: `420147857`, Property: `569434846`, Stream: `16537136256`)
- **دارایی Google Search Console**: `sc-domain:technokhan.com` (متصل به پراپرتی GA4)
- **کلید IndexNow**: `https://technokhan.com/94034k8fhd2026technokhanindexnow.txt`
- **نقشه‌های سایت**:
  - `https://technokhan.com/sitemap.xml` (شامل صفحات اصلی، ۲۰ دسته‌بندی استاندارد لاتین، برندها، محصولات فعال و ۳۴+ مقاله مجله)
  - `https://technokhan.com/sitemap_index.xml` (سازگار با ساختار قدیمی وردپرس در Search Console)
- **فیدهای زنده مارکت‌پلیس و خبرخوان**:
  - ترب: `https://technokhan.com/torob.xml`
  - ایمالز: `https://technokhan.com/emalls.xml`
  - گوگل مرچنت: `https://technokhan.com/merchant-feed.xml`
  - فید RSS مجله: `https://technokhan.com/blog/rss.xml`

## ۲. لایه‌های اتوماسیون سئو (بدون نیاز به LLM خارجی)
1. **موتور سرور-ساید Fastify (`apps/api/src/services/seo/*` + همگام‌ساز سپیدار)**:
   - اجرای خودکار هر ۶ ساعت توسط زمان‌بند داخلی بک‌اند (`scheduler.ts`) + اجرای خودکار بلافاصله پس از سینک روزانه سپیدار در ساعت `04:00` بامداد (`/opt/ariya/scripts/sepidar-daily-sync.sh`).
   - استخراج هوشمند برند، کد مدل، توان (وات)، ظرفیت میلی‌آمپرساعت و گیگابایت، نوع رابط (`Type-C`, `Lightning`, `HDMI`, `AUX`, `USB 3.1`, `Bluetooth`)، طول کابل، جنس روکش و سازگاری دستگاه‌ها.
   - تولید خودکار `seoTitle`، `seoDescription`، توضیحات تخصصی چندپاراگرافی، جدول مشخصات فنی (`PropertyValue` در اسکیمای `Product`) و محافظت از عنوان و متا در برابر بازنویسی سپیدار.
   - فعال‌سازی خودکار پیش‌نویس‌های موجود سپیدار به‌شرط داشتن تصویر معتبر و عبور از چک‌لیست کیفیت سئو (`seoScore >= 75`).
   - تولید و بروزرسانی خودکار راهنماهای خرید داده‌محور مجله (`/blog/buying-guide-*`) همراه با اسکیمای `FAQPage` و لینک‌سازی داخلی دوطرفه با محصولات و دسته‌بندی‌ها.
   - نگهبان ریدایرکت `301` (`SeoRedirect`) هنگام تغییر اسلاگ + پشتیبانی کامل از مسیرهای قدیمی وردپرس/ووکامرس و ارسال آنی به `IndexNow` + پاک‌سازی کش ISR (`/api/revalidate`).
2. **اتوماسیون‌های زمان‌بندی‌شده بومی Antigravity**:
   - **`TechnoKhan Technical SEO Audit`** (`technokhan-seo-tech`): هر دوشنبه و پنجشنبه ساعت ۱۰:۰۰ صبح (`Asia/Tehran`)، ممیزی کامل سلامت تکنیکال، ریدایرکت‌های ۳۰۱/۳۰۸، نقشه‌های سایت، فیدهای ترب/ایمالز/مرچنت/RSS، تگ GA4، TTFB و اسکیماهای JSON-LD با اجرای `node scripts/seo-audit.mjs` و ذخیره گزارش در `seo-reports/technical/YYYY-MM-DD.md`.
   - **`TechnoKhan Weekly SEO & Content Program`** (`technokhan-seo-content`): هر چهارشنبه ساعت ۱۰:۳۰ صبح (`Asia/Tehran`)، تحلیل نتایج زنده گوگل (SERP) و شکاف رقبا در کلمات کلیدی خرده‌فروشی گجت و لوازم جانبی، تولید گزارش هفتگی رشد سئو در `seo-reports/weekly/YYYY-MM-DD.md` و نگارش ۱ مقاله جامع راهنمای خرید و مقایسه ۱۵۰۰+ کلمه‌ای در `seo-reports/content/YYYY-MM-DD-<english-slug>.md`.

## ۳. استراتژی کلمات کلیدی هدف (خوشه‌های B2C خرده‌فروشی)
- **خوشه ۱ — شارژ و کابل اورجینال**: خرید شارژر فست شارژ سامسونگ و آیفون، خرید کابل تایپ سی و دوسر Type-C، خرید کابل شارژ آیفون کنفی، خرید شارژر فندکی خودرو و چندراهی برق USB دار.
- **خوشه ۲ — صوتی و مکالمه**: خرید هندزفری بلوتوثی و ایرپاد، خرید هدفون بی‌سیم نویزکنسلینگ، خرید هندزفری سیم‌دار تایپ سی و سوزنی، خرید اسپیکر بلوتوثی قابل حمل.
- **خوشه ۳ — انرژی همراه و باتری**: خرید پاوربانک فست شارژ ۱۰ و ۲۰ هزار میلی‌آمپر، خرید پاوربانک مگ‌سیف، خرید باتری قلمی و نیم‌قلم آلکالاین.
- **خوشه ۴ — گجت پوشیدنی، نگهدارنده و ذخیره‌سازی**: خرید ساعت هوشمند مکالمه‌دار، خرید هولدر موبایل خودرویی و رومیزی، خرید فلش مموری ۳۲ و ۶۴ گیگ USB 3.1 و کارت حافظه، خرید مبدل OTG و هاب تایپ سی.
- **خوشه ۵ — برندهای کلیدی فروشگاه**: Samsung, Apple, Xiaomi, LDNIO, Earldom, Hiska, UltraSur, ProOne, Mcdodo, XO, Grand, Allison, SanDisk, Philips, HP, Buku, Haino Teko.

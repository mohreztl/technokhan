import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Sparkles } from 'lucide-react';

interface GuideTableRow {
  col1: string;
  col2: string;
  col3: string;
}

interface GuideSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

interface CategoryGuideContent {
  eyebrow: string;
  title: string;
  intro: string;
  sections: GuideSection[];
  tableTitle?: string;
  tableHeaders?: [string, string, string];
  tableRows?: GuideTableRow[];
  relatedLinks: Array<{ label: string; href: string }>;
}

const GUIDES: Record<string, CategoryGuideContent> = {
  shop: {
    eyebrow: 'راهنمای خرید لوازم جانبی موبایل',
    title: 'خرید لوازم جانبی موبایل و گجت اورجینال با قیمت روز در تکنو خان',
    intro:
      'انتخاب لوازم جانبی موبایل استاندارد نه تنها تجربه کاربری روزمره شما را ساده‌تر و سریع‌تر می‌کند، بلکه نقش مستقیمی در حفظ سلامت باتری، درگاه شارژ و عمر مفید گوشی دارد. در فروشگاه اینترنتی تکنو خان بیش از ۲۰ گروه کالایی تخصصی از برندهای معتبر جهانی با مشخصات فنی شفاف، بروزرسانی روزانه قیمت و ضمانت سلامت فیزیکی گردآوری شده است.',
    sections: [
      {
        heading: 'دسته‌بندی‌های ضروری لوازم جانبی موبایل در تکنو خان',
        paragraphs: [
          'برای انتخاب سریع‌تر، محصولات فروشگاه در گروه‌های دقیق دسته‌بندی شده‌اند تا بدون سردرگمی به کالای سازگار با گوشی سامسونگ، آیفون یا شیائومی خود برسید:',
        ],
        bullets: [
          'شارژر دیواری فست‌شارژ و آداپتور GaN (۲۰ وات آیفون، ۲۵ و ۴۵ وات سامسونگ، ۳۳ تا ۶۷ وات شیائومی و چندپورت رومیزی).',
          'کابل شارژ و انتقال دیتا (تایپ‌سی، دو سر Type-C با توان ۶۰ تا ۱۰۰ وات، لایتنینگ و میکرو با روکش کنفی یا سیلیکونی).',
          'هندزفری بلوتوثی، ایرپاد و هدفون با فناوری حذف نویز مکالمه (ENC) و حذف نویز فعال محیط (ANC).',
          'پاوربانک فست‌شارژ ۱۰۰۰۰ تا ۳۰۰۰۰ میلی‌آمپرساعت و مدل‌های مگ‌سیف مناسب سفر و استفاده روزانه.',
          'تجهیزات خودرو و میز کار شامل هولدر مگنتی و داشبوردی، شارژر فندکی PD، هاب تایپ‌سی، مبدل OTG و فلش مموری.',
        ],
      },
      {
        heading: 'معرفی برندهای معتبر موجود و نکات تشخیص کالای اصلی',
        paragraphs: [
          'در کنار لوازم جانبی اصلی برندهای سامسونگ، اپل، شیائومی، سن‌دیسک و فیلیپس، مجموعه‌ای منتخب از برندهای تخصصی و باکیفیت بازار ایران شامل الدینیو (LDNIO)، مک‌دودو (Mcdodo)، ارلدام (Earldom)، هیسکا (Hiska)، سلبریت (Celebrat)، اولتراسور (UltraSur)، پرووان (ProOne) و گرند در تکنو خان عرضه می‌شود.',
          'هنگام خرید آنلاین لوازم جانبی گوشی، همیشه به توان خروجی واقعی (وات و آمپر)، استاندارد پروتکل شارژ (Power Delivery / PPS / QC 3.0)، شماره مدل حک‌شده روی بسته‌بندی و مهلت بررسی سلامت کالا توجه کنید. در تکنو خان تمامی کالاهای موجود پیش از ارسال کنترل فیزیکی شده و با ۷ روز فرصت بازگشت به سراسر ایران ارسال می‌شوند.',
        ],
      },
    ],
    tableTitle: 'راهنمای سریع انتخاب بر اساس نیاز روزمره',
    tableHeaders: ['نیاز کاربری', 'پیشنهاد تخصصی تکنو خان', 'معیار کلیدی انتخاب'],
    tableRows: [
      { col1: 'شارژ ایمن گوشی‌های پرچمدار', col2: 'آداپتور ۲۵ تا ۴۵ وات PD/PPS + کابل دو سر تایپ‌سی', col3: 'پشتیبانی از PD 3.0 و تراشه محافظ حرارت' },
      { col1: 'مکالمه و موسیقی روزانه', col2: 'هندزفری بلوتوثی TWS یا گردنی با ENC/ANC', col3: 'بلوتوث ۵.۳، شارژدهی کیس و میکروفون شفاف' },
      { col1: 'سفر و نبود دسترسی به پریز', col2: 'پاوربانک ۱۰۰۰۰ یا ۲۰۰۰۰ فست‌شارژ ۲۰ تا ۶۵ وات', col3: 'ظرفیت واقعی سلول و خروجی Type-C PD' },
      { col1: 'استفاده در خودرو', col2: 'هولدر داشبوردی/مگنتی + شارژر فندکی دوپورت PD', col3: 'ثبات قفل در دست‌انداز و تثبیت ولتاژ ۱۲/۲۴V' },
    ],
    relatedLinks: [
      { label: 'خرید شارژر دیواری فست‌شارژ', href: '/category/cables-chargers' },
      { label: 'خرید کابل شارژ تایپ‌سی', href: '/category/phone-cables' },
      { label: 'خرید هندزفری و هدفون', href: '/category/headphones' },
      { label: 'خرید پاوربانک فست‌شارژ', href: '/category/powerbank' },
      { label: 'راهنمای جامع خرید لوازم جانبی موبایل', href: '/blog/mobile-accessories-buying-guide' },
    ],
  },

  'cables-chargers': {
    eyebrow: 'راهنمای تخصصی خرید شارژر فست شارژ',
    title: 'خرید شارژر فست شارژ اورجینال؛ نکات انتخاب توان، پروتکل و برند',
    intro:
      'شارژر دیواری مهم‌ترین قطعه در حفظ سلامت باتری گوشی و تبلت شماست. استفاده از آداپتور غیراستاندارد باعث افزایش دما، افت سلامت باتری (Battery Health) و حتی آسیب به آی‌سی شارژ می‌شود. در این صفحه می‌توانید انواع شارژر فست‌شارژ ۲۰ وات آیفون، ۲۵ و ۴۵ وات سامسونگ و آداپتورهای چندپورت GaN را بر اساس توان و برند مقایسه کنید.',
    sections: [
      {
        heading: 'انواع شارژر فست شارژ و استانداردهای PD، PPS و GaN',
        paragraphs: [
          'شناخت پروتکل شارژ سریع گوشی به شما کمک می‌کند دقیقاً همان آداپتوری را بخرید که بیشترین سرعت ایمن را بدون داغ شدن ارائه می‌دهد:',
        ],
        bullets: [
          'پروتکل USB Power Delivery (PD 3.0): استاندارد رسمی آیفون (۲۰ تا ۳۵ وات)، مک‌بوک و اکثر گوشی‌های مدرن برای شارژ ۰ تا ۵۰ درصد در حدود ۳۰ دقیقه.',
          'فناوری PPS (Programmable Power Supply): ضروری برای فعال شدن Super Fast Charging در گوشی‌های سامسونگ ۲۵ وات (EP-T2510) و ۴۵ وات (EP-T4511).',
          'فناوری GaN (نیترید گالیوم): نسل جدید آداپتورهای ۳۳ تا ۱۰۰ وات با ابعاد بسیار کوچک‌تر، راندمان بالاتر و تولید حرارت کمتر نسبت به شارژرهای سیلیکونی.',
          'شارژرهای چندپورت (USB-C + USB-A): ایده‌آل برای شارژ هم‌زمان گوشی، ساعت هوشمند و ایرپاد با تقسیم هوشمند توان.',
        ],
      },
      {
        heading: 'تشخیص شارژر اصلی و انتخاب برند مناسب',
        paragraphs: [
          'هنگام خرید شارژر اصلی سامسونگ، اپل یا شیائومی به وزن استاندارد آداپتور، کیفیت چاپ نوشته‌های مشخصات فنی روی بدنه، نداشتن صدای سوت هنگام شارژ و یکنواختی دمای بدنه دقت کنید. علاوه بر آداپتورهای اورجینال برند گوشی، مدل‌های برندهای معتبر الدینیو (LDNIO)، مک‌دودو (Mcdodo)، ارلدام (Earldom) و هیسکا نیز به مدار محافظت در برابر نوسان برق، اتصال کوتاه و دمای بالا مجهز هستند و ارزش خرید بالایی دارند.',
        ],
      },
    ],
    tableTitle: 'جدول انتخاب توان مناسب شارژر بر اساس دستگاه',
    tableHeaders: ['دستگاه هدف', 'توان پیشنهادی', 'پروتکل ضروری'],
    tableRows: [
      { col1: 'آیفون ۱۱ تا آیفون ۱۶ پرو مکس', col2: '۲۰ تا ۳۵ وات', col3: 'USB-C PD 3.0' },
      { col1: 'گوشی‌های سری A و S سامسونگ', col2: '۲۵ وات یا ۴۵ وات', col3: 'PD 3.0 + PPS (Super Fast)' },
      { col1: 'گوشی‌های شیائومی و پوکو', col2: '۳۳ وات یا ۶۷ وات', col3: 'QC 3.0 / Turbo Charge / PD' },
      { col1: 'لپ‌تاپ تایپ‌سی و استفاده چنددستگاهی', col2: '۶۵ وات تا ۱۰۰ وات', col3: 'GaN Multi-Port PD 3.0' },
    ],
    relatedLinks: [
      { label: 'خرید کابل شارژ تایپ‌سی فست‌شارژ', href: '/category/phone-cables' },
      { label: 'خرید شارژر فندکی خودرو', href: '/category/car-chargers' },
      { label: 'خرید چندراهی برق و هاب رومیزی', href: '/category/multi-chargers' },
      { label: 'بهترین شارژر سامسونگ؛ ۱۵، ۲۵ یا ۴۵ وات؟', href: '/blog/best-samsung-charger-15w-25w-or-45w' },
    ],
  },

  'phone-cables': {
    eyebrow: 'راهنمای خرید کابل شارژ تایپ سی و لایتنینگ',
    title: 'خرید کابل شارژ تایپ سی فست شارژ (USB-C)؛ تفاوت توان ۶۰ تا ۱۰۰ وات و دوام روکش',
    intro:
      'حتی اگر بهترین آداپتور فست‌شارژ دنیا را داشته باشید، یک کابل شارژ ضعیف با مغزی نازک سرعت شارژ را نصف می‌کند و موجب داغ شدن سوکت می‌شود. در این بخش مجموعه‌ای کامل از کابل‌های دو سر تایپ‌سی (C به C)، USB به Type-C، لایتنینگ آیفون و میکرو با توان واقعی از ۲۷ تا ۱۰۰ وات در دسترس شماست.',
    sections: [
      {
        heading: 'تفاوت کابل USB-A به تایپ‌سی با کابل دو سر تایپ‌سی (Type-C to Type-C)',
        paragraphs: [
          'بیشتر آداپتورهای مدرن ۲۵ وات سامسونگ، ۲۰ وات آیفون و شارژرهای GaN از خروجی USB-C استفاده می‌کنند. برای بهره‌گیری کامل از پروتکل Power Delivery و PPS، حتماً باید از کابل دو سر تایپ‌سی (برای گوشی‌های اندروید و آیفون ۱۵ به بعد) یا کابل Type-C به لایتنینگ (برای آیفون ۱۴ و قدیمی‌تر) استفاده کنید.',
        ],
        bullets: [
          'کابل ۶۰ وات (3A): مناسب تمامی گوشی‌های سامسونگ، شیائومی، آیفون ۱۵/۱۶ و تبلت‌ها.',
          'کابل ۱۰۰ وات (5A) با تراشه E-Marker: مناسب شارژ سریع ۴۵ و ۶۷ وات و شارژ لپ‌تاپ‌های تایپ‌سی بدون افت ولتاژ.',
          'روکش کنفی (Braided): بالاترین مقاومت در برابر گره‌خوردگی، کشیدگی و تا شدن روزانه.',
          'روکش سیلیکون مایع و TPE تقویت‌شده: انعطاف‌پذیری نرم با کانکتور تقویت‌شده در محل اتصال.',
        ],
      },
      {
        heading: 'نحوه تشخیص کابل شارژ تایپ‌سی اصلی و انتخاب طول مناسب',
        paragraphs: [
          'کابل اصلی تایپ‌سی دارای کانکتور یک‌تکه بدون درز، قفل محکم در پورت گوشی بدون لقی و مقاومت داخلی پایین است تا هنگام شارژ ۴۵ وات داغ نشود. برای استفاده کنار پاوربانک یا داخل خودرو طول ۱ تا ۱.۲ متر کم‌ترین افت ولتاژ و بهترین نظم را دارد و برای فاصله دورتر از پریز، مدل‌های استاندارد ۲ متری برندهای مک‌دودو، الدینیو، اولتراسور و گرند پیشنهاد می‌شوند.',
        ],
      },
    ],
    tableTitle: 'مقایسه سریع انواع کابل شارژ موبایل',
    tableHeaders: ['نوع کابل', 'حداکثر توان رایج', 'بهترین کاربرد'],
    tableRows: [
      { col1: 'دو سر تایپ‌سی (Type-C to C)', col2: '۶۰ وات / ۱۰۰ وات', col3: 'آداپتور PD، سامسونگ، شیائومی، آیفون ۱۵/۱۶، لپ‌تاپ' },
      { col1: 'تایپ‌سی به لایتنینگ (C to iOS)', col2: '۲۰ وات / ۲۷ وات / ۳۶ وات', col3: 'شارژ سریع PD برای آیفون ۸ تا ۱۴ پرو مکس' },
      { col1: 'USB-A به تایپ‌سی', col2: '۱۸ وات تا ۶۶ وات (3A–6A)', col3: 'شارژرهای USB-A، پاوربانک و پورت خودرو' },
      { col1: 'USB-A به لایتنینگ / میکرو', col2: '۱۲ تا ۱۸ وات (2.4A–3A)', col3: 'استفاده عمومی، اسپیکر، پاوربانک و گجت‌ها' },
    ],
    relatedLinks: [
      { label: 'خرید شارژر دیواری فست‌شارژ', href: '/category/cables-chargers' },
      { label: 'خرید مبدل OTG و هاب USB', href: '/category/adapters-hubs' },
      { label: 'راهنمای خرید کابل شارژ تایپ سی فست شارژ', href: '/blog/type-c-fast-cable-buying-guide' },
      { label: 'مقایسه برندهای LDNIO، Mcdodo و Earldom', href: '/blog/ldnio-mcdodo-earldom-charger-cable-guide' },
    ],
  },

  headphones: {
    eyebrow: 'راهنمای خرید هندزفری بلوتوثی و هدفون',
    title: 'خرید هندزفری بلوتوثی، هدفون و هدست اورجینال؛ انتخاب درست برای مکالمه و موسیقی',
    intro:
      'فرقی نمی‌کند به دنبال یک هندزفری بلوتوثی سبک برای مکالمه روزانه، هدفون روگوشی با بیس عمیق یا هندزفری گردنی برای ورزش و رانندگی باشید؛ شناخت تفاوت فناوری‌های حذف نویز (ANC و ENC)، نسخه بلوتوث و شارژدهی واقعی کمک می‌کند بهترین انتخاب را متناسب با بودجه‌تان انجام دهید.',
    sections: [
      {
        heading: 'انواع هندزفری و هدفون؛ کدام سبک مناسب استفاده شماست؟',
        paragraphs: [
          'ساختار ارگونومیک هر مدل تجربه کاملاً متفاوتی در استفاده طولانی‌مدت ایجاد می‌کند:',
        ],
        bullets: [
          'هندزفری بلوتوثی TWS و ایرپاد: کاملاً بی‌سیم همراه با کیس شارژ، مناسب استفاده روزمره، مکالمه و رفت‌وآمد شهری.',
          'هندزفری دورگردنی (Neckband): باتری پرظرفیت‌تر، نگهداری ایمن روی گردن هنگام ورزش و عدم نگرانی از افتادن گوشی‌ها.',
          'هدفون روگوشی (Over-Ear / On-Ear): درایورهای بزرگ‌تر ۴۰ میلی‌متری، تفکیک صدای بهتر و ایزولیشن طبیعی برای موسیقی و گیمینگ.',
          'هندزفری سیمی تایپ‌سی و جک ۳.۵ میلی‌متری: صفر تأخیر صدا، بی‌نیاز از شارژ و ایده‌آل برای مکالمه طولانی و بازی.',
        ],
      },
      {
        heading: 'تفاوت ANC و ENC و نکات کلیدی هنگام خرید هندزفری بلوتوثی',
        paragraphs: [
          'فناوری ANC (حذف نویز فعال) صدای مزاحم محیط مانند موتور خودرو و شلوغی مترو را برای گوش خود شما کاهش می‌دهد؛ در حالی که فناوری ENC (حذف نویز محیطی میکروفون) صدای باد و شلوغی اطراف را فیلتر می‌کند تا مخاطب پشت خط صدای شما را کاملاً شفاف بشنود.',
          'در کنار کیفیت صدا، نسخه بلوتوث ۵.۳ یا ۵.۴ برای اتصال پایدار و مصرف کمتر باتری، حالت تأخیر پایین (Game Mode) برای بازی و تماشای ویدیو، و استاندارد مقاومت در برابر تعریق (IPX4/IPX5) از مهم‌ترین معیارهای مقایسه در برندهای سلبریت، هیسکا، اولتراسور، انکر، شیائومی و پرووان هستند.',
        ],
      },
    ],
    tableTitle: 'مقایسه کاربردی انواع هندزفری و هدفون',
    tableHeaders: ['نوع محصول', 'نقطه قوت اصلی', 'مناسب چه کاربری؟'],
    tableRows: [
      { col1: 'ایرپاد و هندزفری TWS', col2: 'وزن سبک، کیس شارژ جیبی، ENC/ANC', col3: 'استفاده روزانه، مکالمه، مترو و کار اداری' },
      { col1: 'هندزفری دورگردنی بلوتوثی', col2: 'شارژدهی طولانی و ثبات بالا در حرکت', col3: 'ورزش، دویدن، رانندگی و مکالمه مداوم' },
      { col1: 'هدفون روگوشی بلوتوثی', col2: 'بیس عمیق، راحتی گوش و باتری ۳۰+ ساعته', col3: 'موسیقی حرفه‌ای، فیلم، کلاس آنلاین و گیمینگ' },
      { col1: 'هندزفری سیمی Type-C / AUX', col2: 'تأخیر صفر و بدون نیاز به شارژ', col3: 'گیمرهای موبایل و مکالمه بی‌وقفه' },
    ],
    relatedLinks: [
      { label: 'خرید ایرپاد و هندزفری TWS', href: '/category/airpods' },
      { label: 'خرید اسپیکر بلوتوثی و ساندبار', href: '/category/speakers' },
      { label: 'راهنمای جامع خرید هندزفری بلوتوثی و ایرپاد', href: '/blog/bluetooth-handsfree-buying-guide' },
      { label: 'مقایسه هندزفری و اسپیکر Celebrat، Hiska و UltraSur', href: '/blog/celebrat-hiska-ultrasur-earbuds-speakers-guide' },
    ],
  },

  airpods: {
    eyebrow: 'راهنمای خرید ایرپاد و هندزفری بلوتوثی TWS',
    title: 'خرید ایرپاد و هندزفری بلوتوثی TWS؛ راهنمای انتخاب مدل مناسب گوشی شما',
    intro:
      'ایرپادها و هندزفری‌های تمام بی‌سیم (TWS) به دلیل آزادی عمل، ابعاد جمع‌وجور کیس شارژ و کیفیت بالای میکروفون‌های مکالمه، محبوب‌ترین گجت صوتی کاربران موبایل هستند. در این بخش مدل‌های اقتصادی تا حرفه‌ای با قابلیت‌های ANC، ENC، نمایشگر دیجیتال شارژ کیس و اتصال فوری به اندروید و iOS لیست شده‌اند.',
    sections: [
      {
        heading: 'انتخاب بین طراحی سیلیکونی (In-Ear) و نیمه‌داخلی (Semi-In-Ear)',
        paragraphs: [
          'مدل‌های سری سیلیکونی مانند سری پرو، عایق صوتی بسیار بهتری ایجاد کرده و عملکرد ANC و بیس قوی‌تری ارائه می‌دهند؛ در مقابل مدل‌های بدون سری سیلیکونی فشار کمتری به کانال گوش وارد کرده و برای استفاده چندساعته و مکالمه‌های طولانی بسیار راحت‌ترند.',
        ],
        bullets: [
          'بررسی وجود ENC چندمیکروفونه برای مکالمه شفاف در خیابان و محیط‌های شلوغ.',
          'شارژدهی حداقل ۴ تا ۷ ساعت در هر بار شارژ و ۲۰ تا ۳۰ ساعت همراه با کیس.',
          'پشتیبانی از درگاه شارژ Type-C و شارژ سریع ۱۰ دقیقه‌ای کیس.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'خرید هدفون، هدست و هندزفری گردنی', href: '/category/headphones' },
      { label: 'خرید کاور و محافظ ایرپاد', href: '/category/phone-cases' },
      { label: 'راهنمای جامع خرید هندزفری بلوتوثی و ایرپاد', href: '/blog/bluetooth-handsfree-buying-guide' },
    ],
  },

  powerbank: {
    eyebrow: 'راهنمای خرید پاوربانک فست شارژ',
    title: 'خرید پاوربانک فست شارژ ۱۰۰۰۰، ۲۰۰۰۰ و ۳۰۰۰۰؛ راهنمای ظرفیت واقعی و توان خروجی',
    intro:
      'پاوربانک فست‌شارژ مطمئن‌ترین همراه برای روزهای شلوغ کاری، سفر و زمان قطعی برق است. مهم‌ترین نکته هنگام خرید پاوربانک، توجه به ظرفیت واقعی تبدیل‌شده (Rated Capacity)، توان خروجی پورت Type-C PD و وجود مدار محافظتی چندلایه جهت جلوگیری از آسیب به باتری گوشی است.',
    sections: [
      {
        heading: 'ظرفیت ۱۰۰۰۰، ۲۰۰۰۰ یا ۳۰۰۰۰ میلی‌آمپرساعت؛ کدام مناسب شماست؟',
        paragraphs: [
          'به دلیل تبدیل ولتاژ داخلی سلول‌های لیتیوم پلیمری (۳.۷ ولت) به ولتاژ خروجی ۵ تا ۲۰ ولت، ظرفیت واقعی تحویلی هر پاوربانک حدود ۶۰ تا ۶۵ درصد ظرفیت اسمی آن است:',
        ],
        bullets: [
          'پاوربانک ۱۰۰۰۰ میلی‌آمپرساعت: سبک و جیبی، مناسب ۱.۵ تا ۲ بار شارژ کامل گوشی در طول روز؛ بهترین گزینه برای حمل روزمره و مدل‌های مگ‌سیف.',
          'پاوربانک ۲۰۰۰۰ میلی‌آمپرساعت: پرفروش‌ترین ظرفیت بازار؛ تأمین حدود ۳ تا ۳.۵ بار شارژ کامل گوشی، ایده‌آل برای سفرهای ۲ تا ۳ روزه و استفاده مشترک.',
          'پاوربانک ۳۰۰۰۰ میلی‌آمپرساعت و بالاتر: مناسب سفرهای طولانی، کمپینگ و کاربران حرفه‌ای با چند دستگاه هم‌زمان.',
        ],
      },
      {
        heading: 'اهمیت توان خروجی ۲۰ تا ۶۵ وات، کابل سرخود و مگ‌سیف',
        paragraphs: [
          'اگر گوشی شما از فست‌شارژ پشتیبانی می‌کند، حتماً مدلی با خروجی حداقل ۲۰ وات PD یا ۲۲.۵ وات QC/SCP انتخاب کنید تا سرعت شارژ شما مشابه آداپتور دیواری باشد. مدل‌های دارای کابل سرخود Type-C و لایتنینگ نیاز به حمل سیم اضافه را برطرف می‌کنند و مدل‌های مگ‌سیف برای کاربران آیفون ۱۲ به بعد تجربه‌ای بی‌سیم و تمیز فراهم می‌سازند. همچنین توجه داشته باشید حداکثر ظرفیت مجاز حمل پاوربانک در کابین هواپیما معادل ۲۷۰۰۰ میلی‌آمپرساعت (۱۰۰ وات‌ساعت) است.',
        ],
      },
    ],
    tableTitle: 'مقایسه سریع ظرفیت و کاربرد پاوربانک فست شارژ',
    tableHeaders: ['ظرفیت اسمی', 'تعداد دفعات شارژ گوشی ۵۰۰۰mAh', 'مناسب برای'],
    tableRows: [
      { col1: '۵۰۰۰ تا ۱۰۰۰۰ میلی‌آمپرساعت', col2: '۱ تا ۱.۵ مرتبه', col3: 'استفاده روزانه، جیب کت، پاوربانک مگ‌سیف' },
      { col1: '۲۰۰۰۰ میلی‌آمپرساعت', col2: '۲.۵ تا ۳ مرتبه', col3: 'سفرهای کوتاه، دانشجویان و کاربران پرمصرف' },
      { col1: '۳۰۰۰۰ میلی‌آمپرساعت', col2: '۴ تا ۴.۵ مرتبه', col3: 'کمپینگ، سفر طولانی و شارژ چند گوشی هم‌زمان' },
    ],
    relatedLinks: [
      { label: 'خرید شارژر دیواری فست‌شارژ', href: '/category/cables-chargers' },
      { label: 'خرید کابل شارژ تایپ‌سی', href: '/category/phone-cables' },
      { label: 'بهترین پاوربانک کدام است؟ راهنمای کامل انتخاب', href: '/blog/which-is-the-best-power-bank' },
    ],
  },
};

export function CategorySeoGuide({ slug }: { slug: string }) {
  const guide = GUIDES[slug];
  if (!guide) return null;

  return (
    <section
      aria-labelledby={`seo-guide-${slug}`}
      className="container-custom pb-8"
    >
      <article className="rounded-3xl border border-border bg-card p-6 sm:p-8 lg:p-10">
        <div className="max-w-4xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/10 px-3 py-1 text-xs font-bold text-secondary">
            <Sparkles className="size-3.5" aria-hidden="true" />
            {guide.eyebrow}
          </span>
          <h2 id={`seo-guide-${slug}`} className="mt-3 text-xl font-black leading-snug text-foreground sm:text-2xl">
            {guide.title}
          </h2>
          <p className="mt-3 text-sm leading-8 text-muted-foreground sm:text-[15px]">
            {guide.intro}
          </p>
        </div>

        <div className="mt-7 grid gap-7 lg:grid-cols-2">
          {guide.sections.map((section) => (
            <div key={section.heading} className="space-y-3 rounded-2xl border border-border/70 bg-background p-5">
              <h3 className="text-base font-black text-foreground">{section.heading}</h3>
              {section.paragraphs.map((paragraph, index) => (
                <p key={index} className="text-sm leading-7 text-muted-foreground">
                  {paragraph}
                </p>
              ))}
              {section.bullets && section.bullets.length > 0 && (
                <ul className="space-y-2 pt-1">
                  {section.bullets.map((bullet) => (
                    <li key={bullet} className="flex items-start gap-2 text-xs leading-6 text-foreground/85 sm:text-sm">
                      <CheckCircle2 className="mt-1 size-4 shrink-0 text-secondary" aria-hidden="true" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>

        {guide.tableHeaders && guide.tableRows && guide.tableRows.length > 0 && (
          <div className="mt-7 overflow-x-auto overflow-y-hidden rounded-2xl border border-border touch-pan-x overscroll-x-contain">
            <table className="w-full min-w-[560px] text-sm">
              {guide.tableTitle && (
                <caption className="bg-muted/40 px-4 py-3 text-start text-sm font-black text-foreground">
                  {guide.tableTitle}
                </caption>
              )}
              <thead>
                <tr className="border-t border-border bg-muted/60 text-xs font-bold text-foreground">
                  <th scope="col" className="p-3.5 text-start">{guide.tableHeaders[0]}</th>
                  <th scope="col" className="p-3.5 text-start">{guide.tableHeaders[1]}</th>
                  <th scope="col" className="p-3.5 text-start">{guide.tableHeaders[2]}</th>
                </tr>
              </thead>
              <tbody>
                {guide.tableRows.map((row) => (
                  <tr key={row.col1} className="border-t border-border">
                    <td className="p-3.5 font-bold text-foreground">{row.col1}</td>
                    <td className="p-3.5 text-muted-foreground">{row.col2}</td>
                    <td className="p-3.5 text-muted-foreground">{row.col3}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {guide.relatedLinks.length > 0 && (
          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-border/70 pt-5">
            <span className="text-xs font-bold text-muted-foreground">مسیرهای پیشنهادی:</span>
            {guide.relatedLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-secondary/60 hover:text-secondary"
              >
                <span>{link.label}</span>
                <ArrowLeft className="size-3" aria-hidden="true" />
              </Link>
            ))}
          </div>
        )}
      </article>
    </section>
  );
}

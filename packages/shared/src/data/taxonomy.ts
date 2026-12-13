/**
 * Store taxonomy: the curated category tree and brand dictionary that the
 * storefront exposes, mapped onto the raw Sepidar/WordPress category names
 * stored on products. Raw names are matched after Persian normalization (plus
 * targeted keyword patterns for new Sepidar capacity/model sub-groups), so
 * Arabic ي/ك spellings and ZWNJ variants collapse onto canonical Latin URLs.
 */

export interface StoreCategory {
  /** Latin, URL- and SEO-friendly identifier. */
  slug: string;
  /** Persian display name. */
  name: string;
  /** Raw `Product.category` values (any spelling) that belong to this page. */
  match: string[];
  /** Legacy bundled-catalog category ids that also resolve here. */
  aliases?: string[];
  description: string;
  keywords: string[];
  /** Optional artwork reused from the bundled category media. */
  image?: string;
}

export interface StoreBrand {
  id: string;
  name: string;
  nameFa: string;
  aliases: string[];
  country: string;
  logo?: string;
}

/** Normalize Persian typography for clean display (Arabic Yeh/Kaf → Persian, collapse whitespace). */
export function cleanPersianText(value: string): string {
  return value
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ۀ/g, 'ه')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Normalize a raw category/brand string for matching (not for display). */
export function normalizeTaxonomyText(value: string): string {
  return cleanPersianText(value)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[\u200c\u200f\u200e]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export const STORE_CATEGORIES: StoreCategory[] = [
  {
    slug: 'cables-chargers',
    name: 'کابل و شارژر',
    match: [
      'کابل و شارژر',
      'شارژر دیواری',
      'شارژر دیواری برند شرکتی',
      'شارژر دیواری سامسونگ',
      'شارژر دیواری آیفون',
      'شارژر دیواری MI',
      'شارژر دیواری شیائومی',
      'آداپتور شارژ',
      'شارژر',
      'chargers',
    ],
    aliases: ['chargers'],
    description: 'شارژر دیواری، آداپتور شارژ سریع GaN/PD و کابل‌های اورجینال با توان واقعی و ایمنی کامل برای انواع گوشی‌ها.',
    keywords: ['خرید شارژر', 'کابل و شارژر', 'شارژر فست', 'شارژر سامسونگ', 'آداپتور آیفون'],
    image: '/images/categories/chargers.webp',
  },
  {
    slug: 'phone-cables',
    name: 'کابل گوشی',
    match: [
      'کابل گوشی',
      'کابل آیفون',
      'کابل تایپ سی',
      'کابل دوسر تایپ سی',
      'کابل میکرو',
      'کابل c.c',
      'کابل c.i',
      'کابل چندکاره',
      'سایر کابل ها',
      'cables',
    ],
    aliases: ['cables'],
    description: 'کابل تایپ‌سی، دوسر Type-C، لایتنینگ و میکرو با روکش مقاوم و پشتیبانی از شارژ سریع PD و انتقال داده.',
    keywords: ['کابل تایپ سی', 'کابل آیفون', 'کابل شارژ گوشی', 'کابل دوسر تایپ سی'],
    image: '/images/categories/cables.webp',
  },
  {
    slug: 'headphones',
    name: 'هدفون و هندزفری',
    match: [
      'هدفون و هندزفری',
      'هدفون و هندزفری بلوتوث',
      'هندزفری',
      'هدست و هدفون',
      'هدفون بی سیم',
      'هندزفری بلوتوثی',
      'هندزفری سیم‌دار سوکت سوزنی',
      'هندزفری سیم دار سوکت سوزنی',
      'هندزفری سیم دار تایپ سی',
      'هندزفری سیم‌دار تایپ سی',
      'هندزفری سیم دار لایتنینگ',
      'میکروفن',
      'میکروفون',
      'headphones',
    ],
    aliases: ['headphones'],
    description: 'هدفون و هندزفری سیمی، تایپ‌سی، لایتنینگ و بلوتوثی با صدای شفاف، میکروفون باکیفیت و نویزکنسلینگ.',
    keywords: ['خرید هندزفری', 'هدفون بلوتوثی', 'هندزفری سیم دار', 'هندزفری تایپ سی'],
    image: '/images/categories/headphones.webp',
  },
  {
    slug: 'airpods',
    name: 'ایرپاد و هندزفری TWS',
    match: ['ایرپاد'],
    description: 'ایرپاد و هندزفری‌های تمام‌بی‌سیم TWS با کیس شارژ، اتصال پایدار و میکروفون شفاف برای مکالمه و موسیقی.',
    keywords: ['خرید ایرپاد', 'هندزفری TWS', 'ایرپاد پرو', 'ایرپاد بلوتوثی'],
    image: '/images/categories/headphones.webp',
  },
  {
    slug: 'holders',
    name: 'هولدر و پایه نگهدارنده',
    match: [
      'هولدر',
      'پایه نگهدارنده',
      'پایه گوشی',
      'استند',
      'هولدر داشبوردی',
      'هولدر رومیزی',
      'هولدر دریچه کولری',
      'هولدر مگنتی',
      'هولدر لپ تاپ',
      'مونوپاد',
      'گیم بال',
      'لوازم خودرو',
      'آهن ربا',
    ],
    description: 'هولدر خودرویی، مگنتی، دریچه کولری، استند رومیزی و پایه لپ‌تاپ برای استفاده راحت و ایمن از دستگاه.',
    keywords: ['هولدر موبایل', 'پایه نگهدارنده گوشی', 'هولدر خودرو', 'استند رومیزی'],
  },
  {
    slug: 'speakers',
    name: 'اسپیکر بلوتوثی و رومیزی',
    match: ['اسپیکر', 'اسپیکر پرتابل', 'اسپیکر پارتی باکس', 'اسپیکر کامپیوتری'],
    description: 'اسپیکر پرتابل، پارتی‌باکس و دسکتاپ با صدای شفاف، بیس قدرتمند، باتری بادوام و بلوتوث پایدار.',
    keywords: ['خرید اسپیکر', 'اسپیکر بلوتوثی', 'اسپیکر پرتابل', 'پارتی باکس'],
  },
  {
    slug: 'phone-cases',
    name: 'قاب، کاور و محافظ لنز',
    match: [
      'قاب گوشی',
      'قاب آیفون',
      'قاب موبایل آیفون',
      'قاب موبایل آیفون (CASE IPHONE)',
      'قاب موبایل سامسونگ(CASE SAMSUNG)',
      'قاب ایرپاد(CASE AIRPOD)',
      'قاب موبایل',
      'کاور گوشی',
      'محافظ لنز آیفونی',
    ],
    description: 'قاب و کاور مقاوم مگ‌سیف، کاور ایرپاد و محافظ لنز دوربین برای آیفون و سامسونگ با طراحی دقیق.',
    keywords: ['قاب آیفون', 'کاور موبایل', 'قاب گوشی', 'قاب مگ سیف', 'کاور ایرپاد'],
  },
  {
    slug: 'screen-protector',
    name: 'گلس و محافظ صفحه',
    match: ['گلس سامسونگ', 'گلس آیفون', 'گلس شیائومی', 'گلس سوپر ایکس', 'گلس', 'محافظ صفحه'],
    description: 'گلس تمام‌چسب، سرامیکی و محافظ صفحه نشکن برای سامسونگ، آیفون و شیائومی با شفافیت بالا و نصب آسان.',
    keywords: ['گلس سامسونگ', 'گلس آیفون', 'گلس شیائومی', 'محافظ صفحه نمایش'],
  },
  {
    slug: 'smartwatch',
    name: 'ساعت هوشمند و بند',
    match: ['ساعت هوشمند', 'اسمارت واچ', 'بند ساعت XO 03A/03B/05A/05B', 'بند ساعت XO 01A/01B', 'wearables'],
    aliases: ['wearables'],
    description: 'ساعت هوشمند، مچ‌بند سلامت و بند ساعت با نمایشگر باکیفیت، مکالمه بلوتوثی، پایش سلامت و باتری بادوام.',
    keywords: ['خرید ساعت هوشمند', 'اسمارت واچ', 'مچ بند هوشمند', 'بند ساعت هوشمند'],
    image: '/images/categories/wearables.webp',
  },
  {
    slug: 'powerbank',
    name: 'پاوربانک و شارژر همراه',
    match: [
      'پاوربانک',
      'پاوربانک ۱۰ هزار میلی آمپر',
      'پاوربانک 10 هزار میلی آمپر',
      'پاوربانک ۲۰ هزار میلی آمپر',
      'پاوربانک 20 هزار میلی آمپر',
      'پاوربانک 30 هزار میلی آمپر',
      'پاوربانک 5000 میلی آکپر',
      'پاوربانک 5000 میلی آمپر',
      'پاروبانک ظرفیت بالا',
      'پاوربانک ظرفیت بالا',
      'powerbanks',
    ],
    aliases: ['powerbanks'],
    description: 'پاوربانک ۵۰۰۰ تا ۳۰٬۰۰۰ میلی‌آمپرساعت و مگ‌سیف با شارژ سریع PD و بدنه ایمن برای سفر و استفاده روزانه.',
    keywords: ['خرید پاوربانک', 'پاوربانک فست شارژ', 'پاوربانک ۲۰ هزار', 'پاوربانک مگ سیف'],
    image: '/images/categories/powerbanks.webp',
  },
  {
    slug: 'flash-memory',
    name: 'فلش مموری و کارت حافظه',
    match: [
      'فلش',
      'فلش 8 گیگ',
      'فلش 16 گیگ',
      'فلش 32 گیگ',
      'فلش 64 گیگ',
      'فلش 128 گیگ',
      'فلش 256 گیگ',
      'رم',
      'رم 8 گیگ',
      'رم 16 گیگ',
      'رم 32 گیگ',
      'رم 64 گیگ',
      'رم 128 گیگ',
      'رم 256 گیگ',
    ],
    description: 'فلش مموری USB 3.1 / USB 3.0 و کارت حافظه میکرو اس‌دی اورجینال در ظرفیت‌های ۸ تا ۲۵۶ گیگابایت با سرعت انتقال بالا.',
    keywords: ['خرید فلش مموری', 'فلش ۳۲ گیگ', 'فلش ۶۴ گیگ', 'کارت حافظه', 'رم موبایل'],
    image: '/images/categories/cables.webp',
  },
  {
    slug: 'car-chargers',
    name: 'شارژر فندکی خودرو',
    match: ['شارژر فندکی', 'فندکی شارژر'],
    description: 'شارژر فندکی دوپورت، تایپ‌سی PD و فست‌شارژ با مدار محافظت ولتاژ برای شارژ مطمئن گوشی در خودرو.',
    keywords: ['شارژر فندکی', 'شارژر خودرو', 'شارژر فست ماشین', 'فندکی PD'],
  },
  {
    slug: 'multi-chargers',
    name: 'چندراهی برق و شارژر رومیزی',
    match: ['شارژر چندراهی', 'چند راهی برق', 'چندراهی برق'],
    description: 'چندراهی برق محافظ‌دار و هاب شارژر رومیزی چندپورت USB/Type-C برای شارژ هم‌زمان چند دستگاه با ایمنی بالا.',
    keywords: ['شارژر چندراهی', 'چندراهی برق USB دار', 'محافظ برق', 'شارژر رومیزی'],
  },
  {
    slug: 'adapters-hubs',
    name: 'مبدل، هاب و دانگل',
    match: [
      'مبدل',
      'مبدل و رابط',
      'مبدل OTG',
      'مبدل بدون سیم',
      'مبدل سیم دار',
      'هاب',
      'دانگل',
      'دانگل بلوتوث',
      'دانگل WiFi',
      'دانگل HDMI',
      'دانگل وایرلس',
      'اندروید باکس',
    ],
    description: 'مبدل OTG تایپ‌سی و آیفون، هاب USB، دانگل بلوتوث/وای‌فای و رابط تصویر برای لپ‌تاپ، موبایل و تلویزیون.',
    keywords: ['مبدل تایپ سی', 'مبدل OTG', 'هاب USB', 'دانگل بلوتوث'],
    image: '/images/categories/cables.webp',
  },
  {
    slug: 'computer-accessories',
    name: 'لوازم جانبی کامپیوتر و لپ‌تاپ',
    match: [
      'محصولات کامپیوتری',
      'لوازم جانبی کامپیوتر',
      'موس بی سیم',
      'موس سیم دار',
      'موس',
      'کیبورد',
      'صفحه کلید سیم دار',
      'صفحه کلید بی سیم',
      'کابل شبکه',
      'کابل برق لپ تاپ',
    ],
    description: 'ماوس بی‌سیم و سیمی، کیبورد، کابل شبکه و تجهیزات جانبی کامپیوتر و لپ‌تاپ برای میز کار حرفه‌ای.',
    keywords: ['موس بی سیم', 'لوازم جانبی کامپیوتر', 'خرید کیبورد', 'کابل شبکه'],
    image: '/images/categories/gaming.webp',
  },
  {
    slug: 'aux-cables',
    name: 'کابل AUX و صدا',
    match: ['کابل aux', 'کابل ایوایکس', 'ایوایکس', 'aux'],
    description: 'کابل AUX کنفی و فنری با سوکت طلایی برای اتصال بدون نویز گوشی به سیستم صوتی خودرو و اسپیکر.',
    keywords: ['کابل aux', 'کابل ایوایکس', 'کابل صدا ماشین'],
  },
  {
    slug: 'hdmi-cables',
    name: 'کابل تصویر و HDMI',
    match: ['کابل HDMI', 'HDMI'],
    description: 'کابل HDMI نسخه 2.0 و 2.1 برای انتقال پایدار تصویر 4K و صدای دیجیتال به مانیتور، کنسول و تلویزیون.',
    keywords: ['کابل HDMI', 'کابل اچ دی ام آی', 'کابل HDMI 4K'],
  },
  {
    slug: 'batteries',
    name: 'باتری و شارژر باتری',
    match: [
      'باتری سکه ای',
      'باتری سکه‌ای',
      'باطری سکه ای',
      'باطری کارتی معمولی نیم قلم',
      'باطری کارتی معمولی قلم',
      'باطری آلکالاین نیم قلم',
      'باطری آلکالاین قلم',
      'باطری شیرینگ نیم قلم',
      'باطری شیرینگ قلم',
      'باطری 9 ولت کتابی',
      'باطری شارژی',
      'باطری سمعکی',
      'باطری ریموت',
      'باطری سایز متوسط C',
      'باطری سایز بزرگ D',
      'دستگاه شارژر باطری',
    ],
    description: 'انواع باتری قلمی و نیم‌قلم آلکالاین، باتری شارژی، سکه‌ای، کتابی، ریموت و شارژر باتری استاندارد.',
    keywords: ['خرید باتری قلمی', 'باتری آلکالاین', 'باتری نیم قلم', 'باتری شارژی', 'باتری سکه ای'],
  },
  {
    slug: 'gadgets',
    name: 'گجت‌های کاربردی و شخصی',
    match: [
      'گجت',
      'سایر گجت ها',
      'سایر گجت‌ها',
      'عمومی',
      'فر مو',
      'سشوار',
      'ریش تراش',
      'ماساژور',
      'پنکه',
      'چراغ مطالعه و اضطراری',
      'مخلوط کن و میکسر',
      'بطری',
      'لوازم کمپ',
      'تبلت،موبایل،سیمکارت',
      'سیمکارت',
      'کپسولی ها',
      'شاخک',
    ],
    description: 'گجت‌های کاربردی روزمره، چراغ مطالعه و اضطراری، پنکه رومیزی، ابزار سفر و لوازم برقی شخصی منتخب.',
    keywords: ['گجت کاربردی', 'لوازم جانبی دیجیتال', 'چراغ مطالعه شارژی', 'گجت رومیزی'],
  },
  {
    slug: 'gaming',
    name: 'گیمینگ و تجهیزات بازی',
    match: ['gaming', 'گیمینگ', 'دسته بازی', 'موس و صفحه کلید گیمینگ'],
    aliases: ['gaming'],
    description: 'دسته بازی، کیبورد و ماوس گیمینگ، هدست و اکسسوری‌های تخصصی برای گیمرها و ستاپ دسکتاپ.',
    keywords: ['لوازم گیمینگ', 'دسته بازی', 'کیبورد گیمینگ', 'موس گیمینگ'],
    image: '/images/categories/gaming.webp',
  },
];

export const STORE_BRANDS: StoreBrand[] = [
  { id: 'samsung', name: 'Samsung', nameFa: 'سامسونگ', aliases: ['samsung', 'سامسونگ'], country: 'کره جنوبی', logo: '/images/brands/samsung.webp' },
  { id: 'apple', name: 'Apple', nameFa: 'اپل', aliases: ['apple', 'اپل'], country: 'آمریکا', logo: '/images/brands/apple.webp' },
  { id: 'xiaomi', name: 'Xiaomi', nameFa: 'شیائومی', aliases: ['xiaomi', 'شیائومی', 'redmi', 'ردمی'], country: 'چین', logo: '/images/brands/xiaomi.webp' },
  { id: 'ldnio', name: 'LDNIO', nameFa: 'الدی‌انو', aliases: ['ldnio', 'ldinio', 'الدی انو', 'الدینو'], country: 'چین', logo: '/images/brands/ldnio.webp' },
  { id: 'earldom', name: 'Earldom', nameFa: 'ارلدام', aliases: ['earldom', 'ارلدام', 'ایردام'], country: 'چین', logo: '/images/brands/earldom.webp' },
  { id: 'hiska', name: 'Hiska', nameFa: 'هیسکا', aliases: ['hiska', 'هیسکا'], country: 'چین', logo: '/images/brands/hiska.webp' },
  { id: 'ultrasur', name: 'UltraSur', nameFa: 'اولترا سور', aliases: ['ultrasur', 'ultra sur', 'ultra-sur', 'التراسر', 'اولترا سور', 'اولتراسور'], country: 'چین', logo: '/images/brands/ultrasur.webp' },
  { id: 'proone', name: 'ProOne', nameFa: 'پرووان', aliases: ['proone', 'pro one', 'پرووان', 'پرو وان', 'پرروان'], country: 'چین', logo: '/images/brands/proone.webp' },
  { id: 'mcdodo', name: 'Mcdodo', nameFa: 'مک‌دودو', aliases: ['mcdodo', 'mc dodo', 'مک دودو', 'مک‌دودو'], country: 'چین', logo: '/images/brands/mcdodo.webp' },
  { id: 'usams', name: 'USAMS', nameFa: 'یوسمز', aliases: ['usams', 'یوسمز'], country: 'چین', logo: '/images/brands/usams.webp' },
  { id: 'xo', name: 'XO', nameFa: 'ایکس‌او', aliases: ['xo', 'ایکس او'], country: 'چین', logo: '/images/brands/xo.webp' },
  { id: 'celebrat', name: 'Celebrat', nameFa: 'سلبرات', aliases: ['celebrat', 'celebrate', 'سلبرات'], country: 'چین', logo: '/images/brands/celebrat.webp' },
  { id: 'welot', name: 'Welot', nameFa: 'ولوت', aliases: ['welot', 'ولوت'], country: 'چین', logo: '/images/brands/welot.webp' },
  { id: 'remax', name: 'Remax', nameFa: 'ریمکس', aliases: ['remax', 'ریمکس'], country: 'چین', logo: '/images/brands/remax.webp' },
  { id: 'tsco', name: 'TSCO', nameFa: 'تسکو', aliases: ['tsco', 'تسکو'], country: 'ایران', logo: '/images/brands/tsco.webp' },
  { id: 'grand', name: 'Grand', nameFa: 'گرند', aliases: ['grand', 'گرند اسکای', 'گرند'], country: 'چین', logo: '/images/brands/grand.webp' },
  { id: 'philips', name: 'Philips', nameFa: 'فیلیپس', aliases: ['philips', 'فیلیپس'], country: 'هلند', logo: '/images/brands/philips.webp' },
  { id: 'sandisk', name: 'SanDisk', nameFa: 'سن‌دیسک', aliases: ['sandisk', 'سندیسک', 'سن دیسک'], country: 'آمریکا', logo: '/images/brands/sandisk.webp' },
  { id: 'hp', name: 'HP', nameFa: 'اچ‌پی', aliases: ['hp', 'اچ پی'], country: 'آمریکا', logo: '/images/brands/hp.webp' },
  { id: 'allison', name: 'Allison', nameFa: 'آلیسون', aliases: ['allison', 'آلیسون', 'الیسون'], country: 'چین', logo: '/images/brands/allison.webp' },
  { id: 'buku', name: 'Buku', nameFa: 'بوکو', aliases: ['buku', 'بوکو'], country: 'چین', logo: '/images/brands/buku.webp' },
  { id: 'hainoteko', name: 'Haino Teko', nameFa: 'هاینو تکو', aliases: ['haino teko', 'hainoteko', 'هاینو تکو', 'هاینوتکو'], country: 'آلمان', logo: '/images/brands/hainoteko.webp' },
  { id: 'yisson', name: 'Yison', nameFa: 'وایسون', aliases: ['yisson', 'yison', 'وایسون', 'یسون'], country: 'چین', logo: '/images/brands/yisson.webp' },
  { id: 'hadron', name: 'Hadron', nameFa: 'هادرون', aliases: ['hadron', 'هادرون'], country: 'ایران', logo: '/images/brands/hadron.webp' },
  { id: 'matcher', name: 'Matcher', nameFa: 'مچر', aliases: ['matcher', 'macher', 'مچر'], country: 'چین', logo: '/images/brands/matcher.webp' },
  { id: 'ako', name: 'AKO', nameFa: 'آکو', aliases: ['ako', 'آکو'], country: 'چین', logo: '/images/brands/ako.webp' },
  { id: 'icen', name: 'Icen', nameFa: 'آیسن', aliases: ['icen', 'آیسن'], country: 'چین', logo: '/images/brands/icen.webp' },
  { id: 'ofyi', name: 'OFYI', nameFa: 'اوفای', aliases: ['ofyi', 'اوفای'], country: 'چین', logo: '/images/brands/ofyi.webp' },
  { id: 'king', name: 'KING', nameFa: 'کینگ‌استار', aliases: ['king', 'kingstar', 'کینگ', 'کینگ استار'], country: 'چین', logo: '/images/brands/king.webp' },
  { id: 'yoshita', name: 'YOSHITA', nameFa: 'یوشیتا', aliases: ['yoshita', 'یوشیتا'], country: 'چین', logo: '/images/brands/yoshita.webp' },
  { id: 'kimiso', name: 'KIMISO', nameFa: 'کیمیسو', aliases: ['kimiso', 'کیمیسو'], country: 'چین', logo: '/images/brands/kimiso.webp' },
  { id: 'anker', name: 'Anker', nameFa: 'انکر', aliases: ['anker', 'انکر'], country: 'چین', logo: '/images/brands/anker.webp' },
  { id: 'baseus', name: 'Baseus', nameFa: 'باسئوس', aliases: ['baseus', 'باسئوس', 'بیسوس'], country: 'چین', logo: '/images/brands/baseus.webp' },
  { id: 'greenlion', name: 'Green Lion', nameFa: 'گرین لاین', aliases: ['green lion', 'greenlion', 'گرین لاین', 'گرین لایون'], country: 'کانادا', logo: '/images/brands/greenlion.webp' },
  { id: 'joyroom', name: 'Joyroom', nameFa: 'جوی‌روم', aliases: ['joyroom', 'جوی روم'], country: 'چین', logo: '/images/brands/joyroom.webp' },
  { id: 'porodo', name: 'Porodo', nameFa: 'پرودو', aliases: ['porodo', 'پرودو'], country: 'چین', logo: '/images/brands/porodo.webp' },
  { id: 'koluman', name: 'Koluman', nameFa: 'کولومن', aliases: ['koluman', 'klumin', 'کولومن'], country: 'ایران', logo: '/images/brands/koluman.webp' },
  { id: 'hoco', name: 'Hoco', nameFa: 'هوکو', aliases: ['hoco', 'هوکو'], country: 'چین', logo: '/images/brands/hoco.webp' },
  { id: 'borofone', name: 'Borofone', nameFa: 'بروفون', aliases: ['borofone', 'بروفون'], country: 'چین', logo: '/images/brands/borofone.webp' },
  { id: 'jbl', name: 'JBL', nameFa: 'جی‌بی‌ال', aliases: ['jbl', 'جی بی ال'], country: 'آمریکا', logo: '/images/brands/jbl.webp' },
  { id: 'sony', name: 'Sony', nameFa: 'سونی', aliases: ['sony', 'سونی'], country: 'ژاپن', logo: '/images/brands/sony.webp' },
  { id: 'adata', name: 'ADATA', nameFa: 'ای‌دیتا', aliases: ['adata', 'ای دیتا'], country: 'تایوان', logo: '/images/brands/adata.webp' },
  { id: 'kingston', name: 'Kingston', nameFa: 'کینگستون', aliases: ['kingston', 'کینگستون'], country: 'آمریکا', logo: '/images/brands/kingston.webp' },
  { id: 'siliconpower', name: 'Silicon Power', nameFa: 'سیلیکون پاور', aliases: ['silicon power', 'سیلیکون پاور'], country: 'تایوان', logo: '/images/brands/siliconpower.webp' },
  { id: 'yesido', name: 'Yesido', nameFa: 'یسیدو', aliases: ['yesido', 'یسیدو'], country: 'چین', logo: '/images/brands/yesido.webp' },
  { id: 'havit', name: 'Havit', nameFa: 'هویت', aliases: ['havit', 'هویت'], country: 'چین', logo: '/images/brands/havit.webp' },
  { id: 'toocki', name: 'Toocki', nameFa: 'توکی', aliases: ['toocki', 'توکی'], country: 'چین', logo: '/images/brands/toocki.webp' },
  { id: 'maxell', name: 'Maxell', nameFa: 'مکسل', aliases: ['maxell', 'مکسل'], country: 'ژاپن', logo: '/images/brands/maxell.webp' },
  { id: 'huawei', name: 'Huawei', nameFa: 'هواوی', aliases: ['huawei', 'هواوی'], country: 'چین', logo: '/images/brands/huawei.webp' },
  { id: 'pioneer', name: 'Pioneer', nameFa: 'پایونیر', aliases: ['pioneer', 'پایونیر'], country: 'ژاپن', logo: '/images/brands/pioneer.webp' },
  { id: 'trust', name: 'Trust', nameFa: 'تراست', aliases: ['trust', 'تراست'], country: 'هلند', logo: '/images/brands/trust.webp' },
  { id: 'moxom', name: 'Moxom', nameFa: 'موکسوم', aliases: ['moxom', 'موکسوم'], country: 'چین', logo: '/images/brands/moxom.webp' },
  { id: 'mietubl', name: 'Mietubl', nameFa: 'میتوبل', aliases: ['mietubl', 'میتوبل'], country: 'چین', logo: '/images/brands/mietubl.webp' },
  { id: 'foxconn', name: 'Foxconn', nameFa: 'فاکسکان', aliases: ['foxconn', 'فاکسکان'], country: 'تایوان', logo: '/images/brands/foxconn.webp' },
];

// ---------------------------------------------------------------------------
// lookups
// ---------------------------------------------------------------------------

const categoryBySlug = new Map<string, StoreCategory>();
const categoryByMatch = new Map<string, StoreCategory>();
for (const category of STORE_CATEGORIES) {
  categoryBySlug.set(category.slug, category);
  for (const alias of category.aliases ?? []) categoryBySlug.set(alias, category);
  for (const raw of category.match) categoryByMatch.set(normalizeTaxonomyText(raw), category);
}

/**
 * Pattern rules for newly introduced Sepidar sub-categories (e.g. "فلش 512 گيگ" or
 * "شارژر ديواري آنكر") so future ERP imports never create raw percent-encoded category pages.
 */
const CATEGORY_PATTERNS: Array<{ slug: string; regex: RegExp }> = [
  { slug: 'flash-memory', regex: /^(?:فلش|رم|کارت حافظه)(?:\s|$|\d)/ },
  { slug: 'car-chargers', regex: /(?:شارژر\s*فندک|فندک[یي]?\s*شارژر)/ },
  { slug: 'multi-chargers', regex: /(?:چند\s*راهی|شارژر\s*رومیزی)/ },
  { slug: 'powerbank', regex: /(?:پاور\s*بانک|پاروبانک)/ },
  { slug: 'screen-protector', regex: /^(?:گلس|محافظ\s*صفحه)(?:\s|$)/ },
  { slug: 'phone-cases', regex: /^(?:قاب|کاور|محافظ\s*لنز)(?:\s|$)/ },
  { slug: 'holders', regex: /^(?:هولدر|استند|پایه|مونوپاد|گیم\s*بال)(?:\s|$)/ },
  { slug: 'airpods', regex: /^(?:ایرپاد|airpods?)(?:\s|$)/ },
  { slug: 'headphones', regex: /(?:هدفون|هندزفری|هدست|میکروفو?ن)/ },
  { slug: 'speakers', regex: /اسپیکر/ },
  { slug: 'smartwatch', regex: /(?:ساعت\s*هوشمند|اسمارت\s*واچ|بند\s*ساعت)/ },
  { slug: 'batteries', regex: /(?:باتری|باطری)/ },
  { slug: 'hdmi-cables', regex: /\bhdmi\b/ },
  { slug: 'aux-cables', regex: /(?:\baux\b|ایوایکس)/ },
  { slug: 'adapters-hubs', regex: /(?:مبدل|دانگل|\botg\b|^هاب(?:\s|$))/ },
  { slug: 'gaming', regex: /(?:گیمینگ|دسته\s*بازی)/ },
  { slug: 'computer-accessories', regex: /(?:صفحه\s*کلید|کیبورد|^موس(?:\s|$)|کامپیوتر|کابل\s*شبکه|برق\s*لپ)/ },
  { slug: 'phone-cables', regex: /^کابل\s+(?:گوشی|آیفون|تایپ|دوسر|میکرو|چند|c\.)/ },
  { slug: 'cables-chargers', regex: /(?:شارژر\s*دیواری|آداپتور\s*شارژ)/ },
];

function matchCategoryByPattern(normalized: string): StoreCategory | undefined {
  if (!normalized) return undefined;
  for (const { slug, regex } of CATEGORY_PATTERNS) {
    if (regex.test(normalized)) return categoryBySlug.get(slug);
  }
  return undefined;
}

/** Resolve a URL slug (canonical, alias, or percent-decoded raw name) to its category. */
export function findStoreCategory(slug: string): StoreCategory | undefined {
  const decoded = decodeURIComponent(slug);
  const normalized = normalizeTaxonomyText(decoded);
  return categoryBySlug.get(decoded) ?? categoryByMatch.get(normalized) ?? matchCategoryByPattern(normalized);
}

/** The category that owns a raw `Product.category` value, if any. */
export function categoryForRawName(raw: string): StoreCategory | undefined {
  const normalized = normalizeTaxonomyText(raw);
  return categoryByMatch.get(normalized) ?? matchCategoryByPattern(normalized);
}

/** Raw category names a category page must query (its own match list). */
export function categoryQueryValues(category: StoreCategory): string[] {
  return category.match;
}

const brandById = new Map(STORE_BRANDS.map((brand) => [brand.id, brand]));
const brandByAlias = new Map<string, StoreBrand>();
for (const brand of STORE_BRANDS) {
  brandByAlias.set(normalizeTaxonomyText(brand.id), brand);
  brandByAlias.set(normalizeTaxonomyText(brand.name), brand);
  brandByAlias.set(normalizeTaxonomyText(brand.nameFa), brand);
  for (const alias of brand.aliases) brandByAlias.set(normalizeTaxonomyText(alias), brand);
}

export function findStoreBrand(id: string): StoreBrand | undefined {
  const decoded = decodeURIComponent(id);
  return brandById.get(decoded.toLowerCase()) ?? brandByAlias.get(normalizeTaxonomyText(decoded));
}

/** Raw brand strings a brand query must cover (id, display names, and aliases). */
export function brandQueryValues(brand: StoreBrand): string[] {
  return [...new Set([brand.id, brand.name, brand.nameFa, ...brand.aliases])];
}

const ESCAPE_REGEX = /[.*+?^${}()|[\]\\]/g;
const BRAND_MATCHERS: Array<{ id: string; regex: RegExp }> = STORE_BRANDS.flatMap((brand) =>
  brand.aliases.map((alias) => {
    const normalizedAlias = normalizeTaxonomyText(alias);
    const escaped = normalizedAlias.replace(ESCAPE_REGEX, '\\$&');
    // Latin aliases need word boundaries ("xo" must not match "xoxo");
    // short 2-3 char Persian aliases also use Persian/space boundaries so "مچر" or "گرند" match cleanly.
    const isAscii = /^[\x20-\x7e]+$/.test(normalizedAlias);
    const regex = isAscii
      ? new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i')
      : normalizedAlias.length <= 3
        ? new RegExp(`(^|[\\s()\\[\\]«»/\\-_])${escaped}($|[\\s()\\[\\]«»/\\-_])`, 'i')
        : new RegExp(escaped, 'i');
    return { id: brand.id, regex };
  })
).sort((a, b) => b.regex.source.length - a.regex.source.length);

/** Best-effort brand detection from a product's display names. Returns the brand id. */
export function detectBrandId(...texts: Array<string | null | undefined>): string | null {
  const haystack = normalizeTaxonomyText(texts.filter(Boolean).join(' \n '));
  if (!haystack) return null;
  for (const { id, regex } of BRAND_MATCHERS) {
    if (regex.test(haystack)) return id;
  }
  return null;
}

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
    name: 'شارژر دیواری و آداپتور فست‌شارژ',
    match: [
      'شارژر دیواری و آداپتور فست‌شارژ',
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
    aliases: ['chargers', 'cable-and-charger'],
    description: 'آداپتور و شارژر دیواری فست‌شارژ GaN و PD با توان واقعی، مدار محافظت باتری و سازگاری کامل با سامسونگ، آیفون و شیائومی.',
    keywords: ['خرید شارژر فست شارژ', 'آداپتور شارژر گوشی', 'شارژر سامسونگ', 'آداپتور آیفون', 'شارژر GaN'],
    image: '/images/categories/chargers.webp',
  },
  {
    slug: 'phone-cables',
    name: 'کابل شارژ و انتقال دیتا',
    match: [
      'کابل شارژ و انتقال دیتا',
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
    description: 'کابل شارژ سریع تایپ‌سی، دوسر Type-C، لایتنینگ آیفون و میکرو با روکش کنفی و سیلیکونی مقاوم و انتقال دیتای پایدار.',
    keywords: ['خرید کابل تایپ سی', 'کابل شارژ آیفون', 'کابل دوسر تایپ سی', 'کابل فست شارژ گوشی'],
    image: '/images/categories/cables.webp',
  },
  {
    slug: 'headphones',
    name: 'هدفون، هدست و هندزفری',
    match: [
      'هدفون، هدست و هندزفری',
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
    aliases: ['headphones', 'headphones-and-hands-free'],
    description: 'هدفون روگوشی، هندزفری دورگردنی بلوتوثی و هندزفری سیمی تایپ‌سی و جک ۳.۵ میلی‌متری با صدای شفاف و میکروفون نویزگیر.',
    keywords: ['خرید هندزفری', 'هدفون بلوتوثی', 'هندزفری دورگردنی', 'هندزفری سیمی تایپ سی'],
    image: '/images/categories/headphones.webp',
  },
  {
    slug: 'airpods',
    name: 'ایرپاد و هندزفری بلوتوثی',
    match: ['ایرپاد و هندزفری بلوتوثی', 'ایرپاد و هندزفری TWS', 'ایرپاد'],
    description: 'ایرپاد و هندزفری‌های تمام‌بی‌سیم (TWS) مجهز به کیس شارژ، حذف نویز مکالمه (ANC/ENC) و اتصال سریع بلوتوث برای موسیقی و تماس.',
    keywords: ['خرید ایرپاد', 'هندزفری بلوتوثی دوگوش', 'هندزفری TWS', 'ایرپاد نویزکنسلینگ'],
    image: '/images/categories/headphones.webp',
  },
  {
    slug: 'holders',
    name: 'هولدر موبایل و استند رومیزی',
    aliases: ['holder'],
    match: [
      'هولدر موبایل و استند رومیزی',
      'هولدر و پایه نگهدارنده',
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
    description: 'هولدر داشبوردی، مگنتی و دریچه کولری خودرو به همراه استند رومیزی موبایل و پایه لپ‌تاپ با تثبیت ایمن و چرخش ۳۶۰ درجه.',
    keywords: ['خرید هولدر موبایل', 'هولدر خودرو مگنتی', 'استند رومیزی گوشی', 'پایه نگهدارنده موبایل'],
  },
  {
    slug: 'speakers',
    name: 'اسپیکر بلوتوثی و خانگی',
    match: ['اسپیکر بلوتوثی و خانگی', 'اسپیکر بلوتوثی و رومیزی', 'اسپیکر', 'اسپیکر پرتابل', 'اسپیکر پارتی باکس', 'اسپیکر کامپیوتری'],
    description: 'اسپیکر بلوتوثی قابل‌حمل، پارتی‌باکس، ساندبار و اسپیکر دسکتاپ با بیس عمیق، باتری پرظرفیت و درگاه فلش و کارت حافظه.',
    keywords: ['خرید اسپیکر بلوتوثی', 'اسپیکر قابل حمل', 'پارتی باکس', 'اسپیکر رومیزی'],
  },
  {
    slug: 'phone-cases',
    name: 'قاب گوشی، کاور و محافظ لنز',
    match: [
      'قاب گوشی، کاور و محافظ لنز',
      'قاب، کاور و محافظ لنز',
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
    description: 'قاب سیلیکونی، شفاف و مگ‌سیف‌دار گوشی، کاور محافظ ایرپاد و گلس محافظ لنز دوربین برای آیفون و سامسونگ با برش دقیق.',
    keywords: ['خرید قاب گوشی', 'قاب مگ سیف آیفون', 'قاب سیلیکونی سامسونگ', 'محافظ لنز دوربین', 'کاور ایرپاد'],
  },
  {
    slug: 'screen-protector',
    name: 'گلس و محافظ صفحه نمایش',
    match: ['گلس و محافظ صفحه نمایش', 'گلس و محافظ صفحه', 'گلس سامسونگ', 'گلس آیفون', 'گلس شیائومی', 'گلس سوپر ایکس', 'گلس', 'محافظ صفحه'],
    description: 'گلس تمام‌چسب، سرامیکی و سوپر ایکس ضدضربه برای گوشی‌های آیفون، سامسونگ و شیائومی با شفافیت بالا و تاچ روان.',
    keywords: ['خرید گلس گوشی', 'گلس آیفون', 'گلس سامسونگ', 'گلس شیائومی', 'محافظ صفحه ضدضربه'],
  },
  {
    slug: 'smartwatch',
    name: 'ساعت هوشمند و مچ‌بند',
    match: ['ساعت هوشمند و مچ‌بند', 'ساعت هوشمند و بند', 'ساعت هوشمند', 'اسمارت واچ', 'بند ساعت XO 03A/03B/05A/05B', 'بند ساعت XO 01A/01B', 'wearables'],
    aliases: ['wearables'],
    description: 'ساعت هوشمند مکالمه‌دار، مچ‌بند ورزشی و بندهای قابل تعویض با نمایشگر AMOLED، سنسورهای سلامت و شارژدهی بالا.',
    keywords: ['خرید ساعت هوشمند', 'اسمارت واچ مکالمه دار', 'مچ بند هوشمند', 'بند ساعت هوشمند'],
    image: '/images/categories/wearables.webp',
  },
  {
    slug: 'powerbank',
    name: 'پاوربانک فست‌شارژ و شارژر همراه',
    match: [
      'پاوربانک فست‌شارژ و شارژر همراه',
      'پاوربانک و شارژر همراه',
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
    aliases: ['powerbanks', 'power-bank'],
    description: 'پاوربانک ۵۰۰۰ تا ۳۰٬۰۰۰ میلی‌آمپرساعت و پاوربانک مگ‌سیف وایرلس با خروجی شارژ سریع PD و نمایشگر دیجیتال درصد شارژ.',
    keywords: ['خرید پاوربانک', 'پاوربانک فست شارژ', 'پاوربانک ۲۰۰۰۰', 'پاوربانک مگ سیف'],
    image: '/images/categories/powerbanks.webp',
  },
  {
    slug: 'flash-memory',
    name: 'فلش مموری و کارت حافظه',
    match: [
      'فلش مموری و کارت حافظه',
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
    description: 'فلش مموری پرسرعت USB 3.0 / 3.1 و کارت حافظه MicroSD اورجینال از ۸ تا ۲۵۶ گیگابایت مناسب موبایل، لپ‌تاپ و سیستم صوتی خودرو.',
    keywords: ['خرید فلش مموری', 'فلش ۳۲ گیگ', 'فلش ۶۴ گیگ', 'کارت حافظه میکرو اس دی', 'رم گوشی'],
    image: '/images/categories/cables.webp',
  },
  {
    slug: 'car-chargers',
    name: 'شارژر فندکی و فست‌شارژ خودرو',
    aliases: ['cigarette-lighter-charger'],
    match: ['شارژر فندکی و فست‌شارژ خودرو', 'شارژر فندکی خودرو', 'شارژر فندکی', 'فندکی شارژر'],
    description: 'شارژر فندکی فست‌شارژ دوپورت USB و Type-C PD با بدنه مقاوم و تثبیت‌کننده جریان برای شارژ ایمن گوشی در خودرو.',
    keywords: ['خرید شارژر فندکی', 'شارژر فست خودرو', 'شارژر فندکی تایپ سی PD', 'فندکی موبایل'],
  },
  {
    slug: 'multi-chargers',
    name: 'چندراهی برق و هاب شارژر رومیزی',
    match: ['چندراهی برق و هاب شارژر رومیزی', 'چندراهی برق و شارژر رومیزی', 'شارژر چندراهی', 'چند راهی برق', 'چندراهی برق'],
    description: 'چندراهی برق محافظ‌دار مجهز به درگاه‌های شارژ سریع USB و Type-C و هاب شارژر رومیزی برای نظم و ایمنی میز کار و منزل.',
    keywords: ['خرید چندراهی برق USB دار', 'محافظ و چندراهی برق', 'شارژر رومیزی چندپورت', 'سه راهی برق هوشمند'],
  },
  {
    slug: 'adapters-hubs',
    name: 'مبدل OTG، هاب USB و دانگل',
    match: [
      'مبدل OTG، هاب USB و دانگل',
      'مبدل، هاب و دانگل',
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
    description: 'مبدل OTG تایپ‌سی و لایتنینگ، تبدیل صدا، هاب چندپورت USB و دانگل بلوتوث و وای‌فای برای گوشی، لپ‌تاپ، خودرو و تلویزیون.',
    keywords: ['خرید مبدل OTG', 'تبدیل تایپ سی', 'هاب USB لپ تاپ', 'دانگل بلوتوث خودرو'],
    image: '/images/categories/cables.webp',
  },
  {
    slug: 'computer-accessories',
    name: 'ماوس، کیبورد و تجهیزات کامپیوتر',
    aliases: ['computer-products'],
    match: [
      'ماوس، کیبورد و تجهیزات کامپیوتر',
      'لوازم جانبی کامپیوتر و لپ‌تاپ',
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
    description: 'ماوس بی‌سیم و سیمی ارگونومیک، کیبورد فارسی، کابل شبکه LAN و لوازم جانبی کاربردی کامپیوتر و لپ‌تاپ برای میز کار حرفه‌ای.',
    keywords: ['خرید ماوس بی سیم', 'خرید کیبورد', 'لوازم جانبی کامپیوتر و لپ تاپ', 'کابل شبکه'],
    image: '/images/categories/gaming.webp',
  },
  {
    slug: 'aux-cables',
    name: 'کابل صدا و رابط AUX',
    match: ['کابل صدا و رابط AUX', 'کابل AUX و صدا', 'کابل aux', 'کابل ایوایکس', 'ایوایکس', 'aux'],
    description: 'کابل صدای AUX کنفی، فنری و تبدیل تایپ‌سی/لایتنینگ به AUX با سوکت آبکاری‌شده برای انتقال صدای شفاف در خودرو و اسپیکر.',
    keywords: ['خرید کابل AUX', 'کابل صدا خودرو', 'کابل ایوایکس کنفی', 'کابل AUX به تایپ سی'],
  },
  {
    slug: 'hdmi-cables',
    name: 'کابل تصویر 4K و رابط HDMI',
    match: ['کابل تصویر 4K و رابط HDMI', 'کابل تصویر و HDMI', 'کابل HDMI', 'HDMI'],
    description: 'کابل HDMI کنفی و پرسرعت با پشتیبانی از تصویر 4K Ultra HD و صدای دیجیتال بدون نویز برای تلویزیون، مانیتور و کنسول بازی.',
    keywords: ['خرید کابل HDMI', 'کابل HDMI 4K', 'کابل اچ دی ام آی تلویزیون'],
  },
  {
    slug: 'batteries',
    name: 'باتری آلکالاین، قلمی و شارژی',
    match: [
      'باتری آلکالاین، قلمی و شارژی',
      'باتری و شارژر باتری',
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
    description: 'باتری قلمی و نیم‌قلمی آلکالاین بادوام، باتری شارژی، سکه‌ای، ریموت، کتابی ۹ ولت و دستگاه شارژر باتری با تاریخ تولید تازه.',
    keywords: ['خرید باتری قلمی آلکالاین', 'باتری نیم قلمی', 'باتری شارژی', 'باتری سکه ای', 'شارژر باتری'],
  },
  {
    slug: 'gadgets',
    name: 'گجت‌های هوشمند و لوازم کاربردی',
    match: [
      'گجت‌های هوشمند و لوازم کاربردی',
      'گجت‌های کاربردی و شخصی',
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
    description: 'گجت‌های هوشمند روزمره، جاکارتی مگ‌سیف، چراغ مطالعه شارژی، پنکه رومیزی، ابزار سفر و لوازم برقی شخصی منتخب.',
    keywords: ['خرید گجت هوشمند', 'جاکارتی مگ سیف', 'چراغ مطالعه شارژی', 'گجت کاربردی'],
  },
  {
    slug: 'gaming',
    name: 'دسته بازی و تجهیزات گیمینگ',
    match: ['دسته بازی و تجهیزات گیمینگ', 'گیمینگ و تجهیزات بازی', 'gaming', 'گیمینگ', 'دسته بازی', 'موس و صفحه کلید گیمینگ'],
    aliases: ['gaming'],
    description: 'دسته بازی بی‌سیم و سیمی، کیبورد و ماوس گیمینگ RGB و هدست‌های کم‌تأخیر برای گیمرهای کامپیوتر، کنسول و موبایل.',
    keywords: ['خرید دسته بازی', 'تجهیزات گیمینگ', 'کیبورد گیمینگ', 'ماوس گیمینگ'],
    image: '/images/categories/gaming.webp',
  },
];

export const STORE_BRANDS: StoreBrand[] = [
  { id: 'samsung', name: 'Samsung', nameFa: 'سامسونگ', aliases: ['samsung', 'سامسونگ', 'ساسمونگ'], country: 'کره جنوبی', logo: '/images/brands/samsung.webp' },
  { id: 'apple', name: 'Apple', nameFa: 'اپل', aliases: ['apple', 'اپل'], country: 'آمریکا', logo: '/images/brands/apple.webp' },
  { id: 'xiaomi', name: 'Xiaomi', nameFa: 'شیائومی', aliases: ['xiaomi', 'شیائومی', 'redmi', 'ردمی', 'mi'], country: 'چین', logo: '/images/brands/xiaomi.webp' },
  { id: 'ldnio', name: 'LDNIO', nameFa: 'الدینیو', aliases: ['ldnio', 'ldinio', 'الدینیو', 'الدیانو', 'ال دینیو', 'الدی انو', 'الدینو'], country: 'چین', logo: '/images/brands/ldnio.webp' },
  { id: 'earldom', name: 'Earldom', nameFa: 'ارلدام', aliases: ['earldom', 'ارلدام', 'ایردام'], country: 'چین', logo: '/images/brands/earldom.webp' },
  { id: 'hiska', name: 'Hiska', nameFa: 'هیسکا', aliases: ['hiska', 'هیسکا'], country: 'چین', logo: '/images/brands/hiska.webp' },
  { id: 'ultrasur', name: 'UltraSur', nameFa: 'اولترا سور', aliases: ['ultrasur', 'ultarsur', 'ultra sur', 'ultra-sur', 'التراسر', 'اولترا سور', 'اولتراسور'], country: 'چین', logo: '/images/brands/ultrasur.webp' },
  { id: 'proone', name: 'ProOne', nameFa: 'پرووان', aliases: ['proone', 'pro one', 'پرووان', 'پرو وان', 'پرروان'], country: 'چین', logo: '/images/brands/proone.webp' },
  { id: 'mcdodo', name: 'Mcdodo', nameFa: 'مک‌دودو', aliases: ['mcdodo', 'mc dodo', 'macdodo', 'مک دودو', 'مک‌دودو'], country: 'چین', logo: '/images/brands/mcdodo.webp' },
  { id: 'usams', name: 'USAMS', nameFa: 'یوسمز', aliases: ['usams', 'یوسمز'], country: 'چین', logo: '/images/brands/usams.webp' },
  { id: 'xo', name: 'XO', nameFa: 'ایکس‌او', aliases: ['xo', 'ایکس او'], country: 'چین', logo: '/images/brands/xo.webp' },
  { id: 'celebrat', name: 'Celebrat', nameFa: 'سلبریت', aliases: ['celebrat', 'celebrate', 'سلبریت', 'سلبرات'], country: 'چین', logo: '/images/brands/celebrat.webp' },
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
  { id: 'icen', name: 'Icen', nameFa: 'آیسن', aliases: ['icen', 'آیسن', 'آی سن'], country: 'چین', logo: '/images/brands/icen.webp' },
  { id: 'ofyi', name: 'OFYI', nameFa: 'اوفای', aliases: ['ofyi', 'اوفای'], country: 'چین', logo: '/images/brands/ofyi.webp' },
  { id: 'king', name: 'KING', nameFa: 'کینگ‌استار', aliases: ['king', 'kingstar', 'کینگ', 'کینگ استار'], country: 'چین', logo: '/images/brands/king.webp' },
  { id: 'yoshita', name: 'YOSHITA', nameFa: 'یوشیتا', aliases: ['yoshita', 'یوشیتا'], country: 'چین', logo: '/images/brands/yoshita.webp' },
  { id: 'kimiso', name: 'KIMISO', nameFa: 'کیمیسو', aliases: ['kimiso', 'کیمیسو'], country: 'چین', logo: '/images/brands/kimiso.webp' },
  { id: 'tranyoo', name: 'Tranyoo', nameFa: 'ترانیو', aliases: ['tranyoo', 'tranyo', 'tranico', 'ترانیو'], country: 'چین', logo: '/images/brands/tranyoo.webp' },
  { id: 'biva', name: 'Biva', nameFa: 'بیوا', aliases: ['biva', 'بیوا'], country: 'چین', logo: '/images/brands/biva.webp' },
  { id: 'og', name: 'OG', nameFa: 'اوجی', aliases: ['super x glass', 'سوپر ایکس او جی', 'او جی', 'اوجی'], country: 'چین', logo: '/images/brands/og.webp' },
  { id: 'anker', name: 'Anker', nameFa: 'انکر', aliases: ['anker', 'انکر'], country: 'چین', logo: '/images/brands/anker.webp' },
  { id: 'baseus', name: 'Baseus', nameFa: 'باسئوس', aliases: ['baseus', 'باسئوس', 'بیسوس'], country: 'چین', logo: '/images/brands/baseus.webp' },
  { id: 'greenlion', name: 'Green Lion', nameFa: 'گرین لاین', aliases: ['green lion', 'greenlion', 'گرین لاین', 'گرین لایون'], country: 'کانادا', logo: '/images/brands/greenlion.webp' },
  { id: 'joyroom', name: 'Joyroom', nameFa: 'جوی‌روم', aliases: ['joyroom', 'جوی روم', 'جوی‌روم'], country: 'چین', logo: '/images/brands/joyroom.webp' },
  { id: 'porodo', name: 'Porodo', nameFa: 'پرودو', aliases: ['porodo', 'prodo', 'پرودو'], country: 'چین', logo: '/images/brands/porodo.webp' },
  { id: 'koluman', name: 'Koluman', nameFa: 'کولومن', aliases: ['koluman', 'klumin', 'کولومن'], country: 'ایران', logo: '/images/brands/koluman.webp' },
  { id: 'hoco', name: 'Hoco', nameFa: 'هوکو', aliases: ['hoco', 'هوکو'], country: 'چین', logo: '/images/brands/hoco.webp' },
  { id: 'borofone', name: 'Borofone', nameFa: 'بروفون', aliases: ['borofone', 'بروفون'], country: 'چین', logo: '/images/brands/borofone.webp' },
  { id: 'jbl', name: 'JBL', nameFa: 'جی‌بی‌ال', aliases: ['jbl', 'جی بی ال'], country: 'آمریکا', logo: '/images/brands/jbl.webp' },
  { id: 'sony', name: 'Sony', nameFa: 'سونی', aliases: ['sony', 'سونی'], country: 'ژاپن', logo: '/images/brands/sony.webp' },
  { id: 'adata', name: 'ADATA', nameFa: 'ای‌دیتا', aliases: ['adata', 'ای دیتا'], country: 'تایوان', logo: '/images/brands/adata.webp' },
  { id: 'kingston', name: 'Kingston', nameFa: 'کینگستون', aliases: ['kingston', 'kingstone', 'کینگستون', 'کینگ استون'], country: 'آمریکا', logo: '/images/brands/kingston.webp' },
  { id: 'siliconpower', name: 'Silicon Power', nameFa: 'سیلیکون پاور', aliases: ['silicon power', 'سیلیکون پاور'], country: 'تایوان', logo: '/images/brands/siliconpower.webp' },
  { id: 'yesido', name: 'Yesido', nameFa: 'یسیدو', aliases: ['yesido', 'یسیدو'], country: 'چین', logo: '/images/brands/yesido.webp' },
  { id: 'havit', name: 'Havit', nameFa: 'هویت', aliases: ['havit', 'هویت'], country: 'چین', logo: '/images/brands/havit.webp' },
  { id: 'toocki', name: 'Toocki', nameFa: 'توکی', aliases: ['toocki', 'توکی'], country: 'چین', logo: '/images/brands/toocki.webp' },
  { id: 'maxell', name: 'Maxell', nameFa: 'مکسل', aliases: ['maxell', 'مکسل'], country: 'ژاپن', logo: '/images/brands/maxell.webp' },
  { id: 'huawei', name: 'Huawei', nameFa: 'هواوی', aliases: ['huawei', 'هواوی'], country: 'چین', logo: '/images/brands/huawei.webp' },
  { id: 'pioneer', name: 'Pioneer', nameFa: 'پایونیر', aliases: ['pioneer', 'پایونیر'], country: 'ژاپن', logo: '/images/brands/pioneer.webp' },
  { id: 'trust', name: 'Trust', nameFa: 'تراست', aliases: ['trust', 'تراست'], country: 'هلند', logo: '/images/brands/trust.webp' },
  { id: 'moxom', name: 'Moxom', nameFa: 'موکسوم', aliases: ['moxom', 'موکسوم'], country: 'چین', logo: '/images/brands/moxom.webp' },
  { id: 'mietubl', name: 'Mietubl', nameFa: 'میتوبل', aliases: ['mietubl', 'mietuble', 'میتوبل', 'منتوبل'], country: 'چین', logo: '/images/brands/mietubl.webp' },
  { id: 'foxconn', name: 'Foxconn', nameFa: 'فاکسکان', aliases: ['foxconn', 'foxcon', 'فاکسکان', 'فاکسکن'], country: 'تایوان', logo: '/images/brands/foxconn.webp' },
];

// ---------------------------------------------------------------------------
// lookups
// ---------------------------------------------------------------------------

const categoryBySlug = new Map<string, StoreCategory>();
const categoryByMatch = new Map<string, StoreCategory>();
for (const category of STORE_CATEGORIES) {
  categoryBySlug.set(category.slug, category);
  for (const alias of category.aliases ?? []) categoryBySlug.set(alias, category);
  categoryByMatch.set(normalizeTaxonomyText(category.name), category);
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

/** Raw category names a category page must query (its display name plus its own match list). */
export function categoryQueryValues(category: StoreCategory): string[] {
  return [...new Set([category.name, ...category.match])];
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

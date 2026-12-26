'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AlertCircle, Check, ChevronLeft, Filter, Grid2X2, List, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { toPersianDigits, type PagedList, type Product, type ProductListQuery } from '@technokhan/shared';
import { useProducts } from '@/lib/hooks/use-products';
import { parseShopQuery, shopQueryToSearchParams, SHOP_PRICE_LIMIT } from '@/lib/shop-query';
import { cn } from '@/lib/utils';
import { ProductGrid } from './product-grid';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { RangeSlider } from '@/components/ui/range-slider';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Pagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';

const BottomSheet = dynamic(() => import('@/components/ui/bottom-sheet').then((m) => m.BottomSheet), {
  ssr: false,
});

export interface ShopCategoryOption {
  id: string;
  name: string;
  description?: string;
}

export interface ShopBrandOption {
  id: string;
  name: string;
  nameFa: string;
  logo?: string;
}

export interface ShopClientProps {
  initialProducts: PagedList<Product>;
  categories: ShopCategoryOption[];
  brands: ShopBrandOption[];
  initialQuery: ProductListQuery;
  lockedCategory?: ShopCategoryOption;
  /** Brand page: the brand filter is fixed and hidden from the panel. */
  lockedBrand?: ShopBrandOption & { description?: string };
}

const CATEGORY_CONTENT: Record<string, { headline: string; description: string; points: string[] }> = {
  'cables-chargers': {
    headline: 'شارژ دیواری سریع، خنک و ایمن',
    description: 'آداپتور و شارژر دیواری فست‌شارژ GaN و PD با توان واقعی، محافظت دمایی و سازگاری کامل با گوشی شما.',
    points: ['توان خروجی واقعی و استاندارد PD/PPS', 'محافظت هوشمند در برابر نوسان و حرارت', 'تضمین سلامت فیزیکی کالا'],
  },
  'phone-cables': {
    headline: 'اتصال پایدار، شارژ و دیتای پرسرعت',
    description: 'کابل‌های تایپ‌سی، دوسر Type-C، لایتنینگ و میکرو با روکش کنفی و سیلیکونی مقاوم در برابر خمش.',
    points: ['عبور جریان فست‌شارژ بدون افت سرعت', 'سوکت تقویت‌شده و روکش بادوام', 'سازگار با آداپتور و پاوربانک'],
  },
  headphones: {
    headline: 'صدای شفاف برای موسیقی و مکالمه',
    description: 'هدفون روگوشی، هندزفری دورگردنی و هندزفری سیمی با تفکیک صدای دقیق و میکروفون باکیفیت.',
    points: ['میکروفون شفاف برای تماس روزمره', 'طراحی ارگونومیک برای استفاده طولانی', 'تنوع اتصال بلوتوث، تایپ‌سی و AUX'],
  },
  airpods: {
    headline: 'آزادی بی‌سیم با صدای فراگیر',
    description: 'ایرپاد و هندزفری‌های بلوتوثی TWS مجهز به کیس شارژ، حذف نویز مکالمه و اتصال پایدار.',
    points: ['حذف نویز محیط و مکالمه (ANC / ENC)', 'شارژدهی بالا به همراه کیس جمع‌وجور', 'اتصال آنی به اندروید و آیفون'],
  },
  powerbank: {
    headline: 'انرژی همراه برای تمام روز و سفر',
    description: 'پاوربانک‌های فست‌شارژ و مگ‌سیف از ۵,۰۰۰ تا ۳۰,۰۰۰ میلی‌آمپرساعت با مدار ایمنی چندلایه.',
    points: ['ظرفیت واقعی و خروجی شارژ سریع PD', 'نمایشگر دیجیتال و شارژ هم‌زمان چند دستگاه', 'مدار محافظت باتری موبایل'],
  },
  smartwatch: {
    headline: 'سلامت، اعلان و مکالمه روی مچ دست',
    description: 'ساعت هوشمند مکالمه‌دار، مچ‌بند ورزشی و بندهای متنوع با نمایشگر شفاف و باتری بادوام.',
    points: ['پشتیبانی از مکالمه بلوتوثی و اعلان فارسی', 'سنسورهای پایش ضربان قلب و ورزش', 'تنوع بندهای مگنتی و سیلیکونی'],
  },
  holders: {
    headline: 'نگهداری ایمن در خودرو و روی میز کار',
    description: 'هولدر داشبوردی، مگنتی و دریچه کولری به همراه استند رومیزی موبایل و لپ‌تاپ با زاویه دید دقیق.',
    points: ['قفل یا مگنت قوی در مسیرهای ناهموار', 'چرخش ۳۶۰ درجه برای مسیریابی آسان', 'پد ضدخش محافظ بدنه گوشی'],
  },
  speakers: {
    headline: 'صدای پرقدرت و بیس عمیق در هر مکان',
    description: 'اسپیکر بلوتوثی پرتابل، ساندبار و پارتی‌باکس با باتری پرظرفیت و درگاه فلش، رم و AUX.',
    points: ['تفکیک صدای شفاف و بیس کوبنده', 'پشتیبانی از بلوتوث، فلش USB و کارت حافظه', 'بدنه مقاوم مناسب سفر و دورهمی'],
  },
  'phone-cases': {
    headline: 'محافظت کامل بدنه و لنز دوربین',
    description: 'قاب‌های سیلیکونی، شفاف، چرمی و مگ‌سیف‌دار به همراه محافظ لنز دوربین و کاور ایرپاد.',
    points: ['لبه‌های برجسته محافظ دوربین و نمایشگر', 'سازگاری دقیق با شارژر و اکسسوری مگ‌سیف', 'متریال ضدضربه و خوش‌دست'],
  },
  'screen-protector': {
    headline: 'محافظت شفاف بدون افت حساسیت تاچ',
    description: 'گلس‌های تمام‌چسب، آنتی‌استاتیک و مقاوم در برابر ضربه و خط‌وخش برای انواع گوشی‌های هوشمند.',
    points: ['نصب آسان بدون حباب و گردوغبار', 'پوشش کامل صفحه با شفافیت HD', 'مقاومت بالا در برابر ضربه و خط‌وخش'],
  },
  'flash-memory': {
    headline: 'ذخیره‌سازی امن و جابه‌جایی سریع فایل‌ها',
    description: 'فلش مموری پرسرعت USB 3.1 / 3.0 و کارت حافظه MicroSD در ظرفیت‌های ۸ تا ۲۵۶ گیگابایت.',
    points: ['سرعت انتقال داده بالا و پایدار', 'بدنه فلزی و کامپکت مقاوم', 'مناسب لپ‌تاپ، موبایل و ضبط خودرو'],
  },
  'car-chargers': {
    headline: 'شارژ سریع و مطمئن در تمام مسیر',
    description: 'شارژر فندکی دوپورت USB و Type-C PD با تثبیت ولتاژ ۱۲/۲۴ ولت برای خودروهای سواری و سنگین.',
    points: ['خروجی فست‌شارژ PD و QC هم‌زمان', 'اتصال محکم بدون قطعی در دست‌انداز', 'فیوز داخلی محافظ برق خودرو و گوشی'],
  },
  'multi-chargers': {
    headline: 'نظم و ایمنی برق روی میز کار و منزل',
    description: 'چندراهی برق محافظ‌دار و هاب شارژر رومیزی مجهز به درگاه‌های هوشمند USB و Type-C.',
    points: ['کلید قطع‌کن و محافظ نوسان برق', 'شارژ مستقیم گوشی بدون نیاز به آداپتور', 'مغزی استاندارد و کابل تغذیه ضخیم'],
  },
  'adapters-hubs': {
    headline: 'گسترش درگاه‌ها بدون محدودیت اتصال',
    description: 'مبدل هوشمند OTG، هاب چندپورت USB، تبدیل صدا و دانگل بلوتوث و وای‌فای بدون نیاز به درایور.',
    points: ['عملکرد آنی Plug & Play', 'انتقال پایدار دیتا، صدا و بلوتوث', 'ابعاد فشرده و بدنه مقاوم'],
  },
  'computer-accessories': {
    headline: 'تجهیزات دقیق و راحت برای میز کار',
    description: 'ماوس بی‌سیم و سیمی، کیبورد استاندارد، کابل شبکه و لوازم کاربردی کامپیوتر و لپ‌تاپ.',
    points: ['طراحی ارگونومیک برای کار طولانی‌مدت', 'حروف فارسی خوانا و کلیدهای نرم', 'اتصال پایدار بی‌سیم و سیمی'],
  },
  'aux-cables': {
    headline: 'انتقال صدای شفاف بدون نویز و قطعی',
    description: 'کابل صدای AUX کنفی، فنری و رابط تایپ‌سی/لایتنینگ به جک ۳.۵ میلی‌متری برای خودرو و اسپیکر.',
    points: ['سوکت آبکاری‌شده ضدنویز', 'روکش مقاوم در برابر کشیدگی', 'سازگار با ضبط خودرو و انواع اسپیکر'],
  },
  'hdmi-cables': {
    headline: 'تصویر 4K شفاف و صدای دیجیتال پایدار',
    description: 'کابل‌های HDMI پرسرعت با روکش مقاوم برای اتصال کنسول، لپ‌تاپ و گیرنده به تلویزیون و مانیتور.',
    points: ['پشتیبانی از وضوح تصویر 4K بدون پرش', 'شیلد محافظ در برابر تداخل امواج', 'کانکتورهای مقاوم در برابر خوردگی'],
  },
  batteries: {
    headline: 'تأمین انرژی مطمئن با ماندگاری طولانی',
    description: 'باتری‌های قلمی و نیم‌قلمی آلکالاین، سکه‌ای، کتابی، شارژی و دستگاه شارژر باتری اتوماتیک.',
    points: ['فناوری آلکالاین ضدنشت (Anti-Leak)', 'عمر طولانی برای ماوس، ریموت و دسته بازی', 'تاریخ تولید تازه و بسته‌بندی پلمب'],
  },
  gadgets: {
    headline: 'گجت‌های هوشمند برای زندگی راحت‌تر',
    description: 'مجموعه منتخب از گجت‌های کاربردی روزمره، جاکارتی مگ‌سیف، چراغ شارژی، ماساژور و لوازم شخصی.',
    points: ['کاربردی، خلاقانه و باکیفیت', 'طراحی قابل‌حمل و شارژی', 'بررسی سلامت فیزیکی پیش از ارسال'],
  },
  gaming: {
    headline: 'واکنش سریع و دقت بالا در بازی',
    description: 'دسته بازی، کیبورد و ماوس گیمینگ با کلیدهای بادوام، نورپردازی جذاب و تأخیر ورودی ناچیز.',
    points: ['کلیدها و سنسور با پاسخ‌گویی سریع', 'ارگونومی حرفه‌ای برای رقابت طولانی', 'سازگار با کامپیوتر و پلتفرم‌های بازی'],
  },
  chargers: {
    headline: 'شارژ سریع، خنک و مطمئن',
    description: 'شارژر و تجهیزات شارژ با توان واقعی، محافظت دمایی و سازگاری روشن با دستگاه شما.',
    points: ['توان و پروتکل شارژ مشخص', 'محافظت در برابر نوسان و دما', 'گارانتی قابل بررسی'],
  },
  powerbanks: {
    headline: 'انرژی همراه برای تمام روز',
    description: 'پاوربانک و مگ‌سیف با ظرفیت واقعی، شارژ امن و ابعاد مناسب استفاده روزمره یا سفر.',
    points: ['ظرفیت و توان خروجی واقعی', 'شارژ مغناطیسی و سیمی', 'مدار محافظ دستگاه'],
  },
  wearables: {
    headline: 'سلامت و اعلان‌ها روی مچ',
    description: 'گجت پوشیدنی با سنجش دقیق، باتری قابل اتکا و امکاناتی که واقعاً به سبک روزمره اضافه می‌شود.',
    points: ['پایش سلامت و تمرین', 'GPS و اتصال مستقل', 'بدنه مقاوم و راحت'],
  },
  cables: {
    headline: 'اتصال پایدار، بدون افت سرعت',
    description: 'کابل، هاب و مبدل برای شارژ و انتقال داده با مشخصات فنی شفاف و ساخت مقاوم.',
    points: ['توان شارژ و سرعت داده', 'سازگاری پورت‌ها', 'روکش و کانکتور بادوام'],
  },
};

const FEATURE_GROUPS = [
  { label: 'اتصال و سازگاری', options: ['USB-C', 'بلوتوث', 'بی‌سیم', 'Qi2', 'مگ‌سیف', 'GPS', 'HDMI 4K', '۲.۴ گیگاهرتز'] },
  { label: 'قابلیت و کاربرد', options: ['GaN', 'شارژ سریع', 'Power Delivery', 'نویزکنسلینگ', 'ضدآب', 'مکانیکال', 'ارگونومیک', 'پایش سلامت'] },
];

/** URL-seeded catalog with composable filters, sorting, grid/list views and mobile filter sheet. */
export function ShopClient({ initialProducts, categories, brands, initialQuery, lockedCategory, lockedBrand }: ShopClientProps) {
  const pathname = usePathname();
  const [query, setQuery] = React.useState(initialQuery);
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const [filtersRendered, setFiltersRendered] = React.useState(false);
  const [layout, setLayout] = React.useState<'grid' | 'list'>('grid');
  const [initialSignature] = React.useState(() => JSON.stringify(initialQuery));
  const firstUrlSync = React.useRef(true);
  const deferredQuery = React.useDeferredValue(query);
  const signature = JSON.stringify(deferredQuery);
  const result = useProducts(deferredQuery, { initialData: signature === initialSignature ? initialProducts : undefined });
  const content = lockedBrand
    ? { headline: lockedBrand.name, description: lockedBrand.description ?? '', points: [] }
    : lockedCategory
      ? CATEGORY_CONTENT[lockedCategory.id] ??
        (lockedCategory.description ? { headline: lockedCategory.name, description: lockedCategory.description, points: [] } : undefined)
      : undefined;
  const update = React.useCallback((patch: Partial<ProductListQuery>) => setQuery((current) => {
    const next = { ...current, ...patch, page: patch.page ?? 1 };
    if (next.minPrice === 0) next.minPrice = undefined;
    if (next.maxPrice === SHOP_PRICE_LIMIT) next.maxPrice = undefined;
    return next;
  }), []);
  const clear = () => setQuery({ category: lockedCategory?.id, brands: lockedBrand ? [lockedBrand.id] : undefined, sortBy: 'popular', sortOrder: 'desc', page: 1, limit: 12 });
  const filterPanel = <FilterPanel categories={categories} brands={brands} query={query} lockedCategory={lockedCategory} lockedBrand={lockedBrand} update={update} clear={clear} />;
  const activeCount = [query.search, !lockedBrand && query.brands?.length, query.inStock, query.deals, query.featured, query.editorChoice, query.minRating, query.minDiscount, query.minReviews, query.minPrice !== undefined || query.maxPrice !== undefined, query.features?.length, !lockedCategory && query.category].filter(Boolean).length;

  React.useEffect(() => {
    if (firstUrlSync.current) {
      firstUrlSync.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      const nextUrl = `${pathname}${shopQueryToSearchParams(deferredQuery, { skipCategory: Boolean(lockedCategory), skipBrands: Boolean(lockedBrand) })}`;
      if (`${window.location.pathname}${window.location.search}` !== nextUrl) window.history.pushState(window.history.state, '', nextUrl);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [deferredQuery, lockedCategory, lockedBrand, pathname]);

  const lockedCategoryId = lockedCategory?.id;
  const lockedBrandId = lockedBrand?.id;

  React.useEffect(() => {
    const onPopState = () => {
      const params = Object.fromEntries(new URLSearchParams(window.location.search));
      const next = parseShopQuery(params);
      setQuery({ ...next, category: lockedCategoryId ?? next.category, brands: lockedBrandId ? [lockedBrandId] : next.brands });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [lockedCategoryId, lockedBrandId]);

  return (
    <div className="pb-16">
      <header className="bg-[#111516] text-[#f3f5ee]">
        <div className="container-custom py-7 sm:py-10">
          <nav className="hide-scrollbar mb-5 flex items-center gap-2 overflow-x-auto overflow-y-hidden whitespace-nowrap text-xs text-white/80 touch-pan-x" aria-label="مسیر صفحه">
            <Link href="/" className="inline-flex min-h-8 items-center hover:text-white">خانه</Link><ChevronLeft className="size-3 shrink-0" aria-hidden="true" />
            {!lockedCategory && !lockedBrand ? (
              <span>فروشگاه</span>
            ) : lockedBrand ? (
              <><Link href="/brands" className="inline-flex min-h-8 items-center hover:text-white">برندها</Link><ChevronLeft className="size-3 shrink-0" aria-hidden="true" /><span>{lockedBrand.nameFa}</span></>
            ) : (
              <><Link href="/shop" className="inline-flex min-h-8 items-center hover:text-white">فروشگاه</Link><ChevronLeft className="size-3 shrink-0" aria-hidden="true" /><span>{lockedCategory?.name}</span></>
            )}
          </nav>
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div className="flex flex-wrap items-center gap-5">
              {lockedBrand?.logo && (
                <div className="flex h-20 w-32 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white p-3 shadow-lg sm:h-24 sm:w-40">
                  <Image
                    src={lockedBrand.logo}
                    alt={`لوگوی رسمی برند ${lockedBrand.nameFa}`}
                    width={240}
                    height={144}
                    priority
                    className="max-h-16 w-auto object-contain"
                  />
                </div>
              )}
              <div className="max-w-3xl">
                <h1 className="text-balance text-3xl font-black sm:text-5xl">{content?.headline ?? 'خرید لوازم جانبی موبایل و گجت اورجینال'}</h1>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-white/85 sm:text-base">{content?.description ?? 'فروشگاه تکنو خان؛ بررسی و مقایسه شارژر فست‌شارژ، کابل تایپ‌سی، هندزفری، پاوربانک و گجت‌های اورجینال بر اساس برند، بودجه و مشخصات واقعی.'}</p>
              </div>
            </div>
            <Badge variant="original" className="border-white/15 bg-white/10 px-4 py-2 text-white tabular-nums" aria-live="polite" aria-atomic="true">{toPersianDigits(result.total)} محصول</Badge>
          </div>
          {content && content.points.length > 0 && <ul className="mt-6 grid gap-2 border-t border-white/10 pt-5 text-xs text-white/75 sm:grid-cols-3">{content.points.map((point) => <li key={point} className="flex items-center gap-2"><Check className="size-4 text-[#c8f45a]" aria-hidden="true" />{point}</li>)}</ul>}
        </div>
      </header>

      <nav className="border-b border-border bg-card" aria-label="دسته‌بندی محصولات">
        <div className="container-custom hide-scrollbar flex gap-2 overflow-x-auto overflow-y-hidden py-3 touch-pan-x overscroll-x-contain">
          <Link href="/shop" className={cn('flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-semibold', !lockedCategory ? 'border-primary bg-primary text-primary-foreground' : 'border-border')}>همه</Link>
          {categories.map((category) => <Link key={category.id} href={`/category/${category.id}`} aria-current={lockedCategory?.id === category.id ? 'page' : undefined} className={cn('flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition-colors', lockedCategory?.id === category.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-secondary')}>{category.name}</Link>)}
        </div>
      </nav>

      <div className="container-custom grid gap-7 py-7 lg:grid-cols-[270px_1fr] lg:py-10">
        <aside className="hidden lg:block"><div className="sticky top-28 max-h-[calc(100dvh-8rem)] overflow-y-auto rounded-2xl border border-border bg-card p-5">{filterPanel}</div></aside>
        <div className="min-w-0">
          <div className="mb-4 grid grid-cols-[auto_1fr] items-center gap-2 rounded-2xl border border-border bg-card p-3 sm:flex sm:flex-wrap">
            <Button variant="outline" className="lg:hidden" onClick={() => { setFiltersRendered(true); setFiltersOpen(true); }}><Filter className="size-4" aria-hidden="true" /> فیلترها {activeCount > 0 && <Badge variant="secondary" size="sm">{toPersianDigits(activeCount)}</Badge>}</Button>
            <button
              type="button"
              aria-pressed={Boolean(query.inStock)}
              onClick={() => update({ inStock: query.inStock ? undefined : true })}
              className={cn(
                'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors sm:min-h-10',
                query.inStock
                  ? 'border-secondary bg-secondary text-secondary-foreground'
                  : 'border-border bg-background text-foreground hover:border-secondary/60'
              )}
            >
              <Check className={cn('size-3.5 shrink-0', query.inStock ? 'opacity-100' : 'opacity-40')} aria-hidden="true" />
              <span className="truncate">فقط کالاهای موجود</span>
            </button>
            <p className="hidden items-center gap-2 text-xs text-muted-foreground xl:flex"><ShieldCheck className="size-4 text-secondary" aria-hidden="true" />همه محصولات با ضمانت اصالت</p>
            <div className="col-span-2 flex items-center gap-2 sm:ms-auto sm:col-span-1">
              <Select aria-label="مرتب‌سازی محصولات" value={query.sortBy === 'price' ? query.sortOrder === 'asc' ? 'priceAsc' : 'priceDesc' : query.sortBy} onChange={(event) => {
                const value = event.target.value;
                update(value === 'priceAsc' || value === 'priceDesc' ? { sortBy: 'price', sortOrder: value === 'priceAsc' ? 'asc' : 'desc' } : { sortBy: value as ProductListQuery['sortBy'], sortOrder: 'desc' });
              }} containerClassName="min-w-0 flex-1 sm:w-44 sm:flex-none" options={[{ value: 'popular', label: 'پرفروش‌ترین' }, { value: 'newest', label: 'جدیدترین' }, { value: 'rating', label: 'بالاترین امتیاز' }, { value: 'discount', label: 'بیشترین تخفیف' }, { value: 'priceAsc', label: 'ارزان‌ترین' }, { value: 'priceDesc', label: 'گران‌ترین' }]} />
              <div className="flex shrink-0 rounded-xl border border-border p-1" role="group" aria-label="چیدمان محصولات">
                <Button size="icon-sm" variant={layout === 'grid' ? 'primary' : 'ghost'} aria-label="نمایش شبکه‌ای" aria-pressed={layout === 'grid'} onClick={() => setLayout('grid')}><Grid2X2 className="size-4" aria-hidden="true" /></Button>
                <Button size="icon-sm" variant={layout === 'list' ? 'primary' : 'ghost'} aria-label="نمایش فهرستی" aria-pressed={layout === 'list'} onClick={() => setLayout('list')}><List className="size-4" aria-hidden="true" /></Button>
              </div>
            </div>
          </div>
          <ActiveChips categories={categories} query={query} update={update} lockedCategory={lockedCategory} lockedBrand={lockedBrand} />
          <h2 className="sr-only">
            فهرست محصولات {lockedCategory?.name ?? lockedBrand?.nameFa ?? 'فروشگاه تکنو خان'}
          </h2>
          {result.isLoading ? <ProductSkeletons /> : result.isError ? (
            <div className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed border-border p-8 text-center"><AlertCircle className="mb-4 size-8 text-destructive" aria-hidden="true" /><h2 className="text-xl font-black">دریافت محصولات ناموفق بود</h2><p className="mt-2 text-sm text-muted-foreground">اتصال را بررسی کنید و دوباره تلاش کنید؛ فیلترهای شما حفظ شده‌اند.</p><Button className="mt-5" variant="outline" onClick={() => result.refetch()}><RotateCcw className="size-4" aria-hidden="true" />تلاش دوباره</Button></div>
          ) : result.products.length === 0 ? (
            <div className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed border-border p-8 text-center"><h2 className="text-xl font-black">محصولی با این فیلترها پیدا نشد</h2><p className="mt-2 text-sm text-muted-foreground">بازه قیمت یا برندها را تغییر دهید، یا همه فیلترها را پاک کنید.</p><Button className="mt-5" variant="outline" onClick={clear}><RotateCcw className="size-4" aria-hidden="true" /> پاک کردن فیلترها</Button></div>
          ) : (
            <div className={cn('transition-opacity', result.isFetching && 'opacity-55')} aria-busy={result.isFetching}><ProductGrid products={result.products} layout={layout} priorityCount={2} /></div>
          )}
          {result.pagination && result.pagination.totalPages > 1 && (
            <Pagination
              className="mt-8"
              currentPage={result.pagination.page}
              totalPages={result.pagination.totalPages}
              hrefFor={(page) =>
                `${pathname}${shopQueryToSearchParams(
                  { ...query, page },
                  { skipCategory: Boolean(lockedCategory), skipBrands: Boolean(lockedBrand) }
                )}`
              }
              onPageChange={(page) => {
                update({ page });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}
        </div>
      </div>
      {filtersRendered && (
        <BottomSheet open={filtersOpen} onOpenChange={setFiltersOpen} title="فیلتر محصولات" description={`${toPersianDigits(result.total)} محصول با فیلترهای فعلی`}><div className="py-3">{filterPanel}<Button className="mt-5 w-full" onClick={() => setFiltersOpen(false)}>نمایش نتایج</Button></div></BottomSheet>
      )}
    </div>
  );
}

interface FilterPanelProps {
  categories: ShopCategoryOption[];
  brands: ShopBrandOption[];
  query: ProductListQuery;
  lockedCategory?: ShopCategoryOption;
  lockedBrand?: ShopBrandOption;
  update: (patch: Partial<ProductListQuery>) => void;
  clear: () => void;
}

const PRICE_PRESETS = [
  { label: 'تا ۵۰۰ هزار', max: 500_000 },
  { label: 'تا ۱ میلیون', max: 1_000_000 },
  { label: 'تا ۲ میلیون', max: 2_000_000 },
  { label: 'تا ۵ میلیون', max: 5_000_000 },
] as const;

/** Controlled filter form shared by the desktop sidebar and mobile sheet. */
function FilterPanel({ categories, brands, query, lockedCategory, lockedBrand, update, clear }: FilterPanelProps) {
  const [showAllBrands, setShowAllBrands] = React.useState(false);
  const [brandQuery, setBrandQuery] = React.useState('');

  const toggleFeature = (feature: string, checked: boolean) => {
    const current = query.features ?? [];
    update({ features: checked ? [...current, feature] : current.filter((item) => item !== feature) });
  };

  const filteredBrands = React.useMemo(() => {
    const q = brandQuery.trim().toLowerCase();
    if (!q) return brands;
    return brands.filter(
      (b) => b.nameFa.toLowerCase().includes(q) || b.name.toLowerCase().includes(q)
    );
  }, [brandQuery, brands]);
  const visibleBrands = showAllBrands || brandQuery.trim() ? filteredBrands : filteredBrands.slice(0, 8);

  return (
    <search aria-label="فیلتر محصولات">
      <div className="space-y-5">
        <div className="flex items-center justify-between"><h2 className="font-black">فیلترهای دقیق</h2><Button variant="ghost" size="sm" onClick={clear}><RotateCcw className="size-3.5" aria-hidden="true" /> پاک کردن</Button></div>
        <Input name="search" label="جستجو" type="search" value={query.search ?? ''} maxLength={100} enterKeyHint="search" onChange={(event) => update({ search: event.target.value || undefined })} placeholder="نام یا مشخصه محصول" />

        {/* Highest-value quick toggles surfaced at the top */}
        <div className="space-y-2 rounded-xl border border-border/70 bg-muted/30 p-3">
          <div className="flex min-h-9 items-center justify-between"><span className="text-sm font-semibold">فقط کالاهای موجود</span><Switch checked={query.inStock ?? false} onCheckedChange={(inStock) => update({ inStock: inStock || undefined })} label="فقط کالاهای موجود" /></div>
          <div className="flex min-h-9 items-center justify-between"><span className="text-sm font-semibold">فقط تخفیف‌دار</span><Switch checked={query.deals ?? false} onCheckedChange={(deals) => update({ deals: deals || undefined })} label="فقط تخفیف‌دار" /></div>
        </div>

        {!lockedCategory && <Select name="category" label="دسته‌بندی" value={query.category ?? ''} onChange={(event) => update({ category: event.target.value || undefined })} options={[{ value: '', label: 'همه دسته‌ها' }, ...categories.map((category) => ({ value: category.id, label: category.name }))]} />}

        <div>
          <p className="mb-2 text-sm font-semibold">بازه قیمت (تومان)</p>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {PRICE_PRESETS.map((preset) => {
              const active = query.minPrice === undefined && query.maxPrice === preset.max;
              return (
                <button
                  key={preset.max}
                  type="button"
                  onClick={() => update(active ? { minPrice: undefined, maxPrice: undefined } : { minPrice: undefined, maxPrice: preset.max })}
                  className={cn(
                    'rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                    active ? 'border-secondary bg-secondary/15 text-foreground' : 'border-border text-muted-foreground hover:border-secondary/60 hover:text-foreground'
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          <div className="mb-3 grid grid-cols-2 gap-2">
            <Input name="minPrice" label="حداقل" type="number" inputMode="numeric" min={0} max={SHOP_PRICE_LIMIT} step={100_000} value={query.minPrice ?? ''} onChange={(event) => {
              if (!event.target.value) return update({ minPrice: undefined });
              update({ minPrice: Math.max(0, Math.min(Number(event.target.value), query.maxPrice ?? SHOP_PRICE_LIMIT)) });
            }} />
            <Input name="maxPrice" label="حداکثر" type="number" inputMode="numeric" min={0} max={SHOP_PRICE_LIMIT} step={100_000} value={query.maxPrice ?? ''} onChange={(event) => {
              if (!event.target.value) return update({ maxPrice: undefined });
              update({ maxPrice: Math.max(query.minPrice ?? 0, Math.min(Number(event.target.value), SHOP_PRICE_LIMIT)) });
            }} />
          </div>
          <RangeSlider label="تنظیم دقیق بازه قیمت" min={0} max={SHOP_PRICE_LIMIT} step={100_000} minGap={100_000} value={[query.minPrice ?? 0, query.maxPrice ?? SHOP_PRICE_LIMIT]} onValueChange={([minPrice, maxPrice]) => update({ minPrice, maxPrice })} />
        </div>

        {!lockedBrand && (
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">برند</legend>
            {brands.length > 8 && (
              <Input
                type="search"
                value={brandQuery}
                onChange={(e) => setBrandQuery(e.target.value)}
                placeholder="جستجوی برند..."
                aria-label="جستجوی برند"
                className="mb-2 h-9 text-xs"
              />
            )}
            <div className="space-y-1">
              {visibleBrands.map((brand) => (
                <Checkbox
                  key={brand.id}
                  label={brand.nameFa}
                  checked={query.brands?.includes(brand.name) ?? false}
                  onChange={(event) => {
                    const current = query.brands ?? [];
                    update({ brands: event.target.checked ? [...current, brand.name] : current.filter((item) => item !== brand.name) });
                  }}
                />
              ))}
            </div>
            {!brandQuery.trim() && filteredBrands.length > 8 && (
              <button
                type="button"
                onClick={() => setShowAllBrands((v) => !v)}
                className="mt-2 text-xs font-bold text-secondary hover:underline"
              >
                {showAllBrands ? 'نمایش کمتر' : `مشاهده همه ${toPersianDigits(filteredBrands.length)} برند`}
              </button>
            )}
          </fieldset>
        )}

        <Select name="minRating" label="حداقل امتیاز خریداران" value={String(query.minRating ?? '')} onChange={(event) => update({ minRating: event.target.value ? Number(event.target.value) : undefined })} options={[{ value: '', label: 'همه امتیازها' }, { value: '4', label: '۴ ستاره و بیشتر' }, { value: '4.5', label: '۴٫۵ ستاره و بیشتر' }]} />
        <Select name="minDiscount" label="حداقل درصد تخفیف" value={String(query.minDiscount ?? '')} onChange={(event) => update({ minDiscount: event.target.value ? Number(event.target.value) : undefined })} options={[{ value: '', label: 'همه تخفیف‌ها' }, { value: '5', label: '۵٪ و بیشتر' }, { value: '10', label: '۱۰٪ و بیشتر' }, { value: '15', label: '۱۵٪ و بیشتر' }]} />
        <Select name="minReviews" label="حداقل نظر خریداران" value={String(query.minReviews ?? '')} onChange={(event) => update({ minReviews: event.target.value ? Number(event.target.value) : undefined })} options={[{ value: '', label: 'هر تعداد نظر' }, { value: '1', label: '۱ نظر و بیشتر' }, { value: '3', label: '۳ نظر و بیشتر' }, { value: '5', label: '۵ نظر و بیشتر' }, { value: '10', label: '۱۰ نظر و بیشتر' }]} />
        {FEATURE_GROUPS.map((group) => (
          <fieldset key={group.label}><legend className="mb-2 text-sm font-semibold">{group.label}</legend><div className="space-y-1">{group.options.map((feature) => <Checkbox key={feature} label={feature} checked={query.features?.includes(feature) ?? false} onChange={(event) => toggleFeature(feature, event.target.checked)} />)}</div></fieldset>
        ))}
        <div className="flex min-h-11 items-center justify-between border-t border-border pt-4"><span className="text-sm font-semibold">محصولات ویژه</span><Switch checked={query.featured ?? false} onCheckedChange={(featured) => update({ featured: featured || undefined })} label="فقط محصولات ویژه فروشگاه" /></div>
        <div className="flex min-h-11 items-center justify-between"><span className="text-sm font-semibold">انتخاب سردبیر</span><Switch checked={query.editorChoice ?? false} onCheckedChange={(editorChoice) => update({ editorChoice: editorChoice || undefined })} label="فقط محصولات منتخب سردبیر" /></div>
      </div>
    </search>
  );
}

/** Removable summary of the currently active filter state. */
function ActiveChips({ categories, query, update, lockedCategory, lockedBrand }: Pick<FilterPanelProps, 'categories' | 'query' | 'update' | 'lockedCategory' | 'lockedBrand'>) {
  const hasActive = Boolean(
    (!lockedCategory && query.category) ||
    query.search ||
    (!lockedBrand && query.brands?.length) ||
    query.minPrice !== undefined ||
    query.maxPrice !== undefined ||
    query.minRating !== undefined ||
    query.minDiscount !== undefined ||
    query.minReviews !== undefined ||
    query.inStock ||
    query.deals ||
    query.featured ||
    query.editorChoice ||
    query.features?.length
  );
  if (!hasActive) return null;
  return (
    <div className="mb-4 flex flex-wrap gap-2" role="region" aria-label="فیلترهای فعال">
      {!lockedCategory && query.category && <Chip label={categories.find((category) => category.id === query.category)?.name ?? query.category} onRemove={() => update({ category: undefined })} />}
      {query.search && <Chip label={`جستجو: ${query.search}`} onRemove={() => update({ search: undefined })} />}
      {!lockedBrand && query.brands?.map((brand) => <Chip key={brand} label={brand} onRemove={() => update({ brands: query.brands?.filter((item) => item !== brand) })} />)}
      {(query.minPrice !== undefined || query.maxPrice !== undefined) && <Chip label="بازه قیمت" onRemove={() => update({ minPrice: undefined, maxPrice: undefined })} />}
      {query.minRating !== undefined && <Chip label={`امتیاز ${toPersianDigits(query.minRating)}+`} onRemove={() => update({ minRating: undefined })} />}
      {query.minDiscount !== undefined && <Chip label={`تخفیف ${toPersianDigits(query.minDiscount)}٪+`} onRemove={() => update({ minDiscount: undefined })} />}
      {query.minReviews !== undefined && <Chip label={`${toPersianDigits(query.minReviews)} نظر و بیشتر`} onRemove={() => update({ minReviews: undefined })} />}
      {query.inStock && <Chip label="فقط موجود" onRemove={() => update({ inStock: undefined })} />}
      {query.deals && <Chip label="فقط تخفیف‌دار" onRemove={() => update({ deals: undefined })} />}
      {query.featured && <Chip label="محصولات ویژه" onRemove={() => update({ featured: undefined })} />}
      {query.editorChoice && <Chip label="انتخاب سردبیر" onRemove={() => update({ editorChoice: undefined })} />}
      {query.features?.map((feature) => <Chip key={feature} label={feature} onRemove={() => update({ features: query.features?.filter((item) => item !== feature) })} />)}
    </div>
  );
}

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return <Badge variant="outline" className="gap-1 py-1.5">{label}<button type="button" onClick={onRemove} className="-m-2 flex size-11 cursor-pointer items-center justify-center rounded-full hover:bg-muted" aria-label={`حذف فیلتر ${label}`}><X className="size-3" aria-hidden="true" /></button></Badge>;
}

function ProductSkeletons() {
  return <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4" role="status" aria-label="در حال بارگذاری محصولات">{Array.from({ length: 8 }, (_, index) => <div key={index} className="rounded-2xl border border-border p-3"><Skeleton className="aspect-square w-full rounded-xl" /><Skeleton className="mt-4 h-4 w-2/3" /><Skeleton className="mt-3 h-4 w-1/3" /><Skeleton className="mt-4 h-10 w-full" /></div>)}</div>;
}

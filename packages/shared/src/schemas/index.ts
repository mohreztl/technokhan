// Zod schemas shared by the web forms and the API validation
import { z } from 'zod';
import { toEnglishDigits } from '../utils/digits';
import { normalizeTrackingCode } from '../utils/tracking';

export { faErrorMap } from './error-map';

const IRAN_MOBILE = /^09\d{9}$/;

/** Accepts Persian/Arabic digits, spaces and dashes; normalizes to 09XXXXXXXXX */
export const phoneSchema = z
  .string()
  .transform((v) => toEnglishDigits(v).replace(/[\s-]/g, ''))
  .refine((v) => IRAN_MOBILE.test(v), { message: 'شماره موبایل باید با ۰۹ شروع شود و ۱۱ رقم باشد' });

export const postalCodeSchema = z
  .string()
  .transform((v) => toEnglishDigits(v).replace(/[\s-]/g, ''))
  .refine((v) => /^\d{10}$/.test(v), { message: 'کد پستی باید ۱۰ رقم باشد' });

export const otpCodeSchema = z
  .string()
  .transform((v) => toEnglishDigits(v).replace(/\s/g, ''))
  .refine((v) => /^\d{6}$/.test(v), { message: 'کد تأیید باید ۶ رقم باشد' });

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export const sendOTPSchema = z.object({
  phoneNumber: phoneSchema,
});

export const verifyOTPSchema = z.object({
  phoneNumber: phoneSchema,
  code: otpCodeSchema,
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'نام باید حداقل ۲ حرف باشد').max(60).optional(),
  email: z
    .string()
    .trim()
    .email('ایمیل نامعتبر است')
    .optional()
    .or(z.literal('').transform(() => undefined)),
});

// ---------------------------------------------------------------------------
// Username + password auth (alongside OTP; WordPress migration fills these)
// ---------------------------------------------------------------------------

export const usernameSchema = z
  .string()
  .trim()
  .min(3, 'نام کاربری باید حداقل ۳ کاراکتر باشد')
  .max(32, 'نام کاربری نمی‌تواند بیشتر از ۳۲ کاراکتر باشد')
  .regex(/^[A-Za-z0-9_.-]+$/, 'نام کاربری فقط می‌تواند شامل حروف انگلیسی، عدد، نقطه، خط تیره و زیرخط باشد')
  .transform((v) => v.toLowerCase());

export const passwordSchema = z
  .string()
  .min(8, 'رمز عبور باید حداقل ۸ کاراکتر باشد')
  .max(72, 'رمز عبور نمی‌تواند بیشتر از ۷۲ کاراکتر باشد');

export const loginPasswordSchema = z.object({
  username: z.string().trim().min(1, 'نام کاربری را وارد کنید').max(64, 'نام کاربری بیش از حد طولانی است'),
  password: z.string().min(1, 'رمز عبور را وارد کنید').max(128, 'رمز عبور بیش از حد طولانی است'),
});

export const registerSchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
  phoneNumber: phoneSchema,
  code: otpCodeSchema,
  name: z.string().trim().min(2, 'نام باید حداقل ۲ حرف باشد').max(60).optional(),
});

// ---------------------------------------------------------------------------
// Addresses / orders
// ---------------------------------------------------------------------------

export const shippingMethodSchema = z.enum(['pishtaz', 'tehran_express', 'tehran_courier_cod']);

export const shippingAddressSchema = z.object({
  fullName: z.string().trim().min(3, 'نام و نام خانوادگی را کامل وارد کنید').max(80),
  phoneNumber: phoneSchema,
  province: z.string().trim().min(2, 'استان را انتخاب کنید'),
  city: z.string().trim().min(2, 'شهر را وارد کنید'),
  address: z.string().trim().min(10, 'آدرس باید حداقل ۱۰ حرف باشد').max(300),
  postalCode: postalCodeSchema,
  isDefault: z.boolean().optional(),
  shippingMethod: shippingMethodSchema.optional(),
});

export const paymentMethodSchema = z.enum(['zarinpal', 'cod']);

export const couponCodeSchema = z
  .string()
  .trim()
  .transform((v) => toEnglishDigits(v).toUpperCase())
  .refine((v) => /^[A-Z0-9_-]{3,20}$/.test(v), { message: 'کد تخفیف نامعتبر است' });

export const createOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1).max(50),
        unitPrice: z.number().int().min(0).optional(),
        selection: z.object({
          colorName: z.string().trim().max(60).optional(),
          warrantyId: z.string().trim().max(80).optional(),
          warrantyTitle: z.string().trim().max(120).optional(),
        }).optional(),
      })
    )
    .min(1, 'سبد خرید خالی است')
    .max(50, 'حداکثر ۵۰ ردیف کالا در هر سفارش مجاز است'),
  shippingAddress: shippingAddressSchema,
  shippingMethod: shippingMethodSchema.default('pishtaz'),
  paymentMethod: paymentMethodSchema.default('zarinpal'),
  couponCode: couponCodeSchema.optional(),
  notes: z.string().trim().max(500).optional(),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(['pending', 'processing', 'shipped', 'delivered', 'cancelled']),
  /** The courier's consignment number. The order's own code is never editable. */
  shipmentCode: z.string().trim().max(60).optional(),
});

// ---------------------------------------------------------------------------
// Contact / reviews
// ---------------------------------------------------------------------------

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'نام باید حداقل ۲ حرف باشد').max(80),
  phone: phoneSchema,
  email: z
    .string()
    .trim()
    .email('ایمیل نامعتبر است')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  subject: z.string().trim().min(2, 'موضوع را وارد کنید').max(120),
  message: z.string().trim().min(10, 'پیام باید حداقل ۱۰ حرف باشد').max(2000),
});

/**
 * Public tracking lookup. The phone number is required as a second factor: a
 * tracking code is short and guessable, and the record behind it is somebody's.
 */
export const trackSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'کد پیگیری را وارد کنید')
    .max(32)
    .transform((v) => normalizeTrackingCode(v))
    .refine((v) => v !== '', 'کد پیگیری معتبر نیست (مثل OR-9726DQ)'),
  phoneNumber: phoneSchema,
});

export const stockAlertSchema = z.object({
  phoneNumber: phoneSchema,
});

// ---------------------------------------------------------------------------
// Admin: coupons and site settings
// ---------------------------------------------------------------------------

const HHMM_RANGE = /^([01]\d|2[0-3]):[0-5]\d - ([01]\d|2[0-3]):[0-5]\d$/;
const YMD = /^\d{4}-\d{2}-\d{2}$/;

/** The coupon's bare fields, unrefined — admin forms extend this. */
export const couponFields = z.object({
  code: z
    .string()
    .trim()
    .min(3, 'کد باید حداقل ۳ کاراکتر باشد')
    .max(32)
    .regex(/^[A-Za-z0-9_-]+$/, 'فقط حروف انگلیسی، عدد، خط تیره و زیرخط مجاز است')
    .transform((v) => v.toUpperCase()),
  type: z.enum(['percent', 'fixed'], { error: () => ({ message: 'نوع تخفیف را انتخاب کنید' }) }),
  value: z.number({ error: 'مقدار تخفیف را وارد کنید' }).positive('مقدار تخفیف باید بیشتر از صفر باشد'),
  description: z.string().trim().min(3, 'توضیح کوتاهی بنویسید').max(160),
  minTotal: z.number().min(0).optional(),
  maxDiscount: z.number().min(0).optional(),
  expiresAt: z.string().trim().min(1).optional(),
  isActive: z.boolean().default(true),
  usageLimit: z.number().int().positive().optional(),
});

/**
 * A percentage over 100 would hand money back. Written to tolerate missing
 * fields so the same rule can guard a partial update; when an edit changes only
 * one of the pair the route re-checks the merged coupon.
 */
const withinPercentCap = (c: { type?: 'percent' | 'fixed'; value?: number }) =>
  c.type !== 'percent' || c.value == null || c.value <= 100;

const PERCENT_CAP_ERROR = {
  message: 'درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد',
  path: ['value'],
};

export const couponSchema = couponFields.refine(withinPercentCap, PERCENT_CAP_ERROR);

// zod 4 still evaluates `.default(...)` on omitted keys after `.partial()`, which
// silently wipes existing DB fields on partial PUT updates. Unwrap defaults
// before marking each field optional so omitted keys stay absent.
type StripDefault<T extends z.ZodType> = T extends z.ZodDefault<infer Inner> ? Inner : T;
type PartialWithoutDefaults<S extends Record<string, z.ZodType>> = {
  [K in keyof S]: z.ZodOptional<StripDefault<S[K]>>;
};

function partialWithoutDefaults<S extends Record<string, z.ZodType>>(
  schema: z.ZodObject<S>
): z.ZodObject<PartialWithoutDefaults<S>> {
  const next: Record<string, z.ZodType> = {};
  for (const [key, field] of Object.entries(schema.shape)) {
    const unwrapped = field instanceof z.ZodDefault ? (field.removeDefault() as z.ZodType) : field;
    next[key] = unwrapped.optional();
  }
  return z.object(next as PartialWithoutDefaults<S>);
}

// zod 4 refuses `.partial()` on a refined object, so the update schema starts
// from the bare fields and re-applies the rule.
export const couponUpdateSchema = partialWithoutDefaults(couponFields).refine(
  withinPercentCap,
  PERCENT_CAP_ERROR
);

export const siteSettingsSchema = z.object({
  closedWeekdays: z.array(z.number().int().min(0).max(6)).max(7).default([]),
  closedDates: z.array(z.string().regex(YMD, 'تاریخ باید به شکل YYYY-MM-DD باشد')).max(120).default([]),
  timeSlots: z
    .array(z.string().trim().regex(HHMM_RANGE, 'بازه باید به شکل «۰۸:۰۰ - ۱۰:۰۰» باشد'))
    .max(24)
    .default([]),
  phone: z.string().trim().max(40).default(''),
  mobile: z.string().trim().max(40).default(''),
  email: z.string().trim().max(120).default(''),
  address: z.string().trim().max(240).default(''),
  workingHours: z.string().trim().max(120).default(''),
  instagram: z.string().trim().max(200).default(''),
  telegram: z.string().trim().max(200).default(''),
  whatsapp: z.string().trim().max(200).default(''),
  /** Footer trust-license embed snippets; empty hides the badge */
  enamadHtml: z.string().trim().max(4000).default(''),
  samandehiHtml: z.string().trim().max(4000).default(''),
  asnafHtml: z.string().trim().max(4000).default(''),
});

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(5, 'نظر شما باید حداقل ۵ حرف باشد').max(1000),
});

// ---------------------------------------------------------------------------
// Admin catalog
// ---------------------------------------------------------------------------

const imagePath = z
  .string()
  .min(1)
  .refine((v) => (v.startsWith('/') && !v.startsWith('//')) || /^https?:\/\//.test(v), {
    message: 'مسیر تصویر نامعتبر است',
  });

export const adminProductSchema = z.object({
  id: z.string().min(1).optional(),
  slug: z.string().trim().min(2).max(160).optional(),
  name: z.string().trim().min(2),
  nameEn: z.string().trim().min(2),
  description: z.string().trim().min(10),
  descriptionEn: z.string().trim().min(10),
  shortDescription: z.string().trim().max(240).optional(),
  seoTitle: z.string().trim().max(120).optional().nullable(),
  seoDescription: z.string().trim().max(260).optional().nullable(),
  seoLocked: z.boolean().optional(),
  price: z.number().positive(),
  discountPrice: z.number().positive().optional().nullable(),
  category: z.string().min(1),
  images: z.array(imagePath).default([]),
  stock: z.number().int().min(0).default(0),
  featured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  brand: z.string().trim().max(60).optional(),
  sku: z.string().trim().max(40).optional(),
  features: z.array(z.string()).default([]),
  specifications: z.array(z.object({ label: z.string(), value: z.string() })).default([]),
  tags: z.array(z.string().trim().min(1)).default([]),
  colors: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40),
        name: z.string().trim().min(1).max(40),
        hex: z.string().trim().regex(/^#[0-9a-fA-F]{3,8}$/, 'کد رنگ نامعتبر است'),
        image: imagePath.optional(),
      })
    )
    .max(20)
    .optional(),
  warranties: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40),
        title: z.string().trim().min(1).max(100),
        months: z.number().int().min(0).max(120),
        priceDelta: z.number().min(0).max(500_000_000),
      })
    )
    .max(10)
    .optional(),
  editorChoice: z.boolean().optional(),
  dealEndsAt: z.string().datetime().optional().nullable().or(z.literal('').transform(() => null)),
});

export const adminProductUpdateSchema = partialWithoutDefaults(adminProductSchema);

export const idParamSchema = z.object({ id: z.string().min(1, 'شناسه نامعتبر است') });

export const articleSlug = z
  .string()
  .trim()
  .min(2, 'اسلاگ کوتاه است')
  .max(160)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'اسلاگ فقط می‌تواند شامل حروف انگلیسی کوچک، عدد و خط تیره باشد');

export const articleFaqItemSchema = z.object({
  question: z.string().trim().min(3).max(300),
  answer: z.string().trim().min(5).max(2000),
});

export const adminArticleSchema = z.object({
  slug: articleSlug.optional(),
  title: z.string().trim().min(2, 'عنوان کوتاه است').max(200),
  excerpt: z.string().trim().max(500).optional(),
  content: z.string().trim().min(10, 'متن مقاله کوتاه است').max(200_000, 'متن مقاله بیش از حد مجاز است'),
  category: z.string().trim().min(1).max(60).default('دانش فنی'),
  coverImage: imagePath.optional().nullable(),
  tags: z.array(z.string().trim().min(1)).default([]),
  author: z.string().trim().max(80).optional(),
  seoTitle: z.string().trim().max(120).optional().nullable(),
  seoDescription: z.string().trim().max(260).optional().nullable(),
  relatedProductIds: z.array(z.string().trim().min(1)).optional(),
  faq: z.array(articleFaqItemSchema).max(15).optional().nullable(),
  isAutoGenerated: z.boolean().optional(),
  publishedAt: z.coerce.date().optional(),
  isActive: z.boolean().default(true),
});

export const seoRedirectSchema = z.object({
  sourcePath: z
    .string()
    .trim()
    .min(2, 'مسیر مبدأ را وارد کنید')
    .max(300)
    .refine((v) => v.startsWith('/'), { message: 'مسیر مبدأ باید با / شروع شود' }),
  targetPath: z
    .string()
    .trim()
    .min(1, 'مسیر مقصد را وارد کنید')
    .max(300)
    .refine(
      (v) =>
        (v.startsWith('/') && !v.startsWith('//')) ||
        /^https:\/\/(www\.)?technokhan\.com(\/|$)/i.test(v),
      {
        message: 'مسیر مقصد باید مسیر داخلی (شروع با /) یا آدرس معتبر technokhan.com باشد',
      }
    ),
  statusCode: z.number().int().refine((v) => v === 301 || v === 302, {
    message: 'کد وضعیت باید ۳۰۱ یا ۳۰۲ باشد',
  }).default(301),
  reason: z.string().trim().max(60).default('manual'),
  isActive: z.boolean().default(true),
});

export type SeoRedirectInput = z.infer<typeof seoRedirectSchema>;

export const adminArticleUpdateSchema = partialWithoutDefaults(adminArticleSchema);

export const adminArticleQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().min(1).max(100).optional(),
  category: z.string().trim().min(1).optional(),
  isActive: z.enum(['true', 'false']).optional(),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
});

export type SendOTPInput = z.infer<typeof sendOTPSchema>;
export type VerifyOTPInput = z.infer<typeof verifyOTPSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type LoginPasswordInput = z.infer<typeof loginPasswordSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ShippingAddressInput = z.infer<typeof shippingAddressSchema>;
export type CreateOrderSchemaInput = z.infer<typeof createOrderSchema>;
export type ContactSchemaInput = z.infer<typeof contactSchema>;
export type TrackInput = z.infer<typeof trackSchema>;
export type StockAlertInput = z.infer<typeof stockAlertSchema>;
export type CouponInput = z.infer<typeof couponSchema>;
export type SiteSettingsInput = z.infer<typeof siteSettingsSchema>;
export type AdminProductInput = z.infer<typeof adminProductSchema>;
export type AdminArticleInput = z.infer<typeof adminArticleSchema>;

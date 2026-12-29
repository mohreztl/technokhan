import crypto from 'node:crypto';
import dotenv from 'dotenv';

// Load .env before anything reads process.env (this module is imported first by server.ts).
// `quiet` suppresses the "injected env (n) from .env" banner dotenv 17 started
// printing, which lands on stdout ahead of the logger and breaks JSON log parsing.
dotenv.config({ quiet: true });

const env = process.env;
const nodeEnv = env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

function int(value: string | undefined, fallback: number): number {
  const n = parseInt(value || '', 10);
  return Number.isFinite(n) ? n : fallback;
}

function float(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return value !== undefined && value !== '' && Number.isFinite(n) ? n : fallback;
}

const webUrl = (env.WEB_URL || 'http://localhost:3000').replace(/\/$/, '');
const zarinpalMerchantId = (env.ZARINPAL_MERCHANT_ID || '').trim();
const zibalMerchantId = (env.ZIBAL_MERCHANT || env.ZIBAL_MERCHANT_ID || '').trim();
const requestedProvider = (env.PAYMENT_PROVIDER || '').trim().toLowerCase();
const paymentProvider: 'zarinpal' | 'zibal' =
  requestedProvider === 'zibal'
    ? 'zibal'
    : requestedProvider === 'zarinpal'
    ? 'zarinpal'
    : zibalMerchantId && !zarinpalMerchantId
    ? 'zibal'
    : 'zarinpal';

export const config = {
  env: nodeEnv,
  isProduction,
  port: int(env.PORT, 5000),
  host: env.HOST || '0.0.0.0',
  databaseUrl: env.DATABASE_URL || '',
  jwtSecret: env.JWT_SECRET || '',
  jwtExpiresIn: env.JWT_EXPIRES_IN || '7d',
  allowedOrigins: (env.ALLOWED_ORIGINS || 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  webUrl,
  /** Storefront brand used in SMS copy — per project (technokhan / aryatechno) */
  brandName: env.SMS_BRAND_NAME || 'تکنو خان',
  paymentCallbackUrl: env.PAYMENT_CALLBACK_URL || `${webUrl}/checkout/callback`,
  payment: {
    /** zarinpal or zibal (auto-detected from configured merchant if PAYMENT_PROVIDER is unset) */
    provider: paymentProvider,
  },
  zarinpal: {
    merchantId: zarinpalMerchantId,
    sandbox: false,
  },
  zibal: {
    merchantId: zibalMerchantId,
    timeoutMs: int(env.ZIBAL_TIMEOUT_MS, 15_000),
  },
  sms: {
    /** mellipayamak (default) or kavenegar — both stay implemented */
    provider: (env.SMS_PROVIDER || 'mellipayamak').toLowerCase() === 'kavenegar' ? 'kavenegar' : 'mellipayamak',
    mellipayamak: {
      username: env.MELIPAYAMAK_USERNAME || '',
      password: env.MELIPAYAMAK_PASSWORD || '',
      from: env.MELIPAYAMAK_FROM || '',
      /** Pattern-OTP body id; empty sends a plain SMS instead */
      otpBodyId: int(env.MELIPAYAMAK_OTP_BODY_ID, 0),
    },
    kavenegar: {
      apiKey: env.KAVENEGAR_API_KEY || '',
      sender: env.KAVENEGAR_SENDER || '',
    },
  },
  /** Sepidar accounting (همکاران سیستم) — the product/stock source of truth */
  sepidar: {
    baseUrl: (env.SEPIDAR_BASE_URL || '').replace(/\/$/, ''),
    username: env.SEPIDAR_USERNAME || '',
    password: env.SEPIDAR_PASSWORD || '',
    /** SaleTypeCode in Sepidar (8 = TechnoKhan retail price list) */
    priceListId: int(env.SEPIDAR_PRICE_LIST_ID, 8),
    stockCode: int(env.SEPIDAR_STOCK_CODE, 1),
    priceMarkupPercent: float(env.SEPIDAR_PRICE_MARKUP_PERCENT, 0),
    /** Prices below this Toman threshold (e.g. 0 or 0.1 Toman / 1 Rial placeholders) are treated as unpriced */
    minValidPrice: float(env.SEPIDAR_MIN_VALID_PRICE, 1_000),
    timeoutMs: int(env.SEPIDAR_TIMEOUT_MS, 15_000),
    sync: {
      enabled: env.SEPIDAR_SYNC_ENABLED !== 'false',
      hour: Math.min(23, Math.max(0, int(env.SEPIDAR_SYNC_HOUR, 3))),
      minute: Math.min(59, Math.max(0, int(env.SEPIDAR_SYNC_MINUTE, 15))),
      timezone: env.SEPIDAR_SYNC_TIMEZONE || env.BOOKING_TIMEZONE || 'Asia/Tehran',
      autoCreateNew: env.SEPIDAR_AUTO_CREATE_NEW !== 'false',
      autoActivateNew: env.SEPIDAR_AUTO_ACTIVATE_NEW === 'true',
      staleHours: Math.max(1, int(env.SEPIDAR_SYNC_STALE_HOURS, 24)),
    },
  },
  /** Basalam marketplace seller account & Sepidar SaleType 1 sync */
  basalam: {
    token: env.BASALAM_TOKEN || '',
    vendorId: env.BASALAM_VENDOR_ID || '',
    apiUrl: (env.BASALAM_API_URL || 'https://openapi.basalam.com').replace(/\/$/, ''),
    orderApiUrl: (env.BASALAM_ORDER_API_URL || 'https://order-processing.basalam.com').replace(/\/$/, ''),
    timeoutMs: int(env.BASALAM_TIMEOUT_MS, 20_000),
    /** Default Sepidar SaleTypeCode for Basalam pricing (1 = قیمت تایپ ۱) */
    sepidarPriceListId: Math.max(1, int(env.BASALAM_SEPIDAR_PRICE_LIST_ID, 1)),
    priceMarkupPercent: float(env.BASALAM_PRICE_MARKUP_PERCENT, 0),
    syncEnabled: env.BASALAM_SYNC_ENABLED !== 'false',
    syncHour: Math.min(23, Math.max(0, int(env.BASALAM_SYNC_HOUR, 3))),
    syncMinute: Math.min(59, Math.max(0, int(env.BASALAM_SYNC_MINUTE, 40))),
    syncTimezone: env.BASALAM_SYNC_TIMEZONE || env.BOOKING_TIMEZONE || 'Asia/Tehran',
    autoCreateNew: env.BASALAM_AUTO_CREATE_NEW === 'true',
    minHighPriceToman: Math.max(0, int(env.BASALAM_MIN_HIGH_PRICE_TOMAN, 5_000_000)),
    fallbackToSitePrice: env.BASALAM_FALLBACK_TO_SITE_PRICE !== 'false',
  },
  /** SEO automation, on-demand ISR revalidation and IndexNow configuration */
  seo: {
    siteUrl: (env.SITE_URL || env.NEXT_PUBLIC_SITE_URL || webUrl || 'https://technokhan.com').replace(/\/$/, ''),
    internalWebUrl: (env.INTERNAL_WEB_URL || (isProduction ? 'http://web:3000' : 'http://localhost:3000')).replace(/\/$/, ''),
    revalidateSecret:
      env.REVALIDATE_SECRET ||
      crypto
        .createHash('sha256')
        .update(`tk-revalidate:${env.JWT_SECRET || 'technokhan-dev-secret'}`)
        .digest('hex')
        .slice(0, 32),
    indexNowKey: (env.INDEXNOW_KEY || '94034k8fhd2026technokhanindexnow').replace(/[^a-zA-Z0-9-]/g, ''),
    gaMeasurementId: (env.NEXT_PUBLIC_GA_MEASUREMENT_ID || env.GA_MEASUREMENT_ID || '').trim(),
    cronEnabled: env.SEO_CRON_ENABLED !== 'false',
    cronIntervalHours: Math.max(1, int(env.SEO_CRON_INTERVAL_HOURS, 6)),
  },
  /** Demo OTP accepted only in development/test (empty = disabled) */
  otpDevBypassCode:
    nodeEnv === 'development' || nodeEnv === 'test' ? env.OTP_DEV_BYPASS_CODE || '' : '',
  adminPhone: env.ADMIN_PHONE || '09120000000',
  /** IANA timezone used for "today"/"past slot" booking rules */
  bookingTimezone: env.BOOKING_TIMEZONE || 'Asia/Tehran',
  rateLimit: {
    global: {
      max: int(env.RATE_LIMIT_MAX, 300),
      timeWindow: env.RATE_LIMIT_WINDOW || '1 minute',
    },
    contact: { max: 5, timeWindow: '15 minutes' },
    otp: { max: 10, timeWindow: '15 minutes' },
    coupon: { max: 20, timeWindow: '15 minutes' },
    stockAlert: { max: 10, timeWindow: '15 minutes' },
    paymentVerify: { max: 30, timeWindow: '15 minutes' },
  },
} as const;

/** Test/demo gateway is disabled; real gateway credentials are always required. */
export const isDemoGateway = (): boolean => false;

export const hasPaymentCredentials = (): boolean => {
  if (config.payment.provider === 'zibal') {
    return Boolean(config.zibal.merchantId && config.zibal.merchantId.toLowerCase() !== 'zibal');
  }
  return Boolean(config.zarinpal.merchantId);
};

export const hasSmsCredentials = (): boolean =>
  config.sms.provider === 'kavenegar'
    ? Boolean(config.sms.kavenegar.apiKey && config.sms.kavenegar.sender)
    : Boolean(config.sms.mellipayamak.username && config.sms.mellipayamak.password);

export const hasSepidarCredentials = (): boolean =>
  Boolean(config.sepidar.baseUrl && config.sepidar.username && config.sepidar.password);

export const hasBasalamCredentials = (): boolean =>
  Boolean(config.basalam.token && config.basalam.vendorId);

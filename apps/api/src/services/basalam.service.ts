import axios, { AxiosInstance } from 'axios';
import { config } from '../config';
import { logger } from '../lib/logger';

/**
 * Official Basalam (باسلام) OpenAPI v1 client (`https://openapi.basalam.com`).
 *
 * Important currency convention verified against live booth 1594985:
 *   - All Basalam API monetary fields (`price`, `primary_price`) are in **Rials** (Toman * 10).
 *   - TechnoKhan stores prices in **Toman**. Always use `tomanToRial()` / `rialToToman()`.
 */

export const BASALAM_PRODUCT_STATUS = {
  PUBLISHED: 2976,
  UNPUBLISHED: 3790,
  PENDING_APPROVAL: 3568,
} as const;

export const BASALAM_VENDOR_STATUS = {
  ACTIVE: 2987,
  DISABLED: 2988,
} as const;

export const BASALAM_CATEGORY_IDS = {
  // Beauty & personal care (آرایشی و بهداشتی > لوازم شخصی برقی / آرایش مو)
  HAIR_DRYER: 497,
  HAIR_STYLER: 458,
  TRIMMER_SHAVER: 500,
  BODY_GROOMING: 499,
  MASSAGER: 430,
  // Home appliances (خانه و آشپزخانه > لوازم برقی)
  OTHER_HOME_APPLIANCE: 1122,
  // Speakers & audio (کالای دیجیتال)
  SPEAKER: 885,
  WIRELESS_EARBUDS: 1137,
  WIRED_EARPHONES: 1132,
  // Chargers, cables, power & mobile accessories
  CHARGER: 866,
  MOBILE_CABLE: 869,
  AUX_HDMI_CABLE: 898,
  HDMI_DONGLE: 891,
  ADAPTER_OTG_HUB: 899,
  POWER_STRIP: 900,
  POWERBANK: 1010,
  PHONE_CASE_COVER: 867,
  SCREEN_PROTECTOR: 868,
  PHONE_HOLDER: 872,
  OTHER_MOBILE_ACCESSORY: 879,
  BATTERY: 923,
  // Computer, gaming, wearables & storage
  KEYBOARD: 881,
  MOUSE: 882,
  GAMEPAD: 833,
  SMARTWATCH: 903,
  FLASH_MEMORY: 916,
  MEMORY_CARD: 921,
} as const;

export function tomanToRial(toman: number): number {
  if (!Number.isFinite(toman) || toman <= 0) return 0;
  return Math.round(toman * 10);
}

export function rialToToman(rial: number): number {
  if (!Number.isFinite(rial) || rial <= 0) return 0;
  return Math.round(rial / 10);
}

/**
 * Maps a TechnoKhan product title + category to an official Basalam leaf `category_id`.
 * Verified against live `GET https://openapi.basalam.com/v1/categories`.
 */
export function resolveBasalamCategoryId(name: string, category?: string | null): number {
  const text = `${name} ${category ?? ''}`.replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLowerCase();

  // Beauty / personal care (priority check so Hiska beauty devices map cleanly into Beauty)
  if (/سشوار|hair\s*dryer/.test(text)) return BASALAM_CATEGORY_IDS.HAIR_DRYER;
  if (/اتو\s*مو|برس\s*(حرارتی|گرد|صاف)|فر\s*کن|حالت\s*دهنده\s*مو|ویو\s*مو/.test(text)) {
    return BASALAM_CATEGORY_IDS.HAIR_STYLER;
  }
  if (/ماشین\s*اصلاح|ریش\s*تراش|خط\s*زن|موزن/.test(text)) return BASALAM_CATEGORY_IDS.TRIMMER_SHAVER;
  if (/اپیلاتور|اصلاح\s*بدن|بند\s*انداز/.test(text)) return BASALAM_CATEGORY_IDS.BODY_GROOMING;
  if (/ماساژور|بخور\s*صورت/.test(text)) return BASALAM_CATEGORY_IDS.MASSAGER;
  if (/وکیوم\s*سیلر|پلمپ|رطوبت\s*ساز/.test(text)) return BASALAM_CATEGORY_IDS.OTHER_HOME_APPLIANCE;

  // Speakers
  if (/اسپیکر|ساندبار|پارتی\s*باکس|بلندگو|speaker|sound\s*bar/.test(text)) {
    return BASALAM_CATEGORY_IDS.SPEAKER;
  }

  // Power & charging
  if (/پاور\s*بانک|پاوربانک|power\s*bank/.test(text)) return BASALAM_CATEGORY_IDS.POWERBANK;
  if (/چند\s*راهی|سه\s*راهی|محافظ\s*(برق|هوشمند)/.test(text)) return BASALAM_CATEGORY_IDS.POWER_STRIP;
  if (/باتری|باطری|آلکالاین|\baaa\b|\baa\b/.test(text)) return BASALAM_CATEGORY_IDS.BATTERY;
  if (/شارژر|آداپتور|کلگی|فندکی/.test(text)) return BASALAM_CATEGORY_IDS.CHARGER;

  // Cables, OTG, Hubs & HDMI dongles
  if (/دانگل\s*hdmi|hdmi\s*dongle/.test(text)) return BASALAM_CATEGORY_IDS.HDMI_DONGLE;
  if (/hdmi|aux|کابل\s*صدا|کابل\s*تصویر/.test(text)) return BASALAM_CATEGORY_IDS.AUX_HDMI_CABLE;
  if (/مبدل|تبدیل|otg|هاب\s*usb|هاب\s*تایپ|دانگل/.test(text)) return BASALAM_CATEGORY_IDS.ADAPTER_OTG_HUB;
  if (/کابل|سیم\s*شارژ/.test(text)) return BASALAM_CATEGORY_IDS.MOBILE_CABLE;

  // Audio (check wireless/Bluetooth keywords broadly before wired fallback)
  if (
    /ایرپاد|دورگردنی|tws|anc|pods/.test(text) ||
    (/(هدفون|هدست|هندزفری)/.test(text) && /بلوتوث|بی.?سیم|wireless/.test(text))
  ) {
    return BASALAM_CATEGORY_IDS.WIRELESS_EARBUDS;
  }
  if (/هندزفری|هدفون|هدست/.test(text)) return BASALAM_CATEGORY_IDS.WIRED_EARPHONES;

  // Gaming, PC, wearables & storage (check Keyboard & Mouse BEFORE Gamepad so gaming keyboards map to Keyboard)
  if (/کیبورد|صفحه\s*کلید|keyboard/.test(text)) return BASALAM_CATEGORY_IDS.KEYBOARD;
  if (/ماوس|موس\s|mouse/.test(text)) return BASALAM_CATEGORY_IDS.MOUSE;
  if (/دسته\s*بازی|گیم\s*پد|gamepad/.test(text)) return BASALAM_CATEGORY_IDS.GAMEPAD;
  if (/ساعت\s*هوشمند|مچ\s*بند\s*هوشمند|smart\s*watch|واچ/.test(text)) return BASALAM_CATEGORY_IDS.SMARTWATCH;
  if (/فلش\s*مموری|flash/.test(text)) return BASALAM_CATEGORY_IDS.FLASH_MEMORY;
  if (/کارت\s*حافظه|مموری|microsd/.test(text)) return BASALAM_CATEGORY_IDS.MEMORY_CARD;

  // Mobile accessories (screen protectors, holders, lanyards/wallets, cases)
  if (/گلس|محافظ\s*(صفحه|لنز|دوربین)/.test(text)) return BASALAM_CATEGORY_IDS.SCREEN_PROTECTOR;
  if (/هولدر|پایه\s*نگهدارنده/.test(text)) return BASALAM_CATEGORY_IDS.PHONE_HOLDER;
  if (/جاکارتی|جا\s*کارتی|بند\s*آویز|آویز\s*موبایل/.test(text)) {
    return BASALAM_CATEGORY_IDS.OTHER_MOBILE_ACCESSORY;
  }

  // Default mobile accessory category
  return BASALAM_CATEGORY_IDS.PHONE_CASE_COVER;
}

/** True when a product belongs to the user's Beauty, Speaker, or High-Price Basalam priority cohort. */
export function isBasalamPriorityCohort(
  item: { name: string; category?: string | null; priceToman?: number },
  minHighPriceToman = config.basalam.minHighPriceToman
): 'beauty' | 'speaker' | 'high_price' | null {
  const text = `${item.name} ${item.category ?? ''}`.replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLowerCase();
  if (/سشوار|اتو\s*مو|برس\s*(حرارتی|گرد|صاف)|فر\s*کن|حالت\s*دهنده|ماشین\s*اصلاح|ریش\s*تراش|ماساژور|رطوبت\s*ساز|بخور|بیوتی/.test(text)) {
    return 'beauty';
  }
  if (/اسپیکر|ساندبار|پارتی\s*باکس|بلندگو|speaker|sound\s*bar/.test(text)) {
    return 'speaker';
  }
  if ((item.priceToman ?? 0) >= minHighPriceToman) {
    return 'high_price';
  }
  return null;
}

export interface BasalamVendorProfile {
  id: string;
  identifier: string;
  title: string;
  statusName: string;
  statusValue: number | null;
  hasLogo: boolean;
  summary: string | null;
}

export interface BasalamProduct {
  id: number;
  sku: string | null;
  title: string;
  /** Rials */
  price: number;
  /** Rials */
  primaryPrice: number | null;
  inventory: number;
  categoryId: number | null;
  statusId: number | null;
  statusTitle: string | null;
}

export interface BasalamBatchUpdateItem {
  id: number;
  primary_price?: number;
  stock?: number;
  status?: number;
  preparation_days?: number;
}

export interface BasalamBatchUpdateResult {
  id?: number;
  has_error?: boolean;
  error_message?: string | null;
  is_product_for_revision?: boolean;
}

export interface BasalamCreateProductPayload {
  name: string;
  photo: number;
  photos?: number[];
  category_id: number;
  status: number;
  preparation_days: number;
  weight: number;
  package_weight: number;
  /** Rials */
  primary_price: number;
  stock: number;
  sku?: string;
  brief?: string;
  description?: string;
  is_wholesale?: boolean;
}

export interface BasalamOrder {
  id: string;
  customerPhone: string;
  /** Toman */
  totalPrice: number;
  items: Array<{ sku: string | null; quantity: number; price: number }>;
  createdAt: string;
}

export interface BasalamUpdateVendorPayload {
  summary?: string;
  logo_id?: number;
  notice?: string;
  telegram_channel?: string;
  instagram?: string;
  email?: string;
  /** Threshold in Rials for free shipping nationwide (e.g. 50_000_000 for 5M Toman) */
  free_shipping_to_iran?: number | null;
  /** Threshold in Rials for free shipping within vendor's city */
  free_shipping_to_same_city?: number | null;
}

export class BasalamClient {
  private http: AxiosInstance;
  private coreHttp: AxiosInstance;
  private orderHttp: AxiosInstance;
  private token: string;
  private baseUrl: string;
  private vendorId: string;

  constructor(options?: { token?: string; vendorId?: string; apiUrl?: string; orderApiUrl?: string }) {
    const token = options?.token ?? config.basalam.token;
    const vendorId = options?.vendorId ?? config.basalam.vendorId;
    if (!token) throw new Error('Basalam is not configured (BASALAM_TOKEN)');
    if (!vendorId) throw new Error('Basalam vendor ID is not configured (BASALAM_VENDOR_ID)');

    this.token = token;
    this.vendorId = String(vendorId);
    this.baseUrl = (options?.apiUrl ?? config.basalam.apiUrl).replace(/\/$/, '');
    const orderBaseUrl = (options?.orderApiUrl ?? config.basalam.orderApiUrl).replace(/\/$/, '');

    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    };

    this.http = axios.create({
      baseURL: this.baseUrl,
      timeout: config.basalam.timeoutMs,
      headers,
    });
    this.coreHttp = axios.create({
      baseURL: 'https://core.basalam.com',
      timeout: config.basalam.timeoutMs,
      headers,
    });
    this.orderHttp = axios.create({
      baseURL: orderBaseUrl,
      timeout: config.basalam.timeoutMs,
      headers,
    });
  }

  getVendorId(): string {
    return this.vendorId;
  }

  async getVendorProfile(): Promise<BasalamVendorProfile> {
    const response = await this.coreHttp.get(`/v3/vendors/${this.vendorId}`);
    const v = response.data?.data ?? response.data ?? {};
    return {
      id: String(v.id ?? this.vendorId),
      identifier: String(v.identifier ?? ''),
      title: String(v.title ?? v.name ?? ''),
      statusName: String(v.status?.name ?? ''),
      statusValue: typeof v.status?.value === 'number' ? v.status.value : null,
      hasLogo: Boolean(v.logo),
      summary: typeof v.summary === 'string' ? v.summary : null,
    };
  }

  async updateVendorProfile(payload: BasalamUpdateVendorPayload): Promise<BasalamVendorProfile> {
    await this.http.patch(`/v1/vendors/${this.vendorId}`, payload);
    return this.getVendorProfile();
  }

  async updateVendorStatus(
    status: (typeof BASALAM_VENDOR_STATUS)[keyof typeof BASALAM_VENDOR_STATUS]
  ): Promise<BasalamVendorProfile> {
    await this.http.patch(`/v1/vendors/${this.vendorId}/status`, { status });
    return this.getVendorProfile();
  }

  async listAllProducts(): Promise<BasalamProduct[]> {
    const products: BasalamProduct[] = [];
    for (let page = 1; page <= 50; page++) {
      const response = await this.http.get(`/v1/vendors/${this.vendorId}/products`, {
        params: { per_page: 100, page },
      });
      const list: unknown[] = response.data?.data ?? [];
      if (!Array.isArray(list) || list.length === 0) break;
      for (const raw of list) {
        if (!raw || typeof raw !== 'object') continue;
        const p = raw as Record<string, unknown>;
        const id = Number(p.id);
        if (!Number.isFinite(id) || id <= 0) continue;
        const statusObj = p.status && typeof p.status === 'object' ? (p.status as Record<string, unknown>) : null;
        products.push({
          id,
          sku: typeof p.sku === 'string' && p.sku.trim() ? p.sku.trim() : null,
          title: String(p.title ?? p.name ?? ''),
          price: Number(p.price ?? 0),
          primaryPrice: p.primary_price != null ? Number(p.primary_price) : null,
          inventory: Math.max(0, Math.trunc(Number(p.inventory ?? p.stock ?? 0))),
          categoryId: p.category_id != null ? Number(p.category_id) : null,
          statusId: statusObj?.id != null ? Number(statusObj.id) : statusObj?.value != null ? Number(statusObj.value) : null,
          statusTitle: typeof statusObj?.title === 'string' ? statusObj.title : typeof statusObj?.name === 'string' ? statusObj.name : null,
        });
      }
      if (list.length < 100) break;
    }
    return products;
  }

  async batchUpdateProducts(items: BasalamBatchUpdateItem[]): Promise<BasalamBatchUpdateResult[]> {
    if (items.length === 0) return [];
    const results: BasalamBatchUpdateResult[] = [];
    const CHUNK = 50;
    for (let i = 0; i < items.length; i += CHUNK) {
      const chunk = items.slice(i, i + CHUNK);
      const response = await this.http.patch(
        `/v1/vendors/${this.vendorId}/products/batch-updates`,
        { data: chunk },
        { params: { continue_on_error: true } }
      );
      const raw = response.data?.data ?? response.data;
      if (Array.isArray(raw)) {
        results.push(...(raw as BasalamBatchUpdateResult[]));
      }
    }
    return results;
  }

  async uploadFile(
    buffer: Buffer,
    filename: string,
    mimeType = 'image/webp',
    fileType: 'product.photo' | 'vendor.logo' = 'product.photo'
  ): Promise<number> {
    const form = new FormData();
    const blob = new Blob([new Uint8Array(buffer)], { type: mimeType });
    form.append('file', blob, filename);
    form.append('file_type', fileType);
    const response = await fetch(`${this.baseUrl}/v1/files`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.token}`,
        Accept: 'application/json',
      },
      body: form,
    });
    if (!response.ok) {
      const txt = await response.text().catch(() => '');
      throw new Error(`Basalam file upload failed (HTTP ${response.status}): ${txt.slice(0, 200)}`);
    }
    const data = (await response.json()) as { id?: number; data?: { id?: number } };
    const id = Number(data?.id ?? data?.data?.id);
    if (!Number.isFinite(id) || id <= 0) {
      throw new Error('Basalam file upload returned no valid file id');
    }
    return id;
  }

  async createProduct(payload: BasalamCreateProductPayload): Promise<{ id: number; title: string }> {
    const response = await this.http.post(`/v1/vendors/${this.vendorId}/products`, payload);
    const created = response.data?.data ?? response.data ?? {};
    return {
      id: Number(created.id ?? 0),
      title: String(created.title ?? created.name ?? payload.name),
    };
  }

  async fetchOrders(perPage = 25): Promise<BasalamOrder[]> {
    const response = await this.orderHttp.get('/v1/vendor/orders', {
      params: { per_page: perPage },
    });
    const raw: unknown[] = response.data?.orders ?? response.data?.data ?? [];
    if (!Array.isArray(raw)) return [];

    return raw
      .map((entry): BasalamOrder | null => {
        if (!entry || typeof entry !== 'object') return null;
        const e = entry as Record<string, unknown>;
        const id = String(e.id ?? '');
        if (!id) return null;
        const itemsRaw = Array.isArray(e.items) ? e.items : [];
        return {
          id,
          customerPhone: String(e.recipient_mobile ?? e.customerPhone ?? e.phone ?? ''),
          totalPrice: rialToToman(Number(e.amount ?? e.order_value ?? 0)),
          createdAt: String(e.paid_at ?? e.createdAt ?? ''),
          items: itemsRaw
            .map((it) => {
              const item = (it ?? {}) as Record<string, unknown>;
              return {
                sku: item.sku != null ? String(item.sku) : null,
                quantity: Number(item.quantity ?? 1),
                price: rialToToman(Number(item.price ?? 0)),
              };
            })
            .filter((it) => it.quantity > 0),
        };
      })
      .filter((order): order is BasalamOrder => order !== null);
  }

  async healthCheck(): Promise<boolean> {
    try {
      await this.getVendorProfile();
      return true;
    } catch (error) {
      logger.warn({ err: error }, 'Basalam health check failed');
      return false;
    }
  }
}

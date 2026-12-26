import type {
  Address,
  AdminArticle,
  AdminArticleSummary,
  AdminDashboardStats,
  AuthResponse,
  ContactInput,
  ContactMessage,
  Coupon,
  CouponResult,
  CreateOrderInput,
  LoginPasswordInput,
  Order,
  OrderStatus,
  PaymentRequestResult,
  PaymentStatus,
  PaymentTransaction,
  PaymentVerifyResult,
  Product,
  ProductListQuery,
  RegisterInput,
  Review,
  SiteSettings,
  StockAlertItem,
  TrackInput,
  TrackResult,
  User,
} from '@technokhan/shared';
import { apiDelete, apiGet, apiPost, apiPut, buildQuery, isDemoMode } from './client';
import type { ApiResult } from './client';
import { useUIStore } from '@/lib/store/ui-store';

/**
 * Typed endpoint clients (docs/API.md). Each call tries the live API first;
 * when NEXT_PUBLIC_DEMO_MODE=true, or the API is unreachable (network error /
 * timeout), the localStorage demo transport is loaded on demand and the UI store
 * flips `demoActive` so the "حالت نمایشی" banner appears.
 *
 * Demo mode is sticky for the session once triggered so a user never sees a
 * mix of live and local data.
 */

export interface OtpSendResult {
  message: string;
  expiresIn: number;
  demoCode?: string;
}

export interface PaymentStatusResult {
  paymentStatus: PaymentStatus;
  transactions: PaymentTransaction[];
}

export type AdminQuery = Record<string, unknown>;

type DemoModule = typeof import('./demo');

const isBrowser = typeof window !== 'undefined';

export const DEMO_SESSION_KEY = 'technokhan_demo_active';

let demoModulePromise: Promise<DemoModule> | null = null;

function loadDemoModule(): Promise<DemoModule> {
  demoModulePromise ??= import('./demo');
  return demoModulePromise;
}

/** Survives full reloads within the tab so we do not re-probe a dead API on every page. */
export function demoSessionFlag(): boolean {
  try {
    return isBrowser && window.sessionStorage.getItem(DEMO_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function demoActive(): boolean {
  return isDemoMode() || (isBrowser && (useUIStore.getState().demoActive || demoSessionFlag()));
}

function activateDemo() {
  try {
    window.sessionStorage.setItem(DEMO_SESSION_KEY, '1');
  } catch {
    /* private mode */
  }
  if (isBrowser) useUIStore.getState().setDemoActive(true);
}

/** Leave demo mode and retry the live API on the next call. */
export function retryLiveApi() {
  try {
    window.sessionStorage.removeItem(DEMO_SESSION_KEY);
  } catch {
    /* ignore */
  }
  if (isBrowser && !isDemoMode()) useUIStore.getState().setDemoActive(false);
}

export async function withDemoFallback<T>(
  live: () => Promise<ApiResult<T>>,
  demo: (demoModule: DemoModule) => Promise<ApiResult<T>>
): Promise<ApiResult<T>> {
  if (demoActive() && isBrowser) return demo(await loadDemoModule());
  const result = await live();
  if (!result.ok && result.offline && isBrowser) {
    activateDemo();
    return demo(await loadDemoModule());
  }
  return result;
}

const pub = { auth: false } as const;

// ---------------------------------------------------------------------------
// catalog
// ---------------------------------------------------------------------------

export const productsApi = {
  list: (q: ProductListQuery = {}) =>
    withDemoFallback<Product[]>(
      () => apiGet(`/products${buildQuery(q as Record<string, unknown>)}`, pub),
      ({ demoProducts }) => demoProducts.list(q)
    ),
  get: (id: string) =>
    withDemoFallback<Product>(
      () => apiGet(`/products/${encodeURIComponent(id)}`, pub),
      ({ demoProducts }) => demoProducts.get(id)
    ),
  featured: (limit = 8) =>
    withDemoFallback<Product[]>(
      () => apiGet(`/products/featured/list?limit=${limit}`, pub),
      ({ demoProducts }) => demoProducts.featured(limit)
    ),
  related: (id: string, limit = 4) =>
    withDemoFallback<Product[]>(
      () => apiGet(`/products/${encodeURIComponent(id)}/related?limit=${limit}`, pub),
      ({ demoProducts }) => demoProducts.related(id, limit)
    ),
  categories: () =>
    withDemoFallback<string[]>(
      () => apiGet('/products/categories/list', pub),
      ({ demoProducts }) => demoProducts.categories()
    ),
  addReview: (id: string, input: { rating: number; comment: string }) =>
    withDemoFallback<Review>(
      () => apiPost(`/products/${encodeURIComponent(id)}/reviews`, input),
      ({ demoProducts }) => demoProducts.addReview(id, input)
    ),
  subscribeStockAlert: (id: string, phoneNumber: string) =>
    withDemoFallback<{ subscribed: boolean; inStock: boolean; message: string }>(
      () => apiPost(`/products/${encodeURIComponent(id)}/stock-alert`, { phoneNumber }, pub),
      async () => ({
        ok: true,
        status: 201,
        data: {
          subscribed: true,
          inStock: false,
          message: 'شماره شما ثبت شد. به محض موجود شدن این کالا اطلاع‌رسانی می‌شود',
        },
      })
    ),
};

// ---------------------------------------------------------------------------
// public tracking
// ---------------------------------------------------------------------------

export const trackApi = {
  lookup: (input: TrackInput) =>
    withDemoFallback<TrackResult>(
      () => apiPost('/track', input, pub),
      ({ demoTrack }) => demoTrack.lookup(input)
    ),
};

// ---------------------------------------------------------------------------
// site settings (public)
// ---------------------------------------------------------------------------

export const settingsApi = {
  get: () =>
    withDemoFallback<SiteSettings>(
      () => apiGet('/settings', pub),
      ({ demoSettings }) => demoSettings.get()
    ),
};

// ---------------------------------------------------------------------------
// auth
// ---------------------------------------------------------------------------

export const authApi = {
  sendOtp: (phoneNumber: string) =>
    withDemoFallback<OtpSendResult>(
      () => apiPost('/auth/send-otp', { phoneNumber }, pub),
      ({ demoAuth }) => demoAuth.sendOtp(phoneNumber)
    ),
  verifyOtp: (phoneNumber: string, code: string) =>
    withDemoFallback<AuthResponse>(
      () => apiPost('/auth/verify-otp', { phoneNumber, code }, pub),
      ({ demoAuth }) => demoAuth.verifyOtp(phoneNumber, code)
    ),
  login: (input: LoginPasswordInput) =>
    withDemoFallback<AuthResponse>(
      () => apiPost('/auth/login', input),
      ({ demoAuth }) => demoAuth.login(input)
    ),
  register: (input: RegisterInput) =>
    withDemoFallback<AuthResponse>(
      () => apiPost('/auth/register', input),
      ({ demoAuth }) => demoAuth.register(input)
    ),
  me: () => withDemoFallback<User>(() => apiGet('/auth/me'), ({ demoAuth }) => demoAuth.me()),
  updateProfile: (patch: { name?: string; email?: string }) =>
    withDemoFallback<User>(
      () => apiPut('/auth/profile', patch),
      ({ demoAuth }) => demoAuth.updateProfile(patch)
    ),
  logout: () =>
    withDemoFallback<{ message: string }>(
      () => apiPost('/auth/logout'),
      ({ demoAuth }) => demoAuth.logout()
    ),
};

// ---------------------------------------------------------------------------
// orders
// ---------------------------------------------------------------------------

export const ordersApi = {
  validateCoupon: (code: string, subtotal: number) =>
    withDemoFallback<CouponResult>(
      () => apiPost('/orders/validate-coupon', { code, subtotal }, pub),
      ({ demoOrders }) => demoOrders.validateCoupon(code, subtotal)
    ),
  create: (input: CreateOrderInput) => apiPost<Order>('/orders', input),
  mine: (status?: string) =>
    withDemoFallback<Order[]>(
      () => apiGet(`/orders/my-orders${buildQuery({ status })}`),
      ({ demoOrders }) => demoOrders.mine(status)
    ),
  get: (id: string) =>
    withDemoFallback<Order>(
      () => apiGet(`/orders/${encodeURIComponent(id)}`),
      ({ demoOrders }) => demoOrders.get(id)
    ),
  cancel: (id: string) =>
    withDemoFallback<Order>(
      () => apiDelete(`/orders/${encodeURIComponent(id)}`),
      ({ demoOrders }) => demoOrders.cancel(id)
    ),
  updateAddress: (id: string, address: Address) =>
    withDemoFallback<Order>(
      () => apiPut(`/orders/${encodeURIComponent(id)}/address`, address),
      ({ demoOrders }) => demoOrders.updateAddress(id, address)
    ),
};

// ---------------------------------------------------------------------------
// payment
// ---------------------------------------------------------------------------

export const paymentApi = {
  request: (orderId: string, callbackUrl?: string) =>
    apiPost<PaymentRequestResult>('/payment/request', { orderId, callbackUrl }),
  verify: (authority: string, status: 'OK' | 'NOK') =>
    apiPost<PaymentVerifyResult>('/payment/verify', { authority, status }, pub),
  status: (orderId: string) =>
    apiGet<PaymentStatusResult>(`/payment/status/${encodeURIComponent(orderId)}`),
  history: () => apiGet<PaymentTransaction[]>('/payment/history'),
};

// ---------------------------------------------------------------------------
// addresses
// ---------------------------------------------------------------------------

export const addressesApi = {
  list: () => withDemoFallback<Address[]>(() => apiGet('/addresses'), ({ demoAddresses }) => demoAddresses.list()),
  create: (input: Address) =>
    withDemoFallback<Address>(() => apiPost('/addresses', input), ({ demoAddresses }) => demoAddresses.create(input)),
  update: (id: string, patch: Partial<Address>) =>
    withDemoFallback<Address>(
      () => apiPut(`/addresses/${encodeURIComponent(id)}`, patch),
      ({ demoAddresses }) => demoAddresses.update(id, patch)
    ),
  remove: (id: string) =>
    withDemoFallback<{ id: string }>(
      () => apiDelete(`/addresses/${encodeURIComponent(id)}`),
      ({ demoAddresses }) => demoAddresses.remove(id)
    ),
  setDefault: (id: string) =>
    withDemoFallback<Address>(
      () => apiPut(`/addresses/${encodeURIComponent(id)}/default`),
      ({ demoAddresses }) => demoAddresses.setDefault(id)
    ),
};

// ---------------------------------------------------------------------------
// contact
// ---------------------------------------------------------------------------

export const contactApi = {
  send: (input: ContactInput) =>
    withDemoFallback<{ id: string; message: string }>(
      () => apiPost('/contact', input, pub),
      ({ demoContact }) => demoContact.send(input)
    ),
};

// ---------------------------------------------------------------------------
// admin
// ---------------------------------------------------------------------------

export interface AdminUser extends User {
  _count?: { orders: number };
  orders?: Order[];
}

export interface AdminReview extends Review {
  targetType?: 'product';
  targetId?: string;
  approved?: boolean;
  productId?: string;
  isApproved?: boolean;
}

export const adminApi = {
  dashboard: () =>
    withDemoFallback<AdminDashboardStats>(
      () => apiGet('/admin/dashboard'),
      ({ demoAdmin }) => demoAdmin.dashboard()
    ),
  stockAlerts: {
    list: (q: AdminQuery = {}) =>
      apiGet<StockAlertItem[]>(`/admin/stock-alerts${buildQuery(q)}`),
  },
  products: {
    list: (q: AdminQuery = {}) =>
      withDemoFallback<Product[]>(
        () => apiGet(`/admin/products${buildQuery(q)}`),
        ({ demoAdmin }) => demoAdmin.products.list(q)
      ),
    create: (input: Partial<Product>) =>
      withDemoFallback<Product>(
        () => apiPost('/admin/products', input),
        ({ demoAdmin }) => demoAdmin.products.create(input)
      ),
    update: (id: string, patch: Partial<Product>) =>
      withDemoFallback<Product>(
        () => apiPut(`/admin/products/${encodeURIComponent(id)}`, patch),
        ({ demoAdmin }) => demoAdmin.products.update(id, patch)
      ),
    remove: (id: string) =>
      withDemoFallback<{ id: string }>(
        () => apiDelete(`/admin/products/${encodeURIComponent(id)}`),
        ({ demoAdmin }) => demoAdmin.products.remove(id)
      ),
  },
  uploads: {
    image: (file: File) => {
      const form = new FormData();
      form.append('file', file);
      return withDemoFallback<{ url: string; key: string; name: string; size: number }>(
        () => apiPost('/admin/uploads', form, { timeoutMs: 120_000 }),
        ({ demoAdmin }) => demoAdmin.uploads.image(file)
      );
    },
  },
  articles: {
    list: (q: AdminQuery = {}) =>
      withDemoFallback<AdminArticleSummary[]>(
        () => apiGet(`/admin/articles${buildQuery(q)}`),
        ({ demoAdmin }) => demoAdmin.articles.list(q)
      ),
    get: (id: string) =>
      withDemoFallback<AdminArticle>(
        () => apiGet(`/admin/articles/${encodeURIComponent(id)}`),
        ({ demoAdmin }) => demoAdmin.articles.get(id)
      ),
    create: (input: Partial<AdminArticle>) =>
      withDemoFallback<AdminArticle>(
        () => apiPost('/admin/articles', input),
        ({ demoAdmin }) => demoAdmin.articles.create(input)
      ),
    update: (id: string, patch: Partial<AdminArticle>) =>
      withDemoFallback<AdminArticle>(
        () => apiPut(`/admin/articles/${encodeURIComponent(id)}`, patch),
        ({ demoAdmin }) => demoAdmin.articles.update(id, patch)
      ),
    remove: (id: string) =>
      withDemoFallback<{ id: string }>(
        () => apiDelete(`/admin/articles/${encodeURIComponent(id)}`),
        ({ demoAdmin }) => demoAdmin.articles.remove(id)
      ),
  },
  orders: {
    list: (q: AdminQuery = {}) =>
      withDemoFallback<Order[]>(
        () => apiGet(`/admin/orders${buildQuery(q)}`),
        ({ demoAdmin }) => demoAdmin.orders.list(q)
      ),
    get: (id: string) =>
      withDemoFallback<Order>(
        () => apiGet(`/admin/orders/${encodeURIComponent(id)}`),
        ({ demoAdmin }) => demoAdmin.orders.get(id)
      ),
    updateStatus: (id: string, input: { status: OrderStatus; shipmentCode?: string }) =>
      withDemoFallback<Order>(
        () => apiPut(`/admin/orders/${encodeURIComponent(id)}/status`, input),
        ({ demoAdmin }) => demoAdmin.orders.updateStatus(id, input)
      ),
  },
  users: {
    list: (q: AdminQuery = {}) =>
      withDemoFallback<AdminUser[]>(
        () => apiGet(`/admin/users${buildQuery(q)}`),
        ({ demoAdmin }) => demoAdmin.users.list(q)
      ),
    get: (id: string) =>
      withDemoFallback<AdminUser>(
        () => apiGet(`/admin/users/${encodeURIComponent(id)}`),
        ({ demoAdmin }) => demoAdmin.users.get(id)
      ),
  },
  messages: {
    list: (q: AdminQuery = {}) =>
      withDemoFallback<ContactMessage[]>(
        () => apiGet(`/admin/messages${buildQuery(q)}`),
        ({ demoAdmin }) => demoAdmin.messages.list(q)
      ),
    markRead: (id: string) =>
      withDemoFallback<ContactMessage>(
        () => apiPut(`/admin/messages/${encodeURIComponent(id)}/read`),
        ({ demoAdmin }) => demoAdmin.messages.markRead(id)
      ),
  },
  coupons: {
    list: () =>
      withDemoFallback<Coupon[]>(
        () => apiGet('/admin/coupons'),
        ({ demoAdmin }) => demoAdmin.coupons.list()
      ),
    create: (input: Partial<Coupon>) =>
      withDemoFallback<Coupon>(
        () => apiPost('/admin/coupons', input),
        ({ demoAdmin }) => demoAdmin.coupons.create(input)
      ),
    update: (id: string, patch: Partial<Coupon>) =>
      withDemoFallback<Coupon>(
        () => apiPut(`/admin/coupons/${encodeURIComponent(id)}`, patch),
        ({ demoAdmin }) => demoAdmin.coupons.update(id, patch)
      ),
    remove: (id: string) =>
      withDemoFallback<{ id: string }>(
        () => apiDelete(`/admin/coupons/${encodeURIComponent(id)}`),
        ({ demoAdmin }) => demoAdmin.coupons.remove(id)
      ),
  },
  settings: {
    get: () =>
      withDemoFallback<SiteSettings>(
        () => apiGet('/admin/settings'),
        ({ demoAdmin }) => demoAdmin.settings.get()
      ),
    update: (input: SiteSettings) =>
      withDemoFallback<SiteSettings>(
        () => apiPut('/admin/settings', input),
        ({ demoAdmin }) => demoAdmin.settings.update(input)
      ),
  },
  reviews: {
    list: (q: AdminQuery = {}) =>
      withDemoFallback<AdminReview[]>(
        () => apiGet(`/admin/reviews${buildQuery(q)}`),
        ({ demoAdmin }) => demoAdmin.reviews.list(q)
      ),
    approve: (id: string) =>
      withDemoFallback<AdminReview>(
        () => apiPut(`/admin/reviews/${encodeURIComponent(id)}/approve`),
        ({ demoAdmin }) => demoAdmin.reviews.approve(id)
      ),
    remove: (id: string) =>
      withDemoFallback<{ id: string }>(
        () => apiDelete(`/admin/reviews/${encodeURIComponent(id)}`),
        ({ demoAdmin }) => demoAdmin.reviews.remove(id)
      ),
  },
  seo: {
    summary: () => apiGet<import('@technokhan/shared').SeoHealthSummary>('/admin/seo/summary'),
    products: (q: AdminQuery = {}) =>
      apiGet<import('@technokhan/shared').SeoProductAuditItem[]>(`/admin/seo/products${buildQuery(q)}`),
    enrichProduct: (id: string) =>
      apiPost<{ product: Product }>(`/admin/seo/products/${encodeURIComponent(id)}/enrich`, {}, { timeoutMs: 60_000 }),
    runJob: (input: {
      jobType: 'full_pipeline' | 'product_enrichment' | 'content_generation' | 'redirect_sync' | 'indexnow_push';
      includeOutOfStockDrafts?: boolean;
    }) =>
      apiPost<{ runId: string; itemsScanned: number; itemsUpdated: number; summary: Record<string, unknown> }>(
        '/admin/seo/run',
        input,
        { timeoutMs: 180_000 }
      ),
    redirects: {
      list: (q: AdminQuery = {}) =>
        apiGet<import('@technokhan/shared').SeoRedirectItem[]>(`/admin/seo/redirects${buildQuery(q)}`),
      create: (input: { sourcePath: string; targetPath: string; statusCode?: number; reason?: string }) =>
        apiPost<import('@technokhan/shared').SeoRedirectItem>('/admin/seo/redirects', input),
      remove: (id: string) =>
        apiDelete<{ id: string }>(`/admin/seo/redirects/${encodeURIComponent(id)}`),
    },
  },
};

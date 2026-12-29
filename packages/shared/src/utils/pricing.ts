// Pure pricing helpers used by the web UI (configurator, cart, checkout) and the API (validation)
import type { Coupon, CouponResult, Product, ShippingMethod } from '../types';
import { SHIPPING } from '../constants';

export function effectivePrice(product: Pick<Product, 'price' | 'discountPrice'>): number {
  return product.discountPrice && product.discountPrice < product.price
    ? product.discountPrice
    : product.price;
}

export function discountPercent(product: Pick<Product, 'price' | 'discountPrice'>): number {
  if (!product.discountPrice || product.discountPrice >= product.price) return 0;
  return Math.round(((product.price - product.discountPrice) / product.price) * 100);
}

export function isPostpaidShipping(method?: ShippingMethod | null): boolean {
  return method === 'tehran_courier_cod';
}

export function computeShipping(subtotal: number, method: ShippingMethod = 'pishtaz'): number {
  if (subtotal <= 0) return 0;
  if (method === 'tehran_courier_cod') return 0;
  if (subtotal >= SHIPPING.freeThreshold) return 0;
  if (method === 'tehran_express') return SHIPPING.tehranExpressCost;
  return SHIPPING.cost;
}

export function applyCoupon(
  code: string | undefined | null,
  subtotal: number,
  coupons: Coupon[],
  now: Date = new Date()
): CouponResult {
  if (!code) return { valid: false, discount: 0, message: '' };
  const normalized = code.trim().toUpperCase();
  const coupon = coupons.find((c) => c.code.toUpperCase() === normalized);
  // A suspended code and an unknown one answer the same: a customer holding a
  // code an admin turned off should not be told it exists.
  if (!coupon || coupon.isActive === false) {
    return { valid: false, discount: 0, message: 'کد تخفیف معتبر نیست' };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt) < now) {
    return { valid: false, discount: 0, message: 'مهلت استفاده از این کد به پایان رسیده است' };
  }
  if (coupon.usageLimit != null && (coupon.usedCount ?? 0) >= coupon.usageLimit) {
    return { valid: false, discount: 0, message: 'ظرفیت استفاده از این کد تکمیل شده است' };
  }
  if (coupon.minTotal && subtotal < coupon.minTotal) {
    return {
      valid: false,
      discount: 0,
      message: `حداقل مبلغ سفارش برای این کد ${coupon.minTotal.toLocaleString('fa-IR')} تومان است`,
    };
  }
  let discount =
    coupon.type === 'percent' ? Math.round((subtotal * coupon.value) / 100) : coupon.value;
  if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
  discount = Math.min(discount, subtotal);
  return {
    valid: true,
    code: coupon.code,
    discount,
    message: coupon.description,
    // Projected, not passed through: this answer is public.
    coupon: {
      code: coupon.code,
      type: coupon.type,
      value: coupon.value,
      description: coupon.description,
      minTotal: coupon.minTotal,
      maxDiscount: coupon.maxDiscount,
      expiresAt: coupon.expiresAt,
    },
  };
}

export interface CartLine {
  product: Pick<Product, 'price' | 'discountPrice'>;
  quantity: number;
}

export interface OrderTotals {
  count: number;
  /** sum of list prices */
  listTotal: number;
  /** sum of effective prices */
  subtotal: number;
  /** product-level discounts (list - effective) */
  productDiscount: number;
  /** coupon discount */
  couponDiscount: number;
  shipping: number;
  total: number;
}

export function computeOrderTotals(
  lines: CartLine[],
  couponCode?: string | null,
  coupons: Coupon[] = [],
  shippingMethod: ShippingMethod = 'pishtaz'
): OrderTotals & { coupon: CouponResult } {
  const count = lines.reduce((s, l) => s + l.quantity, 0);
  const listTotal = lines.reduce((s, l) => s + l.product.price * l.quantity, 0);
  const subtotal = lines.reduce((s, l) => s + effectivePrice(l.product) * l.quantity, 0);
  const coupon = applyCoupon(couponCode, subtotal, coupons);
  const afterCoupon = Math.max(0, subtotal - coupon.discount);
  const shipping = computeShipping(afterCoupon, shippingMethod);
  return {
    count,
    listTotal,
    subtotal,
    productDiscount: listTotal - subtotal,
    couponDiscount: coupon.discount,
    shipping,
    total: afterCoupon + shipping,
    coupon,
  };
}

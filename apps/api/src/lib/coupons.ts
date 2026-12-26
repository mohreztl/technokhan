import type { Coupon } from '@technokhan/shared';
import { toEnglishDigits } from '@technokhan/shared';

import { prisma } from './prisma';

function mapCouponRow(row: {
  id: string;
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  description: string;
  minTotal: number | null;
  maxDiscount: number | null;
  expiresAt: Date | null;
  isActive: boolean;
  usageLimit: number | null;
  usedCount: number;
}): Coupon {
  return {
    id: row.id,
    code: row.code,
    type: row.type,
    value: row.value,
    description: row.description,
    minTotal: row.minTotal ?? undefined,
    maxDiscount: row.maxDiscount ?? undefined,
    expiresAt: row.expiresAt ?? undefined,
    isActive: row.isActive,
    usageLimit: row.usageLimit ?? undefined,
    usedCount: row.usedCount,
  };
}

/**
 * Look up a single active coupon by normalized code (O(1) unique index lookup)
 * instead of loading the entire Coupon table on every checkout/validation call.
 */
export async function findActiveCouponByCode(rawCode?: string | null): Promise<Coupon[]> {
  const code = rawCode ? toEnglishDigits(rawCode.trim()).toUpperCase() : '';
  if (!code) return [];
  const row = await prisma.coupon.findUnique({ where: { code } });
  if (!row || !row.isActive) return [];
  return [mapCouponRow(row)];
}

/** Loads active coupons (capped) for batch helpers. */
export async function activeCoupons(): Promise<Coupon[]> {
  const rows = await prisma.coupon.findMany({ where: { isActive: true }, take: 200 });
  return rows.map(mapCouponRow);
}

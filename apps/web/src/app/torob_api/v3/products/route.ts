import type { NextRequest } from 'next/server';
import { getAllProducts } from '@/lib/data/repository';
import { siteUrl } from '@/lib/site';
import { handleTorobV3Get, handleTorobV3Post } from '@/lib/torob-api-v3';

export const dynamic = 'force-dynamic';

/**
 * Canonical Torob Product API v3 path alias (`/torob_api/v3/products`).
 * Identical handler to `/api/torob/products`.
 */
export async function POST(request: NextRequest) {
  const { data: all } = await getAllProducts();
  return handleTorobV3Post(request, all, siteUrl());
}

export async function GET(request: NextRequest) {
  const { data: all } = await getAllProducts();
  return handleTorobV3Get(request, all, siteUrl());
}

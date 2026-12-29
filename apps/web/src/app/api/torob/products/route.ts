import type { NextRequest } from 'next/server';
import { getAllProducts } from '@/lib/data/repository';
import { siteUrl } from '@/lib/site';
import { handleTorobV3Get, handleTorobV3Post } from '@/lib/torob-api-v3';

export const dynamic = 'force-dynamic';

/**
 * Official Torob Product API v3 endpoint (`/api/torob/products`).
 * Accepts Torob's mandatory POST JSON payloads (`page`+`sort`, `cursor`+`sort`, `page_urls`, `page_uniques`)
 * as well as GET inspection queries.
 */
export async function POST(request: NextRequest) {
  const { data: all } = await getAllProducts();
  return handleTorobV3Post(request, all, siteUrl());
}

export async function GET(request: NextRequest) {
  const { data: all } = await getAllProducts();
  return handleTorobV3Get(request, all, siteUrl());
}

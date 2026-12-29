import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ProductCategory, type Product } from '@technokhan/shared';
import { evaluateTorobV3Post } from './torob-api-v3';

const sampleProducts: Product[] = [
  {
    id: '20210005',
    slug: '20210005',
    sku: '20210005',
    name: 'آداپتور شارژر سریع ۲۰ وات اپل',
    nameEn: 'Apple 20W USB-C Power Adapter',
    description: 'شارژر اصلی اپل',
    descriptionEn: 'Apple 20W charger',
    shortDescription: 'شارژر اصلی اپل ۲۰ وات',
    price: 5_450_000,
    category: ProductCategory.CHARGERS,
    images: ['/images/products/clean-2026/20210005-1.webp'],
    stock: 173,
    featured: true,
    brand: 'Apple',
    isActive: true,
    createdAt: '2026-01-10T10:00:00.000Z',
    updatedAt: '2026-12-28T10:00:00.000Z',
  },
  {
    id: '20200044',
    slug: '20200044',
    sku: '20200044',
    name: 'آداپتور شارژر سریع ۲۵ وات سامسونگ',
    nameEn: 'Samsung EP-T2510 25W',
    description: 'شارژر سامسونگ',
    descriptionEn: 'Samsung 25W',
    price: 2_600_000,
    discountPrice: 2_480_000,
    category: ProductCategory.CHARGERS,
    images: ['/images/products/clean-2026/20200044-1.webp'],
    stock: 0,
    featured: false,
    brand: 'Samsung',
    isActive: true,
    createdAt: '2026-06-15T10:00:00.000Z',
    updatedAt: '2026-12-20T10:00:00.000Z',
  },
];

describe('Torob Product API v3 POST contract', () => {
  it('returns 400 when required parameters are missing or invalid', () => {
    assert.equal(evaluateTorobV3Post({}, sampleProducts, 'https://technokhan.com').status, 400);
    assert.equal(evaluateTorobV3Post({ page: 1 }, sampleProducts, 'https://technokhan.com').status, 400);
    assert.equal(evaluateTorobV3Post({ sort: 'date_added_desc' }, sampleProducts, 'https://technokhan.com').status, 400);
    assert.equal(
      evaluateTorobV3Post({ page: 1, sort: 'product_id_desc' }, sampleProducts, 'https://technokhan.com').status,
      400
    );
  });

  it('serves page + sort mode with boolean availability, ISO timestamps, and torob_api_v3 envelope', () => {
    const res = evaluateTorobV3Post({ page: 1, sort: 'date_added_desc' }, sampleProducts, 'https://technokhan.com');
    assert.equal(res.status, 200);
    assert.equal(res.data.api_version, 'torob_api_v3');
    assert.equal(res.data.current_page, 1);
    assert.equal(res.data.total, 2);
    assert.equal(res.data.max_pages, 1);
    assert.equal(res.data.products[0]?.page_unique, '20200044');
    assert.equal(res.data.products[0]?.availability, false);
    assert.equal(res.data.products[0]?.current_price, 2_480_000);
    assert.equal(res.data.products[0]?.old_price, 2_600_000);
    assert.equal(res.data.products[1]?.page_unique, '20210005');
    assert.equal(res.data.products[1]?.availability, true);
    assert.ok(res.data.products[1]?.date_added.includes('T'));
  });

  it('supports page_urls, page_uniques, and product_id_desc cursor modes', () => {
    const byUrl = evaluateTorobV3Post(
      { page_urls: ['https://technokhan.com/product/20210005/'] },
      sampleProducts,
      'https://technokhan.com'
    );
    assert.equal(byUrl.status, 200);
    assert.equal(byUrl.data.total, 1);
    assert.equal(byUrl.data.products[0]?.page_unique, '20210005');

    const byUnique = evaluateTorobV3Post(
      { page_uniques: ['20200044'] },
      sampleProducts,
      'https://technokhan.com'
    );
    assert.equal(byUnique.status, 200);
    assert.equal(byUnique.data.total, 1);

    const byCursor = evaluateTorobV3Post(
      { sort: 'product_id_desc' },
      sampleProducts,
      'https://technokhan.com'
    );
    assert.equal(byCursor.status, 200);
    assert.equal(byCursor.data.current_page, null);
    assert.equal(byCursor.data.next_cursor, null);
    assert.equal(byCursor.data.products[0]?.page_unique, '20210005');
  });
});

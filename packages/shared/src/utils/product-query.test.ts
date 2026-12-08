import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PRODUCTS } from '../data/products';
import * as productQuery from './product-query';

test('normalizes Persian and Arabic search text consistently', () => {
  assert.equal(typeof productQuery.normalizeSearchText, 'function');
  if (!productQuery.normalizeSearchText) return;
  assert.equal(productQuery.normalizeSearchText('  كبود  شارژر '), 'کبود شارژر');
});

test('applies minimum rating with the other catalog filters', () => {
  const result = productQuery.filterProducts(PRODUCTS, { minRating: 4.5, inStock: true });
  assert.ok(result.length > 0);
  assert.ok(result.every((product) => (product.rating ?? 0) >= 4.5 && product.stock > 0));
});

test('returns only products at or above the requested discount percentage', () => {
  const result = productQuery.filterProducts(PRODUCTS, { minDiscount: 10 });
  assert.deepEqual(new Set(result.map((product) => product.id)), new Set(['earbuds', 'speaker', 'gan-charger', 'usb-hub', 'keyboard', 'phone-stand']));
});

test('returns only products with enough buyer reviews', () => {
  const result = productQuery.filterProducts(PRODUCTS, { minReviews: 200 });
  assert.deepEqual(new Set(result.map((product) => product.id)), new Set(['earbuds', 'speaker', 'braided-cable']));
});

test('returns only editorial selections when requested', () => {
  const result = productQuery.filterProducts(PRODUCTS, { editorChoice: true });
  assert.deepEqual(new Set(result.map((product) => product.id)), new Set(['anc-headphones', 'smartwatch', 'gan-charger', 'keyboard']));
});

test('sorts genuinely discounted products before full-price products', () => {
  const result = productQuery.filterProducts(PRODUCTS, { sortBy: 'discount', sortOrder: 'desc' });
  assert.equal(result[0]?.id, 'phone-stand');
  assert.equal(result.at(-1)?.discountPrice, undefined);
});

test('matches products by SKU code and places in-stock items ahead of out-of-stock items', () => {
  const bySku = productQuery.filterProducts(PRODUCTS, { search: 'TK-ANK-GAN100' });
  assert.equal(bySku.length, 1);
  assert.equal(bySku[0]?.id, 'gan-charger');

  const mixed = [
    { ...PRODUCTS[0]!, id: 'sold-out', stock: 0, price: 100_000, discountPrice: undefined },
    { ...PRODUCTS[1]!, id: 'available', stock: 5, price: 500_000, discountPrice: undefined },
  ];
  const sorted = productQuery.filterProducts(mixed, { sortBy: 'price', sortOrder: 'asc' });
  assert.deepEqual(sorted.map((item) => item.id), ['available', 'sold-out']);
});

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PRODUCTS } from '@technokhan/shared';
import * as recentlyViewed from './recently-viewed-store';
import { recentIds } from './recently-viewed-store';

describe('recently viewed history', () => {
  it('keeps unique newest-first ids and caps history at eight', () => {
    assert.deepEqual(recentIds(['a', 'b'], 'a'), ['a', 'b']);
    assert.deepEqual(recentIds(['a', 'b', 'c'], 'b'), ['b', 'a', 'c']);
    assert.deepEqual(recentIds(Array.from({ length: 8 }, (_, index) => `p${index}`), 'new'), ['new', 'p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6']);
  });

  it('resolves display products in history order and excludes the current product', () => {
    assert.equal(typeof recentlyViewed.recentProducts, 'function');
    if (!recentlyViewed.recentProducts) return;
    const result = recentlyViewed.recentProducts([PRODUCTS[1]!.id, PRODUCTS[0]!.id], PRODUCTS[1]!.id, PRODUCTS);
    assert.deepEqual(result, [PRODUCTS[0]!]);
  });

  it('stores compact live product snapshots newest-first, deduplicates, and caps at eight', () => {
    const first = PRODUCTS[0]!;
    const second = PRODUCTS[1]!;
    const step1 = recentlyViewed.recentItemsList([], first);
    const step2 = recentlyViewed.recentItemsList(step1, second);
    const step3 = recentlyViewed.recentItemsList(step2, first);

    assert.deepEqual(
      step3.map((item) => item.id),
      [first.id, second.id]
    );
    assert.equal(step3[0]!.images.length <= 1, true);
    assert.equal(step3[0]!.description, '');

    const seeded = Array.from({ length: 8 }, (_, index) => ({
      ...first,
      id: `live-${index}`,
      slug: `live-${index}`,
    }));
    const capped = recentlyViewed.recentItemsList(seeded, { ...first, id: 'live-new', slug: 'live-new' });
    assert.equal(capped.length, recentlyViewed.RECENTLY_VIEWED_LIMIT);
    assert.equal(capped[0]!.id, 'live-new');
    assert.equal(capped[capped.length - 1]!.id, 'live-6');
  });
});

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  adminArticleSchema,
  adminArticleUpdateSchema,
  adminProductSchema,
  adminProductUpdateSchema,
  couponUpdateSchema,
} from './index';

describe('partial update schemas preserve omitted fields', () => {
  it('still applies defaults on adminProductSchema create payloads', () => {
    const created = adminProductSchema.parse({
      name: 'شارژر ۶۵ وات',
      nameEn: 'GaN 65W Charger',
      description: 'توضیح کامل فارسی برای تست ساخت محصول',
      descriptionEn: 'Complete English description for create test',
      price: 1500000,
      category: 'cables-chargers',
    });
    assert.deepEqual(created.images, []);
    assert.equal(created.stock, 0);
    assert.equal(created.featured, false);
    assert.equal(created.isActive, true);
    assert.deepEqual(created.features, []);
    assert.deepEqual(created.specifications, []);
    assert.deepEqual(created.tags, []);
  });

  it('does not inject default values on partial adminProductUpdateSchema payloads', () => {
    const patch = adminProductUpdateSchema.parse({ name: 'نام جدید محصول' });
    assert.deepEqual(patch, { name: 'نام جدید محصول' });
    assert.equal('images' in patch, false);
    assert.equal('stock' in patch, false);
    assert.equal('featured' in patch, false);
    assert.equal('isActive' in patch, false);
    assert.equal('features' in patch, false);
    assert.equal('specifications' in patch, false);
    assert.equal('tags' in patch, false);
  });

  it('allows explicit values and null clears in adminProductUpdateSchema', () => {
    const patch = adminProductUpdateSchema.parse({
      stock: 12,
      discountPrice: null,
      seoTitle: null,
    });
    assert.deepEqual(patch, {
      stock: 12,
      discountPrice: null,
      seoTitle: null,
    });
  });

  it('does not inject defaults on partial adminArticleUpdateSchema payloads', () => {
    const createParsed = adminArticleSchema.parse({
      title: 'مقاله آزمایشی',
      content: 'متن آزمایشی مقاله که بیشتر از ده کاراکتر دارد',
    });
    assert.equal(createParsed.category, 'دانش فنی');
    assert.deepEqual(createParsed.tags, []);
    assert.equal(createParsed.isActive, true);

    const patch = adminArticleUpdateSchema.parse({ category: 'راهنمای خرید' });
    assert.deepEqual(patch, { category: 'راهنمای خرید' });
    assert.equal('tags' in patch, false);
    assert.equal('isActive' in patch, false);
  });

  it('does not reset isActive on partial couponUpdateSchema and keeps percent cap', () => {
    const patch = couponUpdateSchema.parse({ value: 20 });
    assert.deepEqual(patch, { value: 20 });
    assert.equal('isActive' in patch, false);

    assert.throws(() => couponUpdateSchema.parse({ type: 'percent', value: 120 }));
  });
});

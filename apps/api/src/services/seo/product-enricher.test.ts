import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { enrichProductRecord, resolveSmartProductCategory } from './product-enricher';

describe('product-enricher user-friendly naming & smart category engine', () => {
  it('reclassifies misfiled Sepidar warehouse items by product name first', () => {
    assert.equal(
      resolveSmartProductCategory('کابل شارژر اپل استوری C.C (دوسر تایپ سی) 60 وات', 'product-10084', 'هولدر').slug,
      'phone-cables'
    );
    assert.equal(
      resolveSmartProductCategory('تبدیل OTG یو اس بی به تایپ سی USB به TYPE C الدینیو LDNIO مدل LC140', 'product-10093', 'هولدر').slug,
      'adapters-hubs'
    );
    assert.equal(
      resolveSmartProductCategory('فندک الکترونیکی تایپ سی BLOWING مدل LHJ32', '', 'شارژر فندکی').slug,
      'gadgets'
    );
    assert.equal(
      resolveSmartProductCategory('فندکی شارژر آلیسون 38وات دو خروجی (USB+PD)مدل ALS-A712 برند ALLISON', '', 'عمومی').slug,
      'car-chargers'
    );
    assert.equal(
      resolveSmartProductCategory('دانگل بلوتوث Earldom مدل BR22', '', 'شارژر چندراهی').slug,
      'adapters-hubs'
    );
    assert.equal(
      resolveSmartProductCategory('ایرپاد الدینیو LDNIO مدل T11 دارای ECN', '', 'headphones').slug,
      'airpods'
    );
  });

  it('strips Sepidar warehouse jargon, deduplicates brands/models, and builds clean nameEn & meta tags', () => {
    const res = enrichProductRecord({
      id: 'prod-1',
      slug: 'grand-gk82',
      sku: '20160053',
      name: 'کابل دوسر تایپ سی فست شارژ 65 وات گرند مدل (GK-82) قابلیت کنترل دما دارای LED مدل GK-82 برند GRAND',
      nameEn: 'کابل دوسر تایپ سی فست شارژ 65 وات گرند',
      description: '',
      descriptionEn: '',
      shortDescription: null,
      category: 'كابل c.c',
      brand: null,
      price: 450_000,
      stock: 10,
      images: ['/uploads/gk82.webp'],
      isActive: true,
    });

    assert.equal(res.category, 'کابل شارژ و انتقال دیتا');
    assert.equal(res.brand, 'Grand');
    assert.ok(!res.name.includes('برند GRAND'), 'should strip duplicate English brand suffix');
    assert.equal((res.name.match(/GK-82/g) ?? []).length, 1, 'should deduplicate repeated model code');
    assert.ok(!/[\u0600-\u06ff]/.test(res.nameEn), 'nameEn must be clean English');
    assert.ok(res.nameEn.includes('Grand') && res.nameEn.includes('GK-82'));
    assert.ok(res.seoTitle.startsWith('خرید ') && res.seoTitle.length <= 60);
    assert.ok(res.seoDescription.length >= 90 && res.seoDescription.length <= 158);
    assert.equal(res.seoScore, 100);
  });

  it('maps Samsung board codes to official EP-T4511 / EP-T2510 models and removes carton/pack slang', () => {
    const res = enrichProductRecord({
      id: 'prod-2',
      slug: 'sam-45w',
      sku: '20200045',
      name: 'شارژر پکدار سه پین سرجعبه 45w وات Low standby برد 4511 گیرین پک با هلوگرام سامسونگ',
      nameEn: 'product-10099',
      description: '',
      descriptionEn: '',
      shortDescription: null,
      category: 'کابل و شارژر',
      brand: 'Samsung',
      price: 980_000,
      stock: 64,
      images: ['/uploads/45w.webp'],
      isActive: true,
    });

    assert.equal(res.category, 'شارژر دیواری و آداپتور فست‌شارژ');
    assert.ok(res.name.includes('EP-T4511'), `expected EP-T4511 in ${res.name}`);
    assert.ok(!/پکدار|سرجعبه|گیرین|هلوگرام/i.test(res.name));
    assert.ok(!res.nameEn.startsWith('product-'));
  });

  it('fixes battery carton notes while preserving AAA battery size designation', () => {
    const res = enrichProductRecord({
      id: 'prod-3',
      slug: 'icen-aaa',
      sku: '12130004',
      name: 'باطری نیم قلمی آیسن آلکالاین کارتی دو عددی (جعبه 12 تای) ICEN AAA',
      nameEn: 'باطری نیم قلمی آیسن آلکالاین کارتی دو عددی (جعبه 12 تای) ICEN AAA',
      description: '',
      descriptionEn: '',
      shortDescription: null,
      category: 'باطري كارتي معمولي نيم قلم',
      brand: 'Icen',
      price: 65_000,
      stock: 1186,
      images: ['/uploads/icen.webp'],
      isActive: true,
    });

    assert.equal(res.category, 'باتری آلکالاین، قلمی و شارژی');
    assert.ok(res.name.includes('باتری نیم‌قلمی'));
    assert.ok(res.name.includes('AAA'));
    assert.ok(!res.name.includes('جعبه'));
    assert.equal(res.nameEn, 'Icen AAA Alkaline Battery');

    // Verify strict idempotency on repeat cron runs
    const pass2 = enrichProductRecord({
      id: 'prod-3',
      slug: 'icen-aaa',
      sku: '12130004',
      name: res.name,
      nameEn: res.nameEn,
      description: res.description,
      descriptionEn: res.nameEn,
      shortDescription: res.shortDescription,
      seoTitle: res.seoTitle,
      seoDescription: res.seoDescription,
      category: res.category,
      brand: res.brand,
      price: 65_000,
      stock: 1186,
      images: ['/uploads/icen.webp'],
      specifications: res.specifications,
      features: res.features,
      tags: res.tags,
      isActive: true,
    });
    assert.equal(pass2.changed, false);
    assert.equal(pass2.name, res.name);
    assert.equal(pass2.category, res.category);
  });
});

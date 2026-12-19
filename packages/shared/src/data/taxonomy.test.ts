import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  STORE_BRANDS,
  STORE_CATEGORIES,
  categoryForRawName,
  detectBrandId,
  findStoreBrand,
  findStoreCategory,
  normalizeTaxonomyText,
} from './taxonomy';

describe('store taxonomy', () => {
  it('has unique slugs and non-empty match lists', () => {
    const slugs = STORE_CATEGORIES.map((c) => c.slug);
    assert.equal(new Set(slugs).size, slugs.length);
    for (const category of STORE_CATEGORIES) {
      assert.ok(category.match.length > 0, `${category.slug} needs match values`);
      assert.ok(category.name.trim(), `${category.slug} needs a name`);
    }
  });

  it('normalizes Arabic letter variants', () => {
    assert.equal(normalizeTaxonomyText('ايرپاد'), normalizeTaxonomyText('ایرپاد'));
    assert.equal(normalizeTaxonomyText('کابل  میکرو'), 'کابل میکرو');
  });

  it('resolves raw Sepidar categories with any spelling to their page', () => {
    assert.equal(categoryForRawName('کابل و شارژر')?.slug, 'cables-chargers');
    assert.equal(categoryForRawName('هدفون و هندزفري بلوتوث')?.slug, 'headphones');
    assert.equal(categoryForRawName('ايرپاد')?.slug, 'airpods');
    assert.equal(categoryForRawName('کابل ایوایکس')?.slug, 'aux-cables');
    assert.equal(categoryForRawName('فلش 32 گيگ')?.slug, 'flash-memory');
    assert.equal(categoryForRawName('رم 128 گيگ')?.slug, 'flash-memory');
    assert.equal(categoryForRawName('باطري آلكالاين قلم')?.slug, 'batteries');
    assert.equal(categoryForRawName('شارژر ديواري سامسونگ')?.slug, 'cables-chargers');
    assert.equal(categoryForRawName('پاوربانك 30 هزار ميلي آمپر')?.slug, 'powerbank');
    assert.equal(categoryForRawName('فلش 512 گيگ')?.slug, 'flash-memory');
    assert.equal(categoryForRawName('ناشناخته') ?? null, null);
  });

  it('resolves canonical slugs, legacy aliases and raw names as slugs', () => {
    assert.equal(findStoreCategory('headphones')?.slug, 'headphones');
    assert.equal(findStoreCategory('chargers')?.slug, 'cables-chargers');
    assert.equal(findStoreCategory('powerbanks')?.slug, 'powerbank');
    assert.equal(findStoreCategory(encodeURIComponent('کابل و شارژر'))?.slug, 'cables-chargers');
    assert.equal(findStoreCategory('nope') ?? null, null);
  });

  it('detects brands from product names in either language', () => {
    assert.equal(detectBrandId('شارژر فست پکدار10 وات سامسونگ (سریAAA)'), 'samsung');
    assert.equal(detectBrandId('کابل تایپ سی الدینیو مدل LC121'), 'ldnio');
    assert.equal(detectBrandId('چند راهی برق ال دینیو مدل SC5415'), 'ldnio');
    assert.equal(detectBrandId('هدفون بلوتوثی ايردام Earldom'), 'earldom');
    assert.equal(detectBrandId('cable', 'Mcdodo USB-C 100W'), 'mcdodo');
    assert.equal(detectBrandId('کابل کنفی HDMI دو متری MACDODO مدل CA7180'), 'mcdodo');
    assert.equal(detectBrandId('هولدر مگنتی ماشین'), null);
    // "xo" must not match inside unrelated latin words or "سوپر ایکس او جی"
    assert.equal(detectBrandId('box organizer pro'), null);
    assert.equal(detectBrandId('گلس سوپر ایکس او جی SUPER X GLASS (OG)'), 'og');
    assert.equal(detectBrandId('هندزفری XO مدل BE1'), 'xo');
    assert.equal(detectBrandId('فلش 32 گیگ سندیسک SANDISK ULTRA FLAIR USB 3.0'), 'sandisk');
    assert.equal(detectBrandId('کابل دوسر تایپ سی فست شارژ 65 وات گرند مدل GK-82 برند GRAND'), 'grand');
    assert.equal(detectBrandId('فندکی شارژر آلیسون 48وات برند ALLISON'), 'allison');
    assert.equal(detectBrandId('ایرپاد پرروان مدل 3211'), 'proone');
    assert.equal(detectBrandId('ایرپاد بلوتوث ارجینال TRANYO مدل M22'), 'tranyoo');
    assert.equal(detectBrandId('کابل تایپ سی BIVA مدل 07T'), 'biva');
    assert.equal(detectBrandId('شارژر 120 وات MI'), 'xiaomi');
    assert.equal(detectBrandId('هدست سلبریت مدل A31'), 'celebrat');
    assert.equal(detectBrandId('کابل آیفون FOXCON تمام مس'), 'foxconn');
  });

  it('finds brands by id and assigns a real logo file to every brand', () => {
    assert.equal(findStoreBrand('samsung')?.nameFa, 'سامسونگ');
    assert.equal(findStoreBrand('samsung')?.logo, '/images/brands/samsung.webp');
    assert.equal(findStoreBrand('haino teko')?.id, 'hainoteko');
    assert.equal(findStoreBrand('yison')?.id, 'yisson');
    assert.equal(findStoreBrand('kingstar')?.id, 'king');
    assert.equal(findStoreBrand('nope') ?? null, null);
    const ids = STORE_BRANDS.map((b) => b.id);
    assert.equal(new Set(ids).size, ids.length, 'brand ids must be unique');
    const webPublic = path.resolve(__dirname, '../../../../apps/web/public');
    for (const brand of STORE_BRANDS) {
      assert.ok(brand.aliases.length > 0, `${brand.id} needs aliases`);
      assert.ok(brand.logo?.startsWith('/images/brands/'), `${brand.id} needs a logo path`);
      const diskPath = path.join(webPublic, brand.logo!);
      assert.ok(fs.existsSync(diskPath), `missing logo file on disk: ${diskPath}`);
    }
  });
});

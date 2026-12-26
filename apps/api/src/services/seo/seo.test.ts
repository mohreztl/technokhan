import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseContentToArticleBlocks } from './html-blocks';
import { enrichProductRecord } from './product-enricher';
import { matchProductsForArticleText } from './content-generator';

describe('SEO HTML-to-blocks parser', () => {
  it('preserves headings, paragraphs, lists, quotes, and callouts from WordPress/guide HTML', () => {
    const html = `
      <p>مقدمه راهنمای خرید شارژر سریع با&nbsp;کیفیت بالا.</p>
      <h2>معیارهای انتخاب شارژر</h2>
      <ul>
        <li>توان خروجی ۲۵ تا ۶۵ وات</li>
        <li>پشتیبانی از استاندارد PD</li>
      </ul>
      <aside><strong>نکته مهم</strong>از کابل استاندارد استفاده کنید.</aside>
      <blockquote>اصالت کالا مهم‌ترین معیار خرید است.</blockquote>
    `;
    const blocks = parseContentToArticleBlocks(html);
    assert.equal(blocks[0]?.kind, 'paragraph');
    assert.equal(blocks[1]?.kind, 'heading');
    assert.equal(blocks[2]?.kind, 'list');
    assert.equal(blocks[3]?.kind, 'callout');
    assert.equal(blocks[4]?.kind, 'quote');
    if (blocks[2]?.kind === 'list') {
      assert.equal(blocks[2].items.length, 2);
    }
  });

  it('preserves H3 levels, structured HTML tables, and internal links while stripping external links', () => {
    const html = `
      <h2>مقایسه توان شارژرها</h2>
      <h3>جزئیات فنی</h3>
      <p>برای بررسی مدل‌ها به <a href="/category/cables-chargers">بخش شارژر و کابل</a> سر بزنید و از <a href="https://evil.example/x">لینک خارجی</a> دوری کنید.</p>
      <table>
        <thead><tr><th>مدل</th><th>توان</th></tr></thead>
        <tbody><tr><td>PD 25W</td><td>۲۵ وات</td></tr><tr><td>GaN 65W</td><td>۶۵ وات</td></tr></tbody>
      </table>
    `;
    const blocks = parseContentToArticleBlocks(html);
    assert.equal(blocks[0]?.kind, 'heading');
    if (blocks[0]?.kind === 'heading') {
      assert.equal(blocks[0].level, 2);
      assert.equal(blocks[0].text, 'مقایسه توان شارژرها');
    }
    assert.equal(blocks[1]?.kind, 'heading');
    if (blocks[1]?.kind === 'heading') {
      assert.equal(blocks[1].level, 3);
      assert.equal(blocks[1].text, 'جزئیات فنی');
    }
    assert.equal(blocks[2]?.kind, 'paragraph');
    if (blocks[2]?.kind === 'paragraph') {
      assert.ok(blocks[2].text.includes('[بخش شارژر و کابل](/category/cables-chargers)'));
      assert.ok(!blocks[2].text.includes('evil.example'));
      assert.ok(blocks[2].text.includes('لینک خارجی'));
    }
    assert.equal(blocks[3]?.kind, 'table');
    if (blocks[3]?.kind === 'table') {
      assert.deepEqual(blocks[3].headers, ['مدل', 'توان']);
      assert.deepEqual(blocks[3].rows, [
        ['PD 25W', '۲۵ وات'],
        ['GaN 65W', '۶۵ وات'],
      ]);
    }
  });
});

describe('SEO rule-based product enricher', () => {
  it('replaces Sepidar placeholder description, extracts brand/specs/wattage, and computes high SEO score', () => {
    const result = enrichProductRecord({
      id: 'prod-1',
      slug: 'grand-gk82-65w-cable',
      sku: '20160053',
      name: 'كابل دوسر تايپ سي فست شارژ 65 وات گرند مدل GK-82 قابليت كنترل دما داراي LED برند GRAND',
      nameEn: 'Grand GK-82 65W Type-C Cable',
      description:
        'این محصول به‌صورت خودکار از نرم‌افزار حسابداری (سپیدار) ایجاد شده و در انتظار تکمیل توضیحات است.',
      descriptionEn: 'Grand GK-82',
      shortDescription: null,
      category: 'كابل c.c',
      brand: null,
      price: 490_000,
      stock: 8,
      images: ['/uploads/gk82.webp'],
      isActive: true,
    });

    assert.equal(result.brand, 'Grand');
    assert.ok(!result.name.includes('ي') && !result.name.includes('ك'));
    assert.ok(!result.description.includes('نرم‌افزار حسابداری'));
    assert.ok(result.description.length >= 180);
    assert.ok(result.seoTitle.includes('خرید'));
    assert.ok(result.seoDescription.length >= 90 && result.seoDescription.length <= 165);
    assert.ok(result.specifications.length >= 5);
    assert.ok(result.specifications.some((s) => s.label === 'توان خروجی' && s.value.includes('۶۵ وات')));
    assert.ok(result.seoScore >= 85, `Expected score >= 85, got ${result.seoScore}`);
  });

  it('auto-activates in-stock Sepidar drafts ONLY when images exist and quality gate passes', () => {
    const withoutImage = enrichProductRecord({
      id: 'draft-no-img',
      slug: '19100059',
      sku: '19100059',
      name: 'فندكي شارژر آليسون 48وات دو خروجي مدل ALS-A5400 برند ALLISON',
      nameEn: 'Allison Car Charger 48W',
      description: 'این محصول به‌صورت خودکار از نرم‌افزار حسابداری (سپیدار) ایجاد شده و در انتظار تکمیل توضیحات است.',
      descriptionEn: 'Allison',
      shortDescription: null,
      category: 'فندكي شارژر',
      brand: null,
      price: 970_000,
      stock: 4,
      images: [],
      isActive: false,
    });
    assert.equal(withoutImage.shouldActivate, false);
    assert.equal(withoutImage.brand, 'Allison');

    const withImage = enrichProductRecord({
      id: 'draft-with-img',
      slug: 'metal-usb-3-type-c-otg-adapter-pack',
      sku: '22100029',
      name: 'مبدل OTG پکدار فلزی تایپ سی USB3 برند ارلدام',
      nameEn: 'Metal USB 3 Type-C OTG Adapter',
      description: 'این محصول به‌صورت خودکار از نرم‌افزار حسابداری (سپیدار) ایجاد شده و در انتظار تکمیل توضیحات است.',
      descriptionEn: 'OTG Adapter',
      shortDescription: null,
      category: 'مبدل',
      brand: null,
      price: 510_000,
      stock: 24,
      images: ['/uploads/otg.webp'],
      isActive: false,
    });
    assert.equal(withImage.shouldActivate, true);
    assert.ok(withImage.seoScore >= 75);
  });
});

describe('Article ↔ Product bidirectional matcher', () => {
  it('matches in-stock products relevant to an article topic', () => {
    const matched = matchProductsForArticleText(
      {
        slug: 'which-is-the-best-power-bank',
        title: 'کدام پاوربانک برای سفر بهتر است؟ راهنمای خرید پاوربانک فست شارژ',
        tags: ['پاوربانک', 'شارژ سریع'],
      },
      [
        {
          id: '1',
          slug: 'grand-powerbank-10000',
          name: 'پاوربانک ۱۵ وات گرند ظرفیت ۱۰۰۰۰ میلی‌آمپر',
          category: 'پاوربانک',
          brand: 'Grand',
          tags: ['پاوربانک'],
          price: 1_200_000,
          discountPrice: null,
          stock: 5,
          featured: true,
        },
        {
          id: '2',
          slug: 'random-mouse',
          name: 'ماوس بی‌سیم مچر مدل ۱۷۰',
          category: 'موس بی سیم',
          brand: 'Matcher',
          tags: ['موس'],
          price: 450_000,
          discountPrice: null,
          stock: 10,
          featured: false,
        },
      ]
    );

    assert.deepEqual(matched, ['grand-powerbank-10000']);
  });
});

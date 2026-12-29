import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BASALAM_CATEGORY_IDS,
  isBasalamPriorityCohort,
  resolveBasalamCategoryId,
  rialToToman,
  tomanToRial,
} from './basalam.service';

describe('Basalam OpenAPI helpers & category mapping', () => {
  it('converts between Toman and Rials cleanly', () => {
    assert.equal(tomanToRial(2_480_000), 24_800_000);
    assert.equal(rialToToman(24_800_000), 2_480_000);
    assert.equal(tomanToRial(0), 0);
    assert.equal(tomanToRial(-500), 0);
  });

  it('maps Beauty, Speaker, and electronics products to official Basalam leaf categories', () => {
    assert.equal(resolveBasalamCategoryId('سشوار مسافرتی هیسکا مدل H5265'), BASALAM_CATEGORY_IDS.HAIR_DRYER);
    assert.equal(resolveBasalamCategoryId('برس حرارتی صاف‌کننده مو هیسکا مدل H5107'), BASALAM_CATEGORY_IDS.HAIR_STYLER);
    assert.equal(resolveBasalamCategoryId('فرکن سه قلو هیسکا مدل H5410S'), BASALAM_CATEGORY_IDS.HAIR_STYLER);
    assert.equal(resolveBasalamCategoryId('اسپیکر ساندبار بلوتوثی کیمیسو مدل KMS-140'), BASALAM_CATEGORY_IDS.SPEAKER);
    assert.equal(resolveBasalamCategoryId('آداپتور شارژر سریع ۴۵ وات سامسونگ'), BASALAM_CATEGORY_IDS.CHARGER);
    assert.equal(resolveBasalamCategoryId('کابل شارژ تایپ سی الدینیو LS211'), BASALAM_CATEGORY_IDS.MOBILE_CABLE);
    assert.equal(resolveBasalamCategoryId('پاوربانک فست‌شارژ سامسونگ ۲۰۰۰۰'), BASALAM_CATEGORY_IDS.POWERBANK);
    assert.equal(resolveBasalamCategoryId('چندراهی برق هوشمند هیسکا CH-5517EU'), BASALAM_CATEGORY_IDS.POWER_STRIP);
    assert.equal(resolveBasalamCategoryId('ایرپاد و هندزفری بلوتوثی ترانیو M22'), BASALAM_CATEGORY_IDS.WIRELESS_EARBUDS);
    assert.equal(resolveBasalamCategoryId('هدفون و هدست بلوتوثی سلبریت مدل A23'), BASALAM_CATEGORY_IDS.WIRELESS_EARBUDS);
    assert.equal(resolveBasalamCategoryId('کیبورد گیمینگ حرفه‌ای هیسکا مدل HX KEG 440', 'دسته بازی و تجهیزات گیمینگ'), BASALAM_CATEGORY_IDS.KEYBOARD);
    assert.equal(resolveBasalamCategoryId('دسته بازی و گیم‌پد هیسکا مدل HR 73', 'دسته بازی و تجهیزات گیمینگ'), BASALAM_CATEGORY_IDS.GAMEPAD);
    assert.equal(resolveBasalamCategoryId('گلس محافظ صفحه نمایش اوجی'), BASALAM_CATEGORY_IDS.SCREEN_PROTECTOR);
    assert.equal(resolveBasalamCategoryId('دانگل HDMI هیسکا مدل HR30'), BASALAM_CATEGORY_IDS.HDMI_DONGLE);
    assert.equal(resolveBasalamCategoryId('وکیوم سیلر هیسکا مدل HR 82'), BASALAM_CATEGORY_IDS.OTHER_HOME_APPLIANCE);
    assert.equal(resolveBasalamCategoryId('جاکارتی مگنتی موبایل مخصوص آیفون طرح مینیمال مگ‌سیف'), BASALAM_CATEGORY_IDS.OTHER_MOBILE_ACCESSORY);
  });

  it('identifies Beauty, Speaker, and High-Price cohorts for Basalam priority listing', () => {
    assert.equal(isBasalamPriorityCohort({ name: 'سشوار هیسکا H5265', priceToman: 8_356_250 }), 'beauty');
    assert.equal(isBasalamPriorityCohort({ name: 'اسپیکر پارتی هیسکا BOX 1009', priceToman: 56_125_000 }), 'speaker');
    assert.equal(isBasalamPriorityCohort({ name: 'کیبورد گیمینگ هیسکا HX KEG 460', priceToman: 29_800_000 }, 5_000_000), 'high_price');
    assert.equal(isBasalamPriorityCohort({ name: 'کابل شارژ اقتصادی', priceToman: 345_000 }, 5_000_000), null);
  });
});

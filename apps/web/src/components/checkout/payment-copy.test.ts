import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StepPayment } from './step-payment';

test('labels online checkout as live bank payment without demo wording', () => {
  const html = renderToStaticMarkup(createElement(StepPayment, {
    method: 'zarinpal',
    onMethodChange: () => undefined,
    notes: '',
    onNotesChange: () => undefined,
    subtotal: 1_000_000,
    couponCode: null,
  }));
  assert.match(html, /پرداخت آنلاین/);
  assert.match(html, /کارت‌های عضو شتاب/);
  assert.match(html, /پرداخت در محل/);
  assert.doesNotMatch(html, /نمایشی|دمو|آزمایشی|بدون تراکنش واقعی/);
});

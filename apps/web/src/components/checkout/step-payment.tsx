'use client';

import { useState } from 'react';
import { Banknote, Check, CreditCard, ShieldCheck, Tag, X } from 'lucide-react';
import type { PaymentMethod } from '@technokhan/shared';
import { formatToman, toEnglishDigits } from '@technokhan/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Radio } from '@/components/ui/radio';
import { Textarea } from '@/components/ui/textarea';
import { showToast } from '@/components/ui/toaster';
import { ordersApi } from '@/lib/api/endpoints';
import { useCart } from '@/lib/store/cart-store';

/** Cash on delivery is only offered below this subtotal (Toman). */
export const COD_MAX_SUBTOTAL = 10_000_000;

export interface StepPaymentProps {
  method: PaymentMethod;
  onMethodChange: (method: PaymentMethod) => void;
  notes: string;
  onNotesChange: (value: string) => void;
  subtotal: number;
  couponCode: string | null;
}

/** Checkout step ۲ — payment method, inline coupon entry, and order notes. */
export function StepPayment({ method, onMethodChange, notes, onNotesChange, subtotal, couponCode }: StepPaymentProps) {
  const codAllowed = subtotal <= COD_MAX_SUBTOTAL;
  const { setCoupon } = useCart();
  const [code, setCode] = useState(couponCode ?? '');
  const [validating, setValidating] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);

  const applyCoupon = async () => {
    const normalized = toEnglishDigits(code).trim().toUpperCase();
    if (!normalized) return;
    setCouponError(null);
    setValidating(true);
    try {
      const res = await ordersApi.validateCoupon(normalized, subtotal);
      if (!res.ok) {
        setCoupon(null);
        setCouponError(res.error || 'بررسی کد تخفیف ناموفق بود');
        return;
      }
      const r = res.data;
      if (r.valid) {
        setCoupon(r.code ?? normalized, r.coupon);
        setCode(r.code ?? normalized);
        showToast.success('کد تخفیف اعمال شد', formatToman(r.discount));
      } else {
        setCoupon(null);
        setCouponError(r.message || 'کد تخفیف نامعتبر است');
      }
    } catch (e) {
      setCoupon(null);
      setCouponError(e instanceof Error ? e.message : 'بررسی کد تخفیف ناموفق بود');
    } finally {
      setValidating(false);
    }
  };

  const removeCoupon = () => {
    setCoupon(null);
    setCode('');
    setCouponError(null);
  };

  return (
    <div className="space-y-6">
      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-medium">روش پرداخت</legend>
        <Radio
          variant="card"
          name="payment-method"
          value="zarinpal"
          checked={method === 'zarinpal'}
          onChange={() => onMethodChange('zarinpal')}
          icon={<CreditCard className="h-5 w-5" aria-hidden="true" />}
          label="پرداخت آنلاین"
          description="پرداخت امن از طریق درگاه بانکی با کلیه کارت‌های عضو شتاب"
          trailing={
            <span className="flex items-center gap-1 text-xs text-success">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              امن
            </span>
          }
        />
        <Radio
          variant="card"
          name="payment-method"
          value="cod"
          checked={method === 'cod'}
          disabled={!codAllowed}
          onChange={() => onMethodChange('cod')}
          icon={<Banknote className="h-5 w-5" aria-hidden="true" />}
          label="پرداخت در محل"
          description={
            codAllowed
              ? 'پرداخت مبلغ سفارش هنگام تحویل کالا به پیک'
              : `برای سفارش‌های بالای ${formatToman(COD_MAX_SUBTOTAL)} فقط پرداخت آنلاین ممکن است`
          }
        />
      </fieldset>

      <div className="rounded-2xl border border-border/70 bg-card/80 p-4">
        <div className="flex items-end gap-2">
          <Input
            id="checkout-coupon-code"
            label="کد تخفیف (اختیاری)"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase());
              setCouponError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void applyCoupon();
              }
            }}
            placeholder="مثلاً TECH10"
            dir="ltr"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            className="font-mono uppercase tracking-widest"
            startIcon={<Tag className="h-4 w-4" aria-hidden="true" />}
            containerClassName="flex-1"
            disabled={Boolean(couponCode)}
          />
          {couponCode ? (
            <Button type="button" variant="outline" size="lg" onClick={removeCoupon} aria-label="حذف کد تخفیف">
              <X className="h-4 w-4" aria-hidden="true" />
              حذف
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={() => void applyCoupon()}
              loading={validating}
              disabled={!code.trim()}
            >
              اعمال کد
            </Button>
          )}
        </div>
        {couponCode && (
          <p role="status" className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-success">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            کد تخفیف <span className="font-mono">{couponCode}</span> روی سفارش شما اعمال شد.
          </p>
        )}
        {couponError && (
          <p role="alert" className="mt-2 text-xs text-destructive">
            {couponError}
          </p>
        )}
      </div>

      <Textarea
        id="order-notes"
        label="توضیحات سفارش (اختیاری)"
        rows={3}
        maxLength={500}
        value={notes}
        onChange={(e) => onNotesChange(e.target.value)}
        placeholder="مثلاً: لطفاً قبل از ارسال تماس بگیرید"
      />
    </div>
  );
}

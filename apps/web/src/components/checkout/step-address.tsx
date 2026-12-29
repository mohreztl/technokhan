'use client';

import { useState } from 'react';
import { Bike, MapPin, Plus, RefreshCw, Truck, Zap } from 'lucide-react';
import type { Address, ShippingAddressInput, ShippingMethod } from '@technokhan/shared';
import { SHIPPING_METHODS, computeShipping, formatToman, isTehranAddress } from '@technokhan/shared';
import { Button } from '@/components/ui/button';
import { Radio } from '@/components/ui/radio';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { showToast } from '@/components/ui/toaster';
import { useAddressMutations } from '@/lib/hooks';
import { AddressCard } from './address-card';
import { AddressForm } from './address-form';

export interface StepAddressProps {
  addresses: Address[];
  loading: boolean;
  loadError?: string | null;
  onRetry?: () => void;
  selected: Address | null;
  onSelect: (address: Address) => void;
  /** a freshly created address (saved or one-off) — the flow selects it */
  onCreated: (address: Address) => void;
  shippingMethod: ShippingMethod;
  onShippingMethodChange: (method: ShippingMethod) => void;
  netSubtotal: number;
  error?: string | null;
}

/** Checkout step ۱ — pick a saved address or add a new one, plus delivery method. */
export function StepAddress({
  addresses,
  loading,
  loadError,
  onRetry,
  selected,
  onSelect,
  onCreated,
  shippingMethod,
  onShippingMethodChange,
  netSubtotal,
  error,
}: StepAddressProps) {
  const [open, setOpen] = useState(false);
  const { create } = useAddressMutations();

  const handleSubmit = async (values: ShippingAddressInput, { save }: { save: boolean }) => {
    try {
      if (save) {
        const created = await create.mutateAsync({ ...values });
        onCreated(created);
        showToast.success('آدرس ذخیره شد');
      } else {
        onCreated({ ...values, id: `local-${Date.now()}` });
      }
      setOpen(false);
    } catch (e) {
      showToast.error('ذخیرهٔ آدرس ناموفق بود', e instanceof Error ? e.message : undefined);
    }
  };

  const selectedKey = selected ? (selected.id ?? JSON.stringify(selected)) : null;

  return (
    <div className="space-y-4">
      {loading ? (
        <div className="space-y-3" aria-busy="true" aria-label="در حال بارگذاری آدرس‌ها">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 text-center text-sm">
          <p className="mb-3">{loadError}</p>
          {onRetry && (
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              تلاش دوباره
            </Button>
          )}
        </div>
      ) : addresses.length === 0 ? (
        <div className="space-y-4 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary/15 text-secondary">
              <MapPin className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-bold text-foreground">ثبت آدرس ارسال سفارش</p>
              <p className="text-xs text-muted-foreground">اطلاعات گیرنده و نشانی دقیق را وارد کنید.</p>
            </div>
          </div>
          <AddressForm
            mode="checkout"
            onSubmit={handleSubmit}
            submitting={create.isPending}
            submitLabel="تایید و استفاده از این آدرس"
          />
        </div>
      ) : (
        <div role="radiogroup" aria-label="آدرس ارسال" className="space-y-3">
          {addresses.map((address) => {
            const key = address.id ?? JSON.stringify(address);
            return (
              <AddressCard
                key={key}
                address={address}
                selected={key === selectedKey}
                onSelect={() => onSelect(address)}
              />
            );
          })}
          <Button variant="outline" size="lg" className="w-full border-dashed" onClick={() => setOpen(true)}>
            <Plus className="h-5 w-5" aria-hidden="true" />
            افزودن آدرس جدید
          </Button>
        </div>
      )}

      <fieldset className="space-y-3 pt-2">
        <legend className="mb-2 text-sm font-bold text-foreground">روش ارسال</legend>
        {SHIPPING_METHODS.map((opt) => {
          const tehranOk = !opt.tehranOnly || isTehranAddress(selected);
          const cost = computeShipping(netSubtotal, opt.id);
          const Icon = opt.id === 'tehran_express' ? Zap : opt.id === 'tehran_courier_cod' ? Bike : Truck;
          const trailing = opt.postpaid ? (
            <span className="whitespace-nowrap text-xs font-bold text-secondary">پس‌کرایه</span>
          ) : cost === 0 ? (
            <span className="whitespace-nowrap text-xs font-bold text-success">رایگان</span>
          ) : (
            <span className="whitespace-nowrap text-xs font-bold tabular-nums">{formatToman(cost)}</span>
          );
          return (
            <Radio
              key={opt.id}
              variant="card"
              name="shipping-method"
              value={opt.id}
              checked={shippingMethod === opt.id}
              disabled={!tehranOk}
              onChange={() => onShippingMethodChange(opt.id)}
              icon={<Icon className="h-5 w-5" aria-hidden="true" />}
              label={opt.label}
              description={
                tehranOk
                  ? opt.description
                  : 'این روش فقط برای آدرس‌های استان و شهر تهران فعال است'
              }
              trailing={trailing}
            />
          );
        })}
      </fieldset>

      {error && (
        <p role="alert" className="text-xs font-semibold text-destructive">
          {error}
        </p>
      )}

      <ResponsiveDialog
        open={open}
        onOpenChange={setOpen}
        title="آدرس جدید"
        description="اطلاعات گیرنده و آدرس ارسال را وارد کنید."
        snapPoints={[0.92]}
        desktopClassName="max-w-lg"
      >
        <AddressForm mode="checkout" onSubmit={handleSubmit} submitting={create.isPending} submitLabel="استفاده از این آدرس" />
      </ResponsiveDialog>
    </div>
  );
}

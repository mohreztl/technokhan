import axios from 'axios';
import { config } from '../config';
import { logger } from '../lib/logger';

/**
 * Zibal payment gateway v1 client. All amounts are Rial (Zibal only accepts Rial).
 * https://help.zibal.ir/IPG/API/
 */
const API_BASE = 'https://api.zibal.ir/v1';
const GATEWAY_START_URL = 'https://gateway.zibal.ir/start';

interface RequestData {
  trackId?: number;
  result: number;
  message?: string;
  payLink?: string;
}

interface VerifyData {
  result: number;
  refNumber?: number;
  cardNumber?: string;
  amount?: number;
}

export type RequestResult =
  | { ok: true; trackId: string; paymentUrl: string }
  | { ok: false; code: number; message: string };

export type VerifyResult =
  | { ok: true; code: number; refId: string; cardPan?: string }
  | { ok: false; code: number; message: string };

const ERROR_MESSAGES: Record<number, string> = {
  102: 'درگاه پرداخت فعال نیست',
  103: 'شناسه پذیرنده نامعتبر است',
  104: 'شناسه پذیرنده نامعتبر است',
  105: 'مبلغ پرداخت خارج از محدوده مجاز است',
  106: 'آدرس بازگشت (callback) معتبر نیست',
  113: 'آدرس بازگشت با آدرس ثبت‌شده در درگاه مطابقت ندارد',
  202: 'پرداخت ناموفق بود یا توسط کاربر لغو شد',
  203: 'شناسه تراکنش نامعتبر است',
};

function messageFor(code: number, fallback?: string): string {
  return ERROR_MESSAGES[code] || fallback || 'خطا در ارتباط با درگاه پرداخت';
}

function isConfiguredMerchant(merchant: string): boolean {
  return Boolean(merchant && merchant.toLowerCase() !== 'zibal');
}

export async function requestPayment(input: {
  amount: number;
  callbackUrl: string;
  description: string;
  mobile?: string;
}): Promise<RequestResult> {
  if (!isConfiguredMerchant(config.zibal.merchantId)) {
    return { ok: false, code: 103, message: 'درگاه پرداخت آنلاین پیکربندی نشده است' };
  }
  try {
    const { data } = await axios.post<RequestData>(
      `${API_BASE}/request`,
      {
        merchant: config.zibal.merchantId,
        // Zibal expects Rial; the app works in Toman everywhere.
        amount: Math.round(input.amount) * 10,
        callbackUrl: input.callbackUrl,
        description: input.description,
        mobile: input.mobile,
      },
      { timeout: config.zibal.timeoutMs }
    );

    if (data.result === 100 && data.trackId) {
      const trackId = String(data.trackId);
      return { ok: true, trackId, paymentUrl: data.payLink || `${GATEWAY_START_URL}/${trackId}` };
    }
    logger.error({ zibal: data }, 'Zibal request rejected');
    return { ok: false, code: data.result, message: messageFor(data.result, data.message) };
  } catch (error) {
    logger.error(
      { code: axios.isAxiosError(error) ? error.code : undefined, status: axios.isAxiosError(error) ? error.response?.status : undefined, message: error instanceof Error ? error.message : String(error) },
      'Zibal request failed'
    );
    return { ok: false, code: -1, message: 'ارتباط با درگاه پرداخت برقرار نشد' };
  }
}

export async function verifyPayment(input: { trackId: string; amount?: number }): Promise<VerifyResult> {
  if (!isConfiguredMerchant(config.zibal.merchantId)) {
    return { ok: false, code: 103, message: 'درگاه پرداخت آنلاین پیکربندی نشده است' };
  }
  try {
    const { data } = await axios.post<VerifyData>(
      `${API_BASE}/verify`,
      { merchant: config.zibal.merchantId, trackId: Number(input.trackId) },
      { timeout: config.zibal.timeoutMs }
    );

    // 201 = already verified before (Zibal IPG v1).
    if (data.result === 100 || data.result === 201) {
      if (
        typeof input.amount === 'number' &&
        typeof data.amount === 'number' &&
        data.amount !== Math.round(input.amount) * 10
      ) {
        logger.error({ expectedRial: Math.round(input.amount) * 10, actualRial: data.amount }, 'Zibal amount mismatch');
        return { ok: false, code: -50, message: 'مبلغ پرداخت‌شده با مبلغ تراکنش مطابقت ندارد' };
      }
      return {
        ok: true,
        code: data.result,
        refId: String(data.refNumber ?? ''),
        cardPan: data.cardNumber,
      };
    }
    logger.error({ zibal: data }, 'Zibal verify rejected');
    return { ok: false, code: data.result, message: messageFor(data.result) };
  } catch (error) {
    logger.error(
      { code: axios.isAxiosError(error) ? error.code : undefined, status: axios.isAxiosError(error) ? error.response?.status : undefined, message: error instanceof Error ? error.message : String(error) },
      'Zibal verify failed'
    );
    return { ok: false, code: -1, message: 'ارتباط با درگاه پرداخت برقرار نشد' };
  }
}

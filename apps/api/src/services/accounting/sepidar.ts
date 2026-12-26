import axios, { AxiosInstance } from 'axios';
import https from 'node:https';
import { config } from '../../config';

/**
 * Sepidar accounting (همکاران سیستم) REST client.
 *
 * The web service is served by the customer's own Sepidar installation. Both
 * the URL and the endpoint paths are configurable because installations differ.
 * Authentication uses the same Token/password headers as the WordPress plugin.
 */

export interface SepidarItem {
  /** Item code — the one-to-one key mapped to Product.sku */
  code: string;
  name: string;
  sellPrice: number;
  barcode?: string;
  unit?: string;
  group?: string;
  /** Available stock across warehouses, when the endpoint returns it */
  stock?: number;
}

export interface SepidarClientOptions {
  baseUrl?: string;
  username?: string;
  password?: string;
  /** Endpoint paths (with leading slash), overridable per installation */
  itemsPath?: string;
  stockPath?: string;
  timeoutMs?: number;
  stockCode?: number;
  priceListId?: number;
  pageSize?: number;
}

/** Apply percentage markup to a Sepidar base sell price (default 0% for direct retail SaleTypeCode). */
export function applySepidarMarkup(
  basePrice: number,
  markupPercent = config.sepidar.priceMarkupPercent
): number {
  if (!Number.isFinite(basePrice) || basePrice <= 0) return 0;
  return Math.round((basePrice * (100 + markupPercent)) / 100);
}

/** True when a Toman price represents a real retail price rather than 0 or a 1-Rial (0.1 Toman) placeholder. */
export function isValidSepidarPrice(
  tomanPrice: number,
  minValidPrice = config.sepidar.minValidPrice
): boolean {
  return Number.isFinite(tomanPrice) && tomanPrice >= minValidPrice;
}

function firstDefined(...values: Array<string | number | undefined | null>): string | number | undefined {
  return values.find((v) => v !== undefined && v !== null && v !== '') ?? undefined;
}

/** Extract a number from Sepidar's various numeric shapes ("1,234"/"1234.0"). */
function toNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const n = Number(value.replace(/[,٬]/g, ''));
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
}

export class SepidarClient {
  private http: AxiosInstance;
  private itemsPath: string;
  private stockPath: string;
  private stockCode: number;
  private priceListId: number;
  private pageSize: number;

  constructor(options: SepidarClientOptions = {}) {
    const baseUrl = options.baseUrl ?? config.sepidar.baseUrl;
    const username = options.username ?? config.sepidar.username;
    const password = options.password ?? config.sepidar.password;
    if (!baseUrl || !username || !password) {
      throw new Error('Sepidar is not configured (SEPIDAR_BASE_URL/USERNAME/PASSWORD)');
    }
    this.itemsPath = options.itemsPath ?? process.env.SEPIDAR_ITEMS_PATH ?? '/v1/GetInventory/';
    this.stockPath = options.stockPath ?? process.env.SEPIDAR_STOCK_PATH ?? this.itemsPath;
    this.stockCode = options.stockCode ?? config.sepidar.stockCode;
    this.priceListId = options.priceListId ?? config.sepidar.priceListId;
    this.pageSize = options.pageSize ?? 100;
    const allowInsecureTls = ['1', 'true', 'yes'].includes(
      (process.env.SEPIDAR_INSECURE_TLS || '').toLowerCase()
    );
    this.http = axios.create({
      baseURL: baseUrl,
      timeout: options.timeoutMs ?? config.sepidar.timeoutMs,
      headers: { 'Content-Type': 'application/json; charset=utf-8', Token: username, password },
      ...(allowInsecureTls ? { httpsAgent: new https.Agent({ rejectUnauthorized: false }) } : {}),
    });
  }

  hasSeparateStockEndpoint(): boolean {
    return this.stockPath !== this.itemsPath;
  }

  private query(page: number): Record<string, unknown> {
    const query: Record<string, unknown> = {
      offset: page,
      limit: this.pageSize,
      StockCode: this.stockCode,
    };
    if (this.priceListId > 0) query.SaleTypeCode = this.priceListId;
    return query;
  }

  private async getWithRetry(path: string, page: number, maxAttempts = 3) {
    let lastError: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await this.http.get(path, { params: this.query(page) });
      } catch (err) {
        lastError = err;
        const status = axios.isAxiosError(err) ? err.response?.status : undefined;
        const retryable = !status || status >= 500 || status === 429;
        if (!retryable || attempt === maxAttempts) break;
        const delayMs = 1500 * Math.pow(2, attempt - 1);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
    throw lastError;
  }

  private async fetchPage(path: string, page: number): Promise<SepidarItem[]> {
    const response = await this.getWithRetry(path, page);
    const raw: unknown = response.data;
    const list: unknown[] = Array.isArray(raw)
      ? raw
      : Array.isArray((raw as { Data?: unknown[] })?.Data)
        ? (raw as { Data: unknown[] }).Data
        : [];

    return list
      .map((entry): SepidarItem | null => {
        if (!entry || typeof entry !== 'object') return null;
        const e = entry as Record<string, unknown>;
        const code = firstDefined(
          e.ItemCode as string,
          e.Code as string,
          e.code as string,
          e.ItemID as number,
          e.ItemId as number,
          e.Id as number
        );
        const name = firstDefined(
          e.ItemTitle as string,
          e.Title as string,
          e.Name as string,
          e.name as string
        );
        const tomanPrice = toNumber(
          firstDefined(
            e.TomanPrice as number,
            e.SellPrice as number,
            e.SalesPrice as number,
            e.Price as number
          )
        );
        const rialPrice = toNumber(firstDefined(e.RialPrice as number, e.Fee as number));
        const sellPrice = tomanPrice ?? (rialPrice === undefined ? undefined : rialPrice / 10);
        if (code === undefined || name === undefined || sellPrice === undefined) return null;
        return {
          code: String(code),
          name: String(name),
          sellPrice,
          barcode: firstDefined(
            e.ItemBarCode as string,
            e.Barcode as string,
            e.BarCode as string
          ) as string | undefined,
          unit: firstDefined(
            e.UnitTitle as string,
            e.Unit as string,
            e.UnitName as string
          ) as string | undefined,
          group: firstDefined(
            e.SaleGroupTitle as string,
            e.GroupName as string,
            e.Category as string
          ) as string | undefined,
          stock: toNumber(
            firstDefined(
              e.Quantity as number,
              e.Stock as number,
              e.Available as number,
              e.Inventory as number
            )
          ),
        };
      })
      .filter((item): item is SepidarItem => item !== null);
  }

  /** All sellable items with their current base sell price. */
  async fetchItems(): Promise<SepidarItem[]> {
    const items: SepidarItem[] = [];
    for (let page = 1; page <= 1000; page++) {
      const batch = await this.fetchPage(this.itemsPath, page);
      items.push(...batch);
      if (batch.length < this.pageSize) break;
    }
    return items;
  }

  /** Stock per item code summed across pages. */
  async fetchStocks(): Promise<Map<string, number>> {
    const stocks = new Map<string, number>();
    for (let page = 1; page <= 1000; page++) {
      const batch = await this.fetchPage(this.stockPath, page);
      for (const item of batch) {
        if (item.stock === undefined) continue;
        stocks.set(item.code, (stocks.get(item.code) ?? 0) + item.stock);
      }
      if (batch.length < this.pageSize) break;
    }
    return stocks;
  }
}

import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';
import axios, { type AxiosInstance } from 'axios';
import { applySepidarMarkup, isValidSepidarPrice, SepidarClient } from './sepidar';

describe('Sepidar accounting client & markup', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it('applies markup and rejects zero or 1-Rial placeholder prices', () => {
    assert.equal(applySepidarMarkup(657_000, 0), 657_000);
    assert.equal(applySepidarMarkup(525_000, 25), 656_250);
    assert.equal(applySepidarMarkup(0, 0), 0);
    assert.equal(isValidSepidarPrice(657_000, 1_000), true);
    assert.equal(isValidSepidarPrice(0, 1_000), false);
    assert.equal(isValidSepidarPrice(0.1, 1_000), false);
  });

  it('reads paginated inventory using Token/password headers and Sepidar fields', async () => {
    const requests: Array<{ url: string; params: Record<string, unknown> }> = [];
    let capturedHeaders: Record<string, unknown> = {};

    mock.method(axios, 'create', (cfg?: { headers?: Record<string, unknown> }) => {
      capturedHeaders = cfg?.headers ?? {};
      return {
        get: async (url: string, opts?: { params?: Record<string, unknown> }) => {
          const params = opts?.params ?? {};
          requests.push({ url, params });
          const offset = Number(params.offset);
          const data =
            offset === 1
              ? Array.from({ length: 100 }, (_, i) => ({
                  ItemCode: `SKU-${i + 1}`,
                  ItemTitle: `Product ${i + 1}`,
                  TomanPrice: 125_000,
                  Quantity: 4,
                  SaleGroupTitle: 'Accessories',
                  ItemBarCode: `BC-${i + 1}`,
                }))
              : [
                  {
                    ItemCode: 'SKU-101',
                    ItemTitle: 'Last product',
                    RialPrice: 2_500_000,
                    Quantity: 2,
                  },
                ];
          return { data };
        },
      } as unknown as AxiosInstance;
    });

    const client = new SepidarClient({
      baseUrl: 'http://sepidar.local:8080',
      username: 'Iraniam',
      password: 'secret',
      priceListId: 2,
      stockCode: 1,
      pageSize: 100,
    });

    const items = await client.fetchItems();
    const stocks = await client.fetchStocks();

    assert.equal(client.hasSeparateStockEndpoint(), false);
    assert.equal(items.length, 101);
    assert.equal(items[0]?.code, 'SKU-1');
    assert.equal(items[0]?.name, 'Product 1');
    assert.equal(items[0]?.sellPrice, 125_000);
    assert.equal(items[0]?.stock, 4);
    assert.equal(items[0]?.barcode, 'BC-1');
    assert.equal(items[100]?.sellPrice, 250_000);
    assert.equal(stocks.get('SKU-1'), 4);
    assert.equal(stocks.get('SKU-101'), 2);
    assert.equal(capturedHeaders.Token, 'Iraniam');
    assert.equal(capturedHeaders.password, 'secret');
    assert.equal(requests[0]?.url, '/v1/GetInventory/');
    assert.deepEqual(requests[0]?.params, { offset: 1, limit: 100, StockCode: 1, SaleTypeCode: 2 });
    assert.deepEqual(requests[1]?.params, { offset: 2, limit: 100, StockCode: 1, SaleTypeCode: 2 });
  });
});

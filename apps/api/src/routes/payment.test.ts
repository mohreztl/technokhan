import assert from 'node:assert/strict';
import { after, afterEach, before, describe, it, mock } from 'node:test';
import Fastify, { type FastifyInstance } from 'fastify';
import axios from 'axios';
import { config } from '../config';
import { prisma } from '../lib/prisma';
import { ApiError } from '../lib/errors';
import * as zibal from '../services/zibal.service';
import { paymentRoutes } from './payment';

describe('paymentRoutes & zibal service', () => {
  let app: FastifyInstance;
  const originalFindUnique = prisma.paymentTransaction.findUnique;
  const originalMerchant = config.zibal.merchantId;

  before(async () => {
    app = Fastify();
    app.decorate('authenticate', async () => undefined);
    app.setErrorHandler((error: Error & { statusCode?: number; code?: string }, _request, reply) => {
      const status = error instanceof ApiError ? error.statusCode : (error.statusCode ?? 500);
      reply.status(status).send({ success: false, error: error.message });
    });
    await app.register(paymentRoutes, { prefix: '/payment' });
    await app.ready();
  });

  afterEach(() => {
    prisma.paymentTransaction.findUnique = originalFindUnique;
    (config.zibal as { merchantId: string }).merchantId = originalMerchant;
    mock.restoreAll();
  });

  after(async () => {
    await app.close();
  });

  it('rejects DEMO-* authorities on /payment/verify', async () => {
    prisma.paymentTransaction.findUnique = (async () => ({
      id: 'tx-demo',
      orderId: 'order-1',
      amount: 100_000,
      authority: 'DEMO-tx-demo',
      status: 'pending',
      gateway: 'demo',
      refId: null,
      cardNumber: null,
      errorCode: null,
      errorMessage: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      order: { status: 'pending', trackingCode: 'OR-1234', user: { phoneNumber: '09120000000' } },
    })) as unknown as typeof prisma.paymentTransaction.findUnique;

    const res = await app.inject({
      method: 'POST',
      url: '/payment/verify',
      payload: { authority: 'DEMO-tx-demo', status: 'OK' },
    });
    assert.equal(res.statusCode, 400);
    assert.match(res.json().error, /غیرفعال/);
  });

  it('zibal.requestPayment rejects the sandbox "zibal" test merchant', async () => {
    (config.zibal as { merchantId: string }).merchantId = 'zibal';
    const result = await zibal.requestPayment({
      amount: 50_000,
      callbackUrl: 'https://technokhan.com/checkout/callback',
      description: 'test',
    });
    assert.equal(result.ok, false);
  });

  it('zibal.requestPayment builds https://gateway.zibal.ir/start/<trackId> on result 100', async () => {
    (config.zibal as { merchantId: string }).merchantId = 'real-merchant-id-123456';
    mock.method(axios, 'post', async () => ({
      data: { result: 100, trackId: 987654321, message: 'success' },
    }));

    const result = await zibal.requestPayment({
      amount: 50_000,
      callbackUrl: 'https://technokhan.com/checkout/callback',
      description: 'test order',
    });
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.trackId, '987654321');
      assert.equal(result.paymentUrl, 'https://gateway.zibal.ir/start/987654321');
    }
  });

  it('zibal.verifyPayment accepts 100 and 201 and rejects amount mismatch', async () => {
    (config.zibal as { merchantId: string }).merchantId = 'real-merchant-id-123456';

    mock.method(axios, 'post', async () => ({
      data: { result: 201, refNumber: 112233, cardNumber: '603799******1234', amount: 500_000 },
    }));
    const okRes = await zibal.verifyPayment({ trackId: '987654321', amount: 50_000 });
    assert.equal(okRes.ok, true);
    if (okRes.ok) {
      assert.equal(okRes.refId, '112233');
    }

    const mismatch = await zibal.verifyPayment({ trackId: '987654321', amount: 40_000 });
    assert.equal(mismatch.ok, false);
  });
});

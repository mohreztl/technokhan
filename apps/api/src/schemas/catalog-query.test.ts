import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { loginPasswordSchema, productQuerySchema, registerSchema } from './index';

describe('productQuerySchema', () => {
  it('parses comma-separated brands/features and merchandising sorts', () => {
    const query = productQuerySchema.parse({ brands: 'Anker,Baseus', features: 'GaN,۱۰۰ وات', sortBy: 'popular', inStock: 'true' });
    assert.deepEqual(query.brands, ['Anker', 'Baseus']);
    assert.deepEqual(query.features, ['GaN', '۱۰۰ وات']);
    assert.equal(query.sortBy, 'popular');
    assert.equal(query.inStock, true);
  });

  it('parses the public deals flag', () => {
    assert.equal(productQuerySchema.parse({ deals: 'true' }).deals, true);
    assert.equal(productQuerySchema.parse({}).deals, undefined);
  });

  it('parses discount, review and editorial filters', () => {
    const query = productQuerySchema.parse({ minDiscount: '10', minReviews: '150', editorChoice: 'true', sortBy: 'discount' });
    assert.equal(query.minDiscount, 10);
    assert.equal(query.minReviews, 150);
    assert.equal(query.editorChoice, true);
    assert.equal(query.sortBy, 'discount');
  });

  it('enforces upper bounds on pagination, list filters, password lengths, and OTP-verified registration', () => {
    assert.throws(() => productQuerySchema.parse({ page: '9999' }));
    assert.throws(() =>
      loginPasswordSchema.parse({ username: 'admin', password: 'a'.repeat(129) })
    );
    assert.throws(() =>
      registerSchema.parse({
        username: 'newuser',
        password: 'Password123',
        phoneNumber: '09123456789',
      })
    );
    const validReg = registerSchema.parse({
      username: 'newuser',
      password: 'Password123',
      phoneNumber: '09123456789',
      code: '123456',
    });
    assert.equal(validReg.code, '123456');
  });
});

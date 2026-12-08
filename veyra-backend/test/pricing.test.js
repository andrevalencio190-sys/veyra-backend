import assert from 'node:assert/strict';
import test from 'node:test';
import { quotePrice } from '../src/pricing.js';

test('tarifa: 4,2 km = R$ 12,98', () => {
  const q = quotePrice(4.2);
  assert.equal(q.totalCents, 1298);
  assert.equal(q.commissionCents, 325); // 25% arredondado
  assert.equal(q.courierPayoutCents, 973);
});
test('tarifa mínima R$ 10,00', () => {
  assert.equal(quotePrice(1).totalCents, 1000);
});
test('distância inválida rejeitada', () => {
  assert.throws(() => quotePrice(0));
  assert.throws(() => quotePrice('abc'));
});

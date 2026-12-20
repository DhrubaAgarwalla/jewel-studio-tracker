import test from 'node:test';
import assert from 'node:assert/strict';
import { PARTNERS, SPLIT_PERCENT, settlements, splitAmount } from '../src/lib/partners.js';

test('only the two active partners share revenue and profit equally', () => {
  assert.deepEqual(PARTNERS.map(p => p.id), ['mukul', 'abhishek']);
  assert.equal(SPLIT_PERCENT, 50);
  assert.deepEqual(splitAmount(1501), { mukul: 750.5, abhishek: 750.5 });
  assert.deepEqual(splitAmount(-80), { mukul: -40, abhishek: -40 });
  assert.deepEqual(splitAmount(0), { mukul: 0, abhishek: 0 });
});

test('credits and debits stay with their original partners', () => {
  const balances = settlements(800, [
    { partner: 'mukul', type: 'cr', amount: '1000' },
    { partner: 'abhishek', type: 'db', amount: 200 },
    { partner: 'mukul', type: 'db', amount: 300 },
    { partner: 'abhishek', type: 'cr', amount: 300 },
  ]);
  assert.deepEqual(balances.mukul, { totalCr: 1000, totalDb: 300, net: 700, sharedNet: 700, directAdjustment: 0, profitShare: 400, settlement: -300 });
  assert.deepEqual(balances.abhishek, { totalCr: 300, totalDb: 200, net: 100, sharedNet: 100, directAdjustment: 0, profitShare: 400, settlement: 300 });
});

test('odd paise and negative amounts reconcile without rounding drift', () => {
  for (const amount of [0.01, -0.01, 10.99, -10.99, 0.1 + 0.2]) {
    const { mukul, abhishek } = splitAmount(amount);
    assert.equal(Math.round((mukul + abhishek) * 100), Math.round(amount * 100));
    assert.ok(Math.abs(mukul - abhishek) < 0.010001);
  }
});

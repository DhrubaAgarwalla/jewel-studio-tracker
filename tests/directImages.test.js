import test from 'node:test';
import assert from 'node:assert/strict';
import { batchCost, batchDetails, directEntry } from '../src/lib/directImages.js';
import { settlements } from '../src/lib/partners.js';

const batch = { count: 10, rate: 20, method: 'upi', date: '2026-12-01', reference: 'Batch 1' };
const base = [
  { partner: 'mukul', type: 'cr', amount: 750 },
  { partner: 'abhishek', type: 'cr', amount: 250 },
];

test('a direct batch is one Mukul debit with a recoverable count and rate', () => {
  const row = directEntry(batch);
  assert.equal(row.amount, 200);
  assert.equal(row.partner, 'mukul');
  assert.equal(row.type, 'db');
  assert.deepEqual(batchDetails(row), batch);
  assert.throws(() => batchDetails({ ...row, amount: 240 }));
});

test('full cost transfers even without sales and across edits or deletion', () => {
  const row = directEntry(batch);
  const empty = settlements(0, [row]);
  assert.equal(empty.mukul.settlement, 200);
  assert.equal(empty.abhishek.settlement, -200);
  assert.equal(empty.mukul.profitShare, 0);
  const edit = directEntry({ ...batch, count: 3, rate: 12.25 });
  for (const [items, cost] of [[[row], 200], [[edit], 36.75], [[row, edit], 236.75], [[], 0]]) {
    const { mukul, abhishek } = settlements(1000, [...base, ...items]);
    assert.equal(mukul.profitShare, 500);
    assert.equal(abhishek.profitShare, 500);
    assert.equal(mukul.sharedNet, 750);
    assert.equal(mukul.net, 750 - cost);
    assert.equal(mukul.settlement, -250 + cost);
    assert.equal(abhishek.settlement, 250 - cost);
  }
});

test('manual debits remain ordinary and validation rejects invalid rates or counts', () => {
  assert.equal(batchCost('3', '0.29'), 0.87);
  for (const [count, rate] of [[0,5], [1.2,3], [1,-1], [-1,2], [1,0], [2,2.123], [1,''], [1,'abc']]) {
    assert.equal(batchCost(count, rate), null);
  }
  const manual = { ...directEntry(batch), source_type: '' };
  assert.equal(settlements(0, [manual]).abhishek.settlement, 0);
});

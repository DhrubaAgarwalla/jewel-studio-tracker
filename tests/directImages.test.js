import test from 'node:test';
import assert from 'node:assert/strict';
import { batchCost, batchDetails, directEntry } from '../src/lib/directImages.js';
import { settlements } from '../src/lib/partners.js';

const batch = { count: 10, amount: 200, method: 'upi', date: '2026-12-01', reference: 'Batch 1' };
const base = [
  { partner: 'mukul', type: 'cr', amount: 750 },
  { partner: 'abhishek', type: 'cr', amount: 250 },
];

test('a direct batch is one Mukul debit with a recorded total independent of count', () => {
  const row = directEntry(batch);
  assert.equal(row.amount, 200);
  assert.equal(row.partner, 'mukul');
  assert.equal(row.type, 'db');
  assert.deepEqual(batchDetails(row), batch);
  assert.equal(directEntry({ ...batch, count: 50 }).amount, 200);
  assert.equal(directEntry({ ...batch, count: '' }).amount, 200);
});

test('cost alone is sufficient and image counts can be added or cleared later', () => {
  const row = directEntry({ date: batch.date, method: batch.method, amount: '125.75' });
  assert.equal(batchDetails(row).count, '');
  assert.equal(JSON.parse(row.note).count, null);
  assert.equal(settlements(0, [row]).mukul.settlement, 125.75);
  assert.equal(settlements(0, [row]).abhishek.settlement, -125.75);
  const counted = directEntry({ ...batchDetails(row), count: '7' });
  assert.equal(batchDetails(counted).count, 7);
  assert.equal(counted.amount, 125.75);
  assert.equal(directEntry({ ...batchDetails(counted), count: '' }).amount, 125.75);
});

test('prior unit-priced batches open with the original amount and can be edited', () => {
  const legacy = { ...directEntry(batch), note: JSON.stringify({ count: 10, rate: 20, reference: 'Batch 1' }) };
  assert.deepEqual(batchDetails(legacy), batch);
  const edit = directEntry({ ...batchDetails(legacy), amount: '153.45' });
  assert.equal(edit.amount, 153.45);
  assert.equal('rate' in JSON.parse(edit.note), false);
});

test('full cost transfers even without sales and across edits or deletion', () => {
  const row = directEntry(batch);
  const empty = settlements(0, [row]);
  assert.equal(empty.mukul.settlement, 200);
  assert.equal(empty.abhishek.settlement, -200);
  assert.equal(empty.mukul.profitShare, 0);
  const edit = directEntry({ ...batch, count: 3, amount: 36.75 });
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

test('invalid costs or supplied counts are rejected, ordinary debits are unaffected', () => {
  assert.equal(batchCost('0.29'), 0.29);
  for (const amount of [-1, 0, 2.123, '', 'abc', null, 'Infinity', '1e3']) {
    assert.equal(batchCost(amount), null);
    assert.throws(() => directEntry({ ...batch, amount }));
  }
  for (const count of [0, -1, 1.2, 'abc']) assert.throws(() => directEntry({ ...batch, count }));
  const manual = { ...directEntry(batch), source_type: '' };
  assert.equal(settlements(0, [manual]).abhishek.settlement, 0);
});

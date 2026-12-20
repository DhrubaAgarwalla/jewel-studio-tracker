// One tagged debit represents the entire batch. The amount is the accounting
// source of truth. The note keeps the count, unit cost and optional reference
// together so edits and deletions need only one atomic ledger write.
export const DIRECT = 'direct_images_abhishek';

export function isDirect(entry) {
  return entry.source_type === DIRECT && entry.partner === 'mukul' && entry.type === 'db';
}

export function batchCost(count, rate) {
  const n = Number(count);
  const unit = Math.round(Number(rate) * 100);
  if (!Number.isSafeInteger(n) || n < 1 || !/^\d+(\.\d{1,2})?$/.test(String(rate)) ||
      unit < 1 || !Number.isSafeInteger(n * unit)) return null;
  return n * unit / 100;
}

export function directEntry({ date, count, rate, method, reference }) {
  const amount = batchCost(count, rate);
  if (amount == null || !date || !['upi', 'cash', 'other'].includes(method)) {
    throw new Error('Enter a date, a whole number of images and a positive cost per image.');
  }
  return {
    partner: 'mukul', type: 'db', source_type: DIRECT, date, payment_method: method, amount,
    note: JSON.stringify({ count: Number(count), rate: Number(rate), reference: reference.trim() }),
  };
}

export function batchDetails(entry) {
  const { count, rate, reference } = JSON.parse(entry.note);
  if (!isDirect(entry) || batchCost(count, rate) !== Number(entry.amount) || typeof reference !== 'string') {
    throw new Error('Invalid direct image entry');
  }
  return { count, rate, reference, date: entry.date, method: entry.payment_method };
}

export function directTotal(entries) {
  return entries.reduce((sum, row) => sum + (isDirect(row) ? Math.round(Number(row.amount) * 100) : 0), 0) / 100;
}

// The debit amount is the entire batch cost. Image counts are optional metadata.
export const DIRECT = 'direct_images_abhishek';

export function isDirect(entry) {
  return entry.source_type === DIRECT && entry.partner === 'mukul' && entry.type === 'db';
}

export function batchCost(value) {
  const amount = Number(value);
  if (!/^(?:\d+\.?\d*|\.\d+)$/.test(String(value)) || String(value).split('.')[1]?.length > 2 ||
      amount <= 0 || !Number.isSafeInteger(Math.round(amount * 100))) return null;
  return amount;
}

export function validCount(count) {
  return count == null || count === '' || (Number.isSafeInteger(Number(count)) && Number(count) > 0);
}

export function directEntry({ date, count, amount: input, method, reference = '' }) {
  const amount = batchCost(input);
  if (amount == null || !validCount(count) || !date || !['upi', 'cash', 'other'].includes(method)) {
    throw new Error('Enter a positive total cost and, if provided, a whole number of images.');
  }
  return {
    partner: 'mukul', type: 'db', source_type: DIRECT, date, payment_method: method, amount,
    note: JSON.stringify({ count: count ? Number(count) : null, reference: reference.trim() }),
  };
}

export function batchDetails(entry) {
  // Older notes include a rate. Always read the recorded debit, including on edit.
  const { count, reference } = JSON.parse(entry.note);
  const amount = batchCost(entry.amount);
  if (!isDirect(entry) || amount == null || !validCount(count) || typeof reference !== 'string') {
    throw new Error('Invalid direct image entry');
  }
  return { count: count ? Number(count) : '', amount, reference, date: entry.date, method: entry.payment_method };
}

export function directTotal(entries) {
  return entries.reduce((sum, row) => sum + (isDirect(row) ? Math.round(Number(row.amount) * 100) : 0), 0) / 100;
}

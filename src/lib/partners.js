import { directTotal } from './directImages.js';

export const PARTNERS = [
  { id: 'mukul', name: 'Mukul' },
  { id: 'abhishek', name: 'Abhishek' },
];

export const SPLIT_PERCENT = 100 / PARTNERS.length;

export function getPartnerName(id) {
  return PARTNERS.find(p => p.id === id)?.name ?? id;
}

function paise(amount) {
  return Math.round(Number(amount) * 100);
}

// Distribute any indivisible paise in partner order, including for losses.
export function splitAmount(amount) {
  const total = paise(amount);
  const base = Math.trunc(total / PARTNERS.length);
  const remainder = total % PARTNERS.length;
  return Object.fromEntries(PARTNERS.map(({ id }, i) => {
    const extra = i < Math.abs(remainder) ? Math.sign(remainder) : 0;
    return [id, (base + extra) / 100];
  }));
}

export function ledgerBalance(entries, partnerId) {
  let cr = 0, db = 0;
  for (const entry of entries) {
    if (entry.partner !== partnerId) continue;
    if (entry.type === 'cr') cr += paise(entry.amount);
    if (entry.type === 'db') db += paise(entry.amount);
  }
  return { totalCr: cr / 100, totalDb: db / 100, net: (cr - db) / 100 };
}

// Split earnings only. Receipts and payments stay with the person who handled them.
export function settlements(profit, entries) {
  const shares = splitAmount(profit);
  const direct = paise(directTotal(entries));
  return Object.fromEntries(PARTNERS.map(({ id }) => {
    const balance = ledgerBalance(entries, id);
    const profitShare = shares[id];
    // Mukul's actual ledger already includes the debit. Remove it from the
    // shared balance before applying the equal and opposite reimbursement.
    const sharedNet = paise(balance.net) + (id === 'mukul' ? direct : 0);
    const adjustment = id === 'abhishek' && direct ? -direct : direct;
    const settlement = (paise(profitShare) - sharedNet + adjustment) / 100;
    return [id, { ...balance, profitShare, sharedNet: sharedNet / 100,
      directAdjustment: adjustment / 100, settlement }];
  }));
}

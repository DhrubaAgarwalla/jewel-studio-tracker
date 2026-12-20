import { supabase } from './supabase';

// Page through the ledger so new batches cannot displace earlier transactions.
export async function loadLedger(source) {
  const rows = [];
  const size = 500;
  while (true) {
    let query = supabase.from('ledger_entries').select('*')
      .order('date', { ascending: false }).order('id');
    if (source) query = query.eq('source_type', source);
    const { data } = await query.range(rows.length, rows.length + size - 1).throwOnError();
    rows.push(...data);
    if (data.length < size) return rows;
  }
}

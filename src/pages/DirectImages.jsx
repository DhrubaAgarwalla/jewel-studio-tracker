import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { loadLedger } from '../lib/ledger';
import { DIRECT, batchCost, batchDetails, directEntry, validCount } from '../lib/directImages';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format;

function newBatch() {
  const now = new Date();
  const date = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  return { date, amount: '', count: '', method: 'upi', reference: '' };
}

function decode(row) {
  return { ...batchDetails(row), id: row.id, note: row.note };
}

// Restrict mutations to the original batch, including its last known values.
function original(query, row) {
  return query.eq('id', row.id).eq('source_type', DIRECT).eq('partner', 'mukul').eq('type', 'db')
    .eq('amount', row.amount).eq('note', row.note).eq('date', row.date).eq('payment_method', row.method);
}

export default function DirectImages() {
  const { addToast } = useToast();
  const [batches, setBatches] = useState(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadLedger(DIRECT).then(rows => {
      if (!cancelled) setBatches(rows.map(decode));
    }).catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => { cancelled = true; };
  }, []);

  if (failed) return <div className="page-container" role="alert">Could not load all direct images. Reload to retry.</div>;
  if (!batches) return <div className="page-container">Loading direct images…</div>;

  const images = batches.reduce((sum, row) => sum + (row.count || 0), 0);
  const total = batches.reduce((sum, row) => sum + Math.round(row.amount * 100), 0) / 100;
  const cost = draft && batchCost(draft.amount);
  const invalidCount = draft && !validCount(draft.count);
  const field = key => ({
    value: draft[key],
    onChange: event => setDraft({ ...draft, [key]: event.target.value }),
  });

  async function save(event) {
    event.preventDefault();
    if (busy || cost === null || invalidCount) return;
    setBusy(true);
    try {
      const payload = directEntry(draft);
      const table = supabase.from('ledger_entries');
      const row = batches.find(item => item.id === draft.id);
      const query = row ? original(table.update(payload), row) : table.insert(payload);
      const { data } = await query.select().single().throwOnError();
      const saved = decode(data);
      setBatches([saved, ...batches.filter(item => item.id !== saved.id)]);
      setDraft(null);
      addToast(row ? 'Batch updated' : 'Direct images recorded', 'success');
    } catch {
      addToast('Could not confirm the save. Reload to check the latest entries.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (busy) return;
    setBusy(true);
    try {
      await original(supabase.from('ledger_entries').delete(), removing).select('id').single().throwOnError();
      setBatches(batches.filter(row => row.id !== removing.id));
      setRemoving(null);
      addToast('Batch removed from settlement', 'success');
    } catch {
      addToast('Could not confirm deletion. Reload to check the latest entries.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-container direct-page">
      <div className="page-header flex-between">
        <div>
          <h1>Direct Images</h1>
          <p>For Abhishek · Paid by Mukul</p>
        </div>
        <button className="btn btn-primary" onClick={() => setDraft(newBatch())}>+ Add batch</button>
      </div>

      <div className="glass-card mb-lg">
        <div className="direct-totals">
          <div><span>Total cost</span><h2 className="text-violet">{money(total)}</h2></div>
          <div><span>Images with a recorded count</span><h2>{images ? images.toLocaleString('en-IN') : '—'}</h2></div>
        </div>
        <p className="direct-hint">Abhishek reimburses Mukul in full through settlement. These batches add no sales revenue and leave shared profit unchanged.</p>
      </div>

      <h3>Batch history</h3>
      {batches.length === 0 && (
        <div className="empty-state glass-card mt-md">
          <h4>No direct images yet</h4>
          <p>Enter the total cost for each delivery. Image count is optional.</p>
        </div>
      )}
      {[...batches].sort((a, b) => b.date.localeCompare(a.date)).map(row => (
        <article className="glass-card direct-batch mt-md" key={row.id}>
          <div>
            <div className="direct-meta">
              {new Date(row.date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} · {row.method.toUpperCase()}
            </div>
            <h4>{row.reference || 'Direct images'}</h4>
            {row.count !== '' && <p className="text-secondary">{row.count.toLocaleString('en-IN')} {row.count === 1 ? 'image' : 'images'}</p>}
          </div>
          <strong className="text-violet">{money(row.amount)}</strong>
          <div className="flex gap-sm">
            <button className="btn btn-secondary btn-sm" onClick={() => setDraft(row)}>Edit</button>
            <button className="btn btn-danger btn-sm" onClick={() => setRemoving(row)}>Delete</button>
          </div>
        </article>
      ))}

      <Modal isOpen={!!draft} onClose={() => !busy && setDraft(null)}
        title={draft?.id ? 'Edit direct images' : 'Direct images for Abhishek'}
        footer={<>
          <button className="btn btn-secondary" disabled={busy} onClick={() => setDraft(null)}>Cancel</button>
          <button className="btn btn-primary" type="submit" form="batch" disabled={busy || cost === null || invalidCount}>
            {busy ? 'Saving…' : draft?.id ? 'Update batch' : 'Save batch'}
          </button>
        </>}>
        {draft && <form id="batch" onSubmit={save}>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="batch-amount">Total cost (₹)</label>
              <input className="form-control" id="batch-amount" type="number" inputMode="decimal" min="0.01" step="0.01" required autoFocus placeholder="0.00" {...field('amount')} />
            </div>
            <div className="form-group">
              <label htmlFor="image-count">Image count (optional)</label>
              <input className="form-control" id="image-count" type="number" inputMode="numeric" min="1" step="1" placeholder="Optional" {...field('count')} />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="batch-date">Date</label>
              <input className="form-control" id="batch-date" type="date" required {...field('date')} />
            </div>
            <div className="form-group">
              <label htmlFor="method">How Mukul paid</label>
              <select className="form-control" id="method" {...field('method')}>
                <option value="upi">UPI</option>
                <option value="cash">Cash</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="batch-ref">Reference (optional)</label>
            <input className="form-control" id="batch-ref" maxLength={120} placeholder="Order or delivery name" {...field('reference')} />
          </div>
          <div className="calc-summary" aria-live="polite">
            <div className="calc-row"><span>Charged to Abhishek</span><strong className="text-violet">{cost === null ? '—' : money(cost)}</strong></div>
            <div className="calc-row"><span>Shared profit impact</span><span>₹0.00</span></div>
            {draft.amount !== '' && cost === null && <p className="text-rose">Enter a positive total with up to two decimal places.</p>}
            {invalidCount && <p className="text-rose">Use a positive whole number or leave the image count blank.</p>}
          </div>
        </form>}
      </Modal>

      <Modal isOpen={!!removing} title="Delete batch?" onClose={() => !busy && setRemoving(null)}
        footer={<>
          <button className="btn btn-secondary" disabled={busy} onClick={() => setRemoving(null)}>Cancel</button>
          <button className="btn btn-danger" disabled={busy} onClick={remove}>Delete batch</button>
        </>}>
        {removing && <p>Deleting this batch reverses {money(removing.amount)} from the settlement between Abhishek and Mukul.</p>}
      </Modal>
    </div>
  );
}

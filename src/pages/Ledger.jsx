import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useToast } from '../components/Toast';
import { PARTNERS, getPartnerName, ledgerBalance } from '../lib/partners';
import { loadLedger } from '../lib/ledger';
import { directTotal, isDirect } from '../lib/directImages';
import Modal from '../components/Modal';

export default function Ledger({ onDirect }) {
  const { addToast } = useToast();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [activeTab, setActiveTab] = useState(PARTNERS[0].id);

  const [form, setForm] = useState({
    partner: PARTNERS[0].id,
    type: 'db',
    amount: '',
    payment_method: 'upi',
    note: '',
    date: new Date().toISOString().split('T')[0],
  });

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    try {
      setEntries(await loadLedger());
      setLoading(false);
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  }

  function openAddModal() {
    setEditing(null);
    setForm({
      partner: activeTab,
      type: 'db',
      amount: '',
      payment_method: 'upi',
      note: '',
      date: new Date().toISOString().split('T')[0],
    });
    setShowModal(true);
  }

  function openEditModal(entry) {
    setEditing(entry);
    setForm({
      partner: entry.partner,
      type: entry.type,
      amount: entry.amount,
      payment_method: entry.payment_method || 'upi',
      note: entry.note || '',
      date: entry.date,
    });
    setShowModal(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!Number(form.amount)) {
      addToast('Amount is required', 'error');
      return;
    }

    try {
      const data = {
        partner: form.partner,
        type: form.type,
        amount: Number(form.amount) || 0,
        payment_method: form.payment_method,
        note: form.note.trim(),
        date: form.date,
      };

      if (editing) {
        const { error } = await supabase.from('ledger_entries').update(data).eq('id', editing.id);
        if (error) throw error;
        addToast('Entry updated!', 'success');
      } else {
        const { error } = await supabase.from('ledger_entries').insert(data);
        if (error) throw error;
        addToast('Entry added!', 'success');
      }
      setShowModal(false);
      fetchData();
    } catch (err) {
      addToast('Error: ' + err.message, 'error');
    }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this ledger entry?')) return;
    try {
      const { error } = await supabase.from('ledger_entries').delete().eq('id', id);
      if (error) throw error;
      addToast('Entry deleted', 'success');
      fetchData();
    } catch (err) {
      addToast('Error deleting entry', 'error');
    }
  }

  const fmt = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

  // Filter entries by active tab
  const tabEntries = entries.filter(e => e.partner === activeTab);

  const direct = directTotal(entries);
  const currentBalance = ledgerBalance(entries, activeTab);

  if (loading) {
    return (
      <div className="page-container">
        <div className="empty-state">
          <div className="empty-icon">⏳</div>
          <h3>Loading...</h3>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="page-header flex-between">
        <div>
          <h1>Ledger</h1>
          <p>Partner transaction records (CR / DB)</p>
        </div>
        <button className="btn btn-primary" onClick={openAddModal}>+ Add Entry</button>
      </div>

      {/* Partner Tabs */}
      <div className="filter-tabs">
        {PARTNERS.map(p => {
          const bal = ledgerBalance(entries, p.id);
          return (
            <button
              key={p.id}
              className={`filter-tab ${activeTab === p.id ? 'active' : ''}`}
              onClick={() => setActiveTab(p.id)}
            >
              {p.name}
              <span style={{ fontSize: '0.7rem', marginLeft: '6px', opacity: 0.7 }}>
                ({bal.net >= 0 ? '+' : ''}{fmt(bal.net)})
              </span>
            </button>
          );
        })}
      </div>

      {/* Balance Card */}
      <div className="glass-card mb-lg">
        <h3 style={{ marginBottom: 'var(--space-md)' }}>{getPartnerName(activeTab)}'s Balance</h3>
        <div className="calc-summary" style={{ background: 'transparent', padding: 0 }}>
          <div className="calc-row">
            <span className="calc-label">Total Credit (CR) <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>money received</span></span>
            <span className="text-emerald" style={{ fontWeight: 600 }}>{fmt(currentBalance.totalCr)}</span>
          </div>
          <div className="calc-row">
            <span className="calc-label">Total Debit (DB) <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>money spent</span></span>
            <span className="text-rose" style={{ fontWeight: 600 }}>{fmt(currentBalance.totalDb)}</span>
          </div>
          <div style={{ borderTop: '1px solid var(--border-subtle)', margin: 'var(--space-sm) 0' }} />
          <div className="calc-row total">
            <span className="calc-label">Net Balance</span>
            <span className={currentBalance.net >= 0 ? 'text-emerald' : 'text-rose'} style={{ fontSize: '1.1rem' }}>
              {currentBalance.net >= 0 ? '+' : ''}{fmt(currentBalance.net)}
            </span>
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', marginTop: 'var(--space-xs)' }}>
            {currentBalance.net > 0
              ? `${getPartnerName(activeTab)} holds ${fmt(currentBalance.net)} of company money`
              : currentBalance.net < 0
              ? `Company owes ${getPartnerName(activeTab)} ${fmt(Math.abs(currentBalance.net))}`
              : 'Settled'}
          </div>
        </div>
      </div>

      {direct > 0 && (
        <div className="glass-card mb-lg">
          <h4>Direct images · {fmt(direct)}</h4>
          <p className="text-secondary mt-md">{activeTab === 'mukul'
            ? 'Included in Mukul’s debits. Abhishek reimburses the full cost through settlement.'
            : 'Charged to Abhishek in settlement. Mukul paid the full cost upfront.'}</p>
          <button className="btn btn-secondary btn-sm mt-md" onClick={onDirect}>View direct images</button>
        </div>
      )}

      {/* Entries Table */}
      {tabEntries.length === 0 ? (
        <div className="empty-state glass-card">
          <div className="empty-icon">📒</div>
          <h3>No entries for {getPartnerName(activeTab)}</h3>
          <p>Ledger entries are auto-created from sales, or add manually</p>
          <button className="btn btn-primary mt-md" onClick={openAddModal}>+ Add Entry</button>
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Note</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {tabEntries.map(entry => (
                <tr key={entry.id}>
                  <td>{new Date(entry.date).toLocaleDateString('en-IN')}</td>
                  <td>
                    <span className={`badge badge-${entry.type === 'cr' ? 'own' : 'partner'}`}>
                      {entry.type === 'cr' ? 'CR' : 'DB'}
                    </span>
                  </td>
                  <td className={entry.type === 'cr' ? 'text-emerald' : 'text-rose'} style={{ fontWeight: 600 }}>
                    {entry.type === 'cr' ? '+' : '−'}{fmt(entry.amount)}
                  </td>
                  <td style={{ textTransform: 'uppercase', fontSize: '0.75rem' }}>{entry.payment_method}</td>
                  <td style={{ color: 'var(--text-secondary)', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {isDirect(entry) ? 'Direct images for Abhishek' : entry.note || '—'}
                    {entry.sale_id && (
                      <span style={{ fontSize: '0.65rem', color: 'var(--accent-cyan)', marginLeft: '6px', background: 'var(--accent-cyan-dim)', padding: '1px 6px', borderRadius: 'var(--radius-full)' }}>sale</span>
                    )}
                  </td>
                  <td>
                    {isDirect(entry) ? (
                      <button className="btn btn-secondary btn-sm" onClick={onDirect}>Direct Images</button>
                    ) : <div className="flex gap-sm">
                      {!entry.sale_id && (
                        <button className="btn btn-ghost btn-sm" onClick={() => openEditModal(entry)}>✏️</button>
                      )}
                      <button className="btn btn-ghost btn-sm" onClick={() => handleDelete(entry.id)}>🗑️</button>
                    </div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal
        isOpen={showModal}
          onClose={() => setShowModal(false)}
          title={editing ? 'Edit Ledger Entry' : 'New Ledger Entry'}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSubmit}>{editing ? 'Update' : 'Save'}</button>
            </>
          }
        >
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Partner</label>
              <select className="form-control" value={form.partner} onChange={e => setForm(prev => ({ ...prev, partner: e.target.value }))}>
                {PARTNERS.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Type</label>
              <div className="toggle-group">
                <button type="button" className={`toggle-option ${form.type === 'cr' ? 'active' : ''}`} onClick={() => setForm(prev => ({ ...prev, type: 'cr' }))}>
                  CR (Credit)
                </button>
                <button type="button" className={`toggle-option ${form.type === 'db' ? 'active' : ''}`} onClick={() => setForm(prev => ({ ...prev, type: 'db' }))}>
                  DB (Debit)
                </button>
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', marginTop: '4px' }}>
                {form.type === 'cr' ? 'Money received / credited to this person' : 'Money spent / debited from this person'}
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Amount</label>
                <input className="form-control" type="number" step="0.01" value={form.amount} onChange={e => setForm(prev => ({ ...prev, amount: e.target.value }))} placeholder="₹0" />
              </div>
              <div className="form-group">
                <label>Payment Method</label>
                <select className="form-control" value={form.payment_method} onChange={e => setForm(prev => ({ ...prev, payment_method: e.target.value }))}>
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>
            <div className="form-group">
              <label>Date</label>
              <input className="form-control" type="date" value={form.date} onChange={e => setForm(prev => ({ ...prev, date: e.target.value }))} />
            </div>
            <div className="form-group">
              <label>Note</label>
              <input className="form-control" value={form.note} onChange={e => setForm(prev => ({ ...prev, note: e.target.value }))} placeholder="Optional description" />
            </div>
          </form>
        </Modal>
    </div>
  );
}

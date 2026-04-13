import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { useToast } from '../components/Toast';
import { PARTNERS, getPartnerName } from '../lib/partners';
import Modal from '../components/Modal';

export default function MiscExpenses() {
  const { isAdmin } = useAuth();
  const { addToast } = useToast();
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', amount: '', date: new Date().toISOString().split('T')[0], note: '', paid_by: '' });

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    try {
      const { data } = await supabase.from('misc_expenses').select('*').order('date', { ascending: false });
      setExpenses(data || []);
      setLoading(false);
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  }

  function openAddModal() {
    setEditing(null);
    setForm({ name: '', amount: '', date: new Date().toISOString().split('T')[0], note: '', paid_by: '' });
    setShowModal(true);
  }

  function openEditModal(exp) {
    setEditing(exp);
    setForm({ name: exp.name, amount: exp.amount, date: exp.date, note: exp.note || '', paid_by: exp.paid_by || '' });
    setShowModal(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name.trim()) {
      addToast('Name is required', 'error');
      return;
    }

    try {
      const data = {
        name: form.name.trim(),
        amount: Number(form.amount) || 0,
        date: form.date,
        note: form.note.trim(),
        paid_by: form.paid_by,
      };

      if (editing) {
        const { error } = await supabase.from('misc_expenses').update(data).eq('id', editing.id);
        if (error) throw error;
        // Clean up old ledger entry & re-create
        await supabase.from('ledger_entries').delete().eq('source_type', 'misc').eq('source_id', editing.id);
        if (form.paid_by && Number(form.amount) > 0) {
          await supabase.from('ledger_entries').insert({
            partner: form.paid_by,
            type: 'db',
            amount: Number(form.amount),
            payment_method: 'other',
            note: `Misc: ${form.name.trim()}`,
            date: form.date,
            source_type: 'misc',
            source_id: editing.id,
          });
        }
        addToast('Expense updated!', 'success');
      } else {
        const { data: inserted, error } = await supabase.from('misc_expenses').insert(data).select('id').single();
        if (error) throw error;
        // Auto ledger DB entry linked by source_id
        if (form.paid_by && Number(form.amount) > 0 && inserted) {
          await supabase.from('ledger_entries').insert({
            partner: form.paid_by,
            type: 'db',
            amount: Number(form.amount),
            payment_method: 'other',
            note: `Misc: ${form.name.trim()}`,
            date: form.date,
            source_type: 'misc',
            source_id: inserted.id,
          });
        }
        addToast('Expense added!', 'success');
      }
      setShowModal(false);
      fetchData();
    } catch (err) {
      addToast('Error: ' + err.message, 'error');
    }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this expense?')) return;
    try {
      await supabase.from('ledger_entries').delete().eq('source_type', 'misc').eq('source_id', id);
      const { error } = await supabase.from('misc_expenses').delete().eq('id', id);
      if (error) throw error;
      addToast('Expense deleted', 'success');
      fetchData();
    } catch (err) {
      addToast('Error deleting expense', 'error');
    }
  }

  const fmt = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

  const totalMisc = expenses.reduce((sum, e) => sum + Number(e.amount), 0);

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
          <h1>Miscellaneous</h1>
          <p>Trials, one-off costs, and ad-hoc expenses</p>
        </div>
        {isAdmin && (
          <button className="btn btn-primary" onClick={openAddModal}>+ Add Expense</button>
        )}
      </div>

      {/* Total card */}
      <div className="glass-card mb-lg" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Total Miscellaneous</span>
        <span style={{ fontSize: '1.5rem', fontWeight: 700, fontFamily: 'var(--font-display)' }} className="text-rose">{fmt(totalMisc)}</span>
      </div>

      {expenses.length === 0 ? (
        <div className="empty-state glass-card">
          <div className="empty-icon">📌</div>
          <h3>No miscellaneous expenses</h3>
          <p>Track trials, ad-hoc costs, and other unclassified expenses</p>
          {isAdmin && (
            <button className="btn btn-primary mt-md" onClick={openAddModal}>+ Add Expense</button>
          )}
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Name</th>
                <th>Amount</th>
                <th>Paid By</th>
                <th>Note</th>
                {isAdmin && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {expenses.map(exp => (
                <tr key={exp.id}>
                  <td>{new Date(exp.date).toLocaleDateString('en-IN')}</td>
                  <td style={{ fontWeight: 600 }}>{exp.name}</td>
                  <td className="text-rose">{fmt(exp.amount)}</td>
                  <td style={{ fontWeight: 600 }}>{exp.paid_by ? getPartnerName(exp.paid_by) : '—'}</td>
                  <td style={{ color: 'var(--text-secondary)', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis' }}>{exp.note || '—'}</td>
                  {isAdmin && (
                    <td>
                      <div className="flex gap-sm">
                        <button className="btn btn-ghost btn-sm" onClick={() => openEditModal(exp)}>✏️</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => handleDelete(exp.id)}>🗑️</button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add/Edit Modal */}
      {isAdmin && (
        <Modal
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          title={editing ? 'Edit Expense' : 'Add Miscellaneous Expense'}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSubmit}>{editing ? 'Update' : 'Save'}</button>
            </>
          }
        >
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Expense Name *</label>
              <input className="form-control" value={form.name} onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))} placeholder="e.g. Trial images, Ad spend" />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Amount</label>
                <input className="form-control" type="number" step="0.01" value={form.amount} onChange={e => setForm(prev => ({ ...prev, amount: e.target.value }))} placeholder="₹0" />
              </div>
              <div className="form-group">
                <label>Date</label>
                <input className="form-control" type="date" value={form.date} onChange={e => setForm(prev => ({ ...prev, date: e.target.value }))} />
              </div>
            </div>
            <div className="form-group">
              <label>Paid By</label>
              <select className="form-control" value={form.paid_by} onChange={e => setForm(prev => ({ ...prev, paid_by: e.target.value }))}>
                <option value="">Select person...</option>
                {PARTNERS.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Note</label>
              <input className="form-control" value={form.note} onChange={e => setForm(prev => ({ ...prev, note: e.target.value }))} placeholder="Optional note" />
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

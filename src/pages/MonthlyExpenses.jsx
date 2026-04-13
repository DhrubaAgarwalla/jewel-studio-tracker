import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { useToast } from '../components/Toast';
import { PARTNERS, getPartnerName } from '../lib/partners';
import Modal from '../components/Modal';

export default function MonthlyExpenses() {
  const { isAdmin } = useAuth();
  const { addToast } = useToast();
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(
    new Date().toISOString().slice(0, 7)
  );

  const [form, setForm] = useState({
    name: '',
    amount: '',
    month: selectedMonth,
    note: '',
    paid_by: '',
    is_recurring: false,
    start_month: selectedMonth,
  });

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    try {
      const { data } = await supabase.from('monthly_expenses').select('*').order('month', { ascending: false });
      setExpenses(data || []);
      setLoading(false);
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  }

  function openAddModal() {
    setEditing(null);
    setForm({
      name: '',
      amount: '',
      month: selectedMonth === 'all' ? new Date().toISOString().slice(0, 7) : selectedMonth,
      note: '',
      paid_by: '',
      is_recurring: false,
      start_month: new Date().toISOString().slice(0, 7),
    });
    setShowModal(true);
  }

  function openEditModal(exp) {
    setEditing(exp);
    setForm({
      name: exp.name,
      amount: exp.amount,
      month: exp.month,
      note: exp.note || '',
      paid_by: exp.paid_by || '',
      is_recurring: false,
      start_month: exp.month,
    });
    setShowModal(true);
  }

  // Generate months from startMonth to current month
  function getMonthsRange(startMonth) {
    const months = [];
    const [startYear, startMon] = startMonth.split('-').map(Number);
    const now = new Date();
    const endYear = now.getFullYear();
    const endMon = now.getMonth() + 1;

    let y = startYear;
    let m = startMon;

    while (y < endYear || (y === endYear && m <= endMon)) {
      months.push(`${y}-${String(m).padStart(2, '0')}`);
      m++;
      if (m > 12) {
        m = 1;
        y++;
      }
    }
    return months;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name.trim()) {
      addToast('Name is required', 'error');
      return;
    }

    try {
      if (editing) {
        const data = {
          name: form.name.trim(),
          amount: Number(form.amount) || 0,
          month: form.month,
          note: form.note.trim(),
          paid_by: form.paid_by,
        };
        const { error } = await supabase.from('monthly_expenses').update(data).eq('id', editing.id);
        if (error) throw error;
        // Clean up old ledger entry & re-create
        await supabase.from('ledger_entries').delete().eq('source_type', 'monthly').eq('source_id', editing.id);
        if (form.paid_by && Number(form.amount) > 0) {
          await supabase.from('ledger_entries').insert({
            partner: form.paid_by,
            type: 'db',
            amount: Number(form.amount),
            payment_method: 'other',
            note: `Monthly: ${form.name.trim()} (${form.month})`,
            date: form.month + '-01',
            source_type: 'monthly',
            source_id: editing.id,
          });
        }
        addToast('Expense updated!', 'success');
      } else if (form.is_recurring) {
        const months = getMonthsRange(form.start_month);
        if (months.length === 0) {
          addToast('Start month cannot be in the future', 'error');
          return;
        }

        const groupId = crypto.randomUUID();
        const rows = months.map(month => ({
          name: form.name.trim(),
          amount: Number(form.amount) || 0,
          month,
          note: form.note.trim(),
          paid_by: form.paid_by,
          recurring_group: groupId,
        }));

        const { data: inserted, error } = await supabase.from('monthly_expenses').insert(rows).select('id, month');
        if (error) throw error;

        // Auto ledger DB entries linked by source_id
        if (form.paid_by && Number(form.amount) > 0 && inserted) {
          const ledgerRows = inserted.map(row => ({
            partner: form.paid_by,
            type: 'db',
            amount: Number(form.amount),
            payment_method: 'other',
            note: `Monthly: ${form.name.trim()} (${row.month})`,
            date: row.month + '-01',
            source_type: 'monthly',
            source_id: row.id,
          }));
          await supabase.from('ledger_entries').insert(ledgerRows);
        }
        addToast(`Created ${months.length} monthly entries!`, 'success');
      } else {
        const row = {
          name: form.name.trim(),
          amount: Number(form.amount) || 0,
          month: form.month,
          note: form.note.trim(),
          paid_by: form.paid_by,
        };
        const { data: inserted, error } = await supabase.from('monthly_expenses').insert(row).select('id').single();
        if (error) throw error;

        // Auto ledger DB entry linked by source_id
        if (form.paid_by && Number(form.amount) > 0 && inserted) {
          await supabase.from('ledger_entries').insert({
            partner: form.paid_by,
            type: 'db',
            amount: Number(form.amount),
            payment_method: 'other',
            note: `Monthly: ${form.name.trim()} (${form.month})`,
            date: form.month + '-01',
            source_type: 'monthly',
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
      await supabase.from('ledger_entries').delete().eq('source_type', 'monthly').eq('source_id', id);
      const { error } = await supabase.from('monthly_expenses').delete().eq('id', id);
      if (error) throw error;
      addToast('Expense deleted', 'success');
      fetchData();
    } catch (err) {
      addToast('Error deleting expense', 'error');
    }
  }

  async function handleDeleteGroup(groupId) {
    if (!groupId) return;
    if (!confirm('Delete ALL recurring entries in this group?')) return;
    try {
      // Get all IDs in the group to clean up ledger
      const groupExpenses = expenses.filter(e => e.recurring_group === groupId);
      for (const exp of groupExpenses) {
        await supabase.from('ledger_entries').delete().eq('source_type', 'monthly').eq('source_id', exp.id);
      }
      const { error } = await supabase.from('monthly_expenses').delete().eq('recurring_group', groupId);
      if (error) throw error;
      addToast('All recurring entries deleted', 'success');
      fetchData();
    } catch (err) {
      addToast('Error deleting group', 'error');
    }
  }

  const fmt = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

  // Group by month
  const months = [...new Set(expenses.map(e => e.month))].sort().reverse();

  // Available months for filter
  const allMonths = months.length > 0 ? months : [selectedMonth];

  // Filter
  const filteredExpenses = selectedMonth === 'all'
    ? expenses
    : expenses.filter(e => e.month === selectedMonth);

  const monthTotal = filteredExpenses.reduce((sum, e) => sum + Number(e.amount), 0);

  function formatMonth(m) {
    const [year, month] = m.split('-');
    const date = new Date(year, month - 1);
    return date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }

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
          <h1>Monthly Costs</h1>
          <p>Recurring monthly expenses</p>
        </div>
        {isAdmin && (
          <button className="btn btn-primary" onClick={openAddModal}>+ Add Expense</button>
        )}
      </div>

      {/* Month filter */}
      <div className="filter-tabs" style={{ flexWrap: 'wrap' }}>
        <button className={`filter-tab ${selectedMonth === 'all' ? 'active' : ''}`} onClick={() => setSelectedMonth('all')}>All</button>
        {allMonths.map(m => (
          <button key={m} className={`filter-tab ${selectedMonth === m ? 'active' : ''}`} onClick={() => setSelectedMonth(m)}>
            {formatMonth(m)}
          </button>
        ))}
      </div>

      {/* Total */}
      <div className="glass-card mb-lg" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
          {selectedMonth === 'all' ? 'Total All Months' : formatMonth(selectedMonth)}
        </span>
        <span style={{ fontSize: '1.5rem', fontWeight: 700, fontFamily: 'var(--font-display)' }} className="text-rose">
          {fmt(monthTotal)}
        </span>
      </div>

      {filteredExpenses.length === 0 ? (
        <div className="empty-state glass-card">
          <div className="empty-icon">📅</div>
          <h3>No expenses this month</h3>
          <p>Add recurring costs like hosting, subscriptions, etc.</p>
          {isAdmin && (
            <button className="btn btn-primary mt-md" onClick={openAddModal}>+ Add Expense</button>
          )}
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Month</th>
                <th>Amount</th>
                <th>Paid By</th>
                <th>Note</th>
                {isAdmin && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filteredExpenses.map(exp => (
                <tr key={exp.id}>
                  <td style={{ fontWeight: 600 }}>
                    {exp.name}
                    {exp.recurring_group && (
                      <span style={{ fontSize: '0.65rem', color: 'var(--accent-cyan)', marginLeft: '6px', background: 'var(--accent-cyan-dim)', padding: '1px 6px', borderRadius: 'var(--radius-full)' }}>recurring</span>
                    )}
                  </td>
                  <td>{formatMonth(exp.month)}</td>
                  <td className="text-rose">{fmt(exp.amount)}</td>
                  <td style={{ fontWeight: 600 }}>{exp.paid_by ? getPartnerName(exp.paid_by) : '—'}</td>
                  <td style={{ color: 'var(--text-secondary)', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis' }}>{exp.note || '—'}</td>
                  {isAdmin && (
                    <td>
                      <div className="flex gap-sm">
                        <button className="btn btn-ghost btn-sm" onClick={() => openEditModal(exp)} title="Edit">✏️</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => handleDelete(exp.id)} title="Delete this entry">🗑️</button>
                        {exp.recurring_group && (
                          <button className="btn btn-danger btn-sm" onClick={() => handleDeleteGroup(exp.recurring_group)} title="Delete all recurring entries">🗑️ All</button>
                        )}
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
          title={editing ? 'Edit Expense' : 'Add Monthly Expense'}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSubmit}>
                {editing ? 'Update' : form.is_recurring ? `Create ${getMonthsRange(form.start_month).length} Entries` : 'Save'}
              </button>
            </>
          }
        >
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Expense Name *</label>
              <input className="form-control" value={form.name} onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))} placeholder="e.g. Hostinger, Midjourney" />
            </div>
            <div className="form-group">
              <label>Amount</label>
              <input className="form-control" type="number" step="0.01" value={form.amount} onChange={e => setForm(prev => ({ ...prev, amount: e.target.value }))} placeholder="₹0" />
            </div>

            {/* Recurring toggle — only for new entries */}
            {!editing && (
              <div className="form-group">
                <label>Type</label>
                <div className="toggle-group">
                  <button type="button" className={`toggle-option ${!form.is_recurring ? 'active' : ''}`} onClick={() => setForm(prev => ({ ...prev, is_recurring: false }))}>
                    Single Month
                  </button>
                  <button type="button" className={`toggle-option ${form.is_recurring ? 'active' : ''}`} onClick={() => setForm(prev => ({ ...prev, is_recurring: true }))}>
                    Recurring
                  </button>
                </div>
              </div>
            )}

            {form.is_recurring && !editing ? (
              <div className="form-group">
                <label>Start Month <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>(auto-creates entries from this month to now)</span></label>
                <input className="form-control" type="month" value={form.start_month} onChange={e => setForm(prev => ({ ...prev, start_month: e.target.value }))} />
                {form.start_month && (
                  <div style={{ marginTop: 'var(--space-sm)', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    Will create <strong style={{ color: 'var(--accent-cyan)' }}>{getMonthsRange(form.start_month).length}</strong> entries: {formatMonth(form.start_month)} → {formatMonth(new Date().toISOString().slice(0, 7))}
                  </div>
                )}
              </div>
            ) : (
              <div className="form-group">
                <label>Month</label>
                <input className="form-control" type="month" value={form.month} onChange={e => setForm(prev => ({ ...prev, month: e.target.value }))} />
              </div>
            )}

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

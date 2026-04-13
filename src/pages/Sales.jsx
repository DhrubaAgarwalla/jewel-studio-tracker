import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { useToast } from '../components/Toast';
import { PARTNERS, getPartnerName } from '../lib/partners';
import Modal from '../components/Modal';

export default function Sales() {
  const { isAdmin, isPartner } = useAuth();
  const { addToast } = useToast();
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingSale, setEditingSale] = useState(null);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [viewSale, setViewSale] = useState(null);

  const emptyForm = {
    type: 'partner',
    client_name: '',
    mobile_no: '',
    bot_link: '',
    payment_method: 'upi',
    credited_to: '',
    payment_received: '',
    date: new Date().toISOString().split('T')[0],
    images_given: '',
    cost_per_img: '',
    price_per_img: '',
    cost: '',
    cost_paid_by: '',
    expenses: [{ note: '', amount: '' }],
  };
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    try {
      let query = supabase.from('sales').select('*, sale_expenses(*)').order('date', { ascending: false });
      if (isPartner) query = query.eq('type', 'partner');
      const { data: salesData } = await query;
      setSales(salesData || []);
      setLoading(false);
    } catch (err) {
      console.error('Fetch error:', err);
      setLoading(false);
    }
  }

  function openAddModal() {
    setEditingSale(null);
    setForm({
      ...emptyForm,
      type: isPartner ? 'partner' : 'partner',
      expenses: [{ note: '', amount: '' }],
    });
    setShowModal(true);
  }

  function openEditModal(sale) {
    setEditingSale(sale);
    setForm({
      type: sale.type,
      client_name: sale.client_name,
      mobile_no: sale.mobile_no || '',
      bot_link: sale.bot_link || '',
      payment_method: sale.payment_method || 'upi',
      credited_to: sale.credited_to || '',
      payment_received: sale.payment_received || '',
      date: sale.date,
      images_given: sale.images_given || '',
      cost_per_img: sale.cost_per_img || '',
      price_per_img: sale.price_per_img || '',
      cost: sale.cost || '',
      cost_paid_by: sale.cost_paid_by || '',
      expenses: sale.sale_expenses?.length
        ? sale.sale_expenses.map(e => ({ note: e.note, amount: e.amount, id: e.id }))
        : [{ note: '', amount: '' }],
    });
    setShowModal(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.client_name.trim()) {
      addToast('Client name is required', 'error');
      return;
    }

    try {
      const saleData = {
        type: form.type,
        client_name: form.client_name.trim(),
        mobile_no: form.mobile_no.trim(),
        bot_link: form.bot_link.trim(),
        payment_method: form.payment_method,
        credited_to: form.type === 'partner' ? form.credited_to : '',
        payment_received: Number(form.payment_received) || 0,
        date: form.date,
        images_given: Number(form.images_given) || 0,
        cost_per_img: Number(form.cost_per_img) || 0,
        price_per_img: Number(form.price_per_img) || 0,
        cost: Number(form.cost) || 0,
        cost_paid_by: form.cost_paid_by,
        // Keep old fields as 0 for schema compat
        our_cost: Number(form.cost) || 0,
        partner_cost: Number(form.cost) || 0,
        our_cost_per_img: Number(form.cost_per_img) || 0,
        partner_cost_per_img: Number(form.cost_per_img) || 0,
        profit_split_percent: 0,
      };

      let saleId;
      if (editingSale) {
        const { error } = await supabase.from('sales').update(saleData).eq('id', editingSale.id);
        if (error) throw error;
        saleId = editingSale.id;
        await supabase.from('sale_expenses').delete().eq('sale_id', saleId);
        // Remove old ledger entry for this sale
        await supabase.from('ledger_entries').delete().eq('sale_id', saleId);
      } else {
        const { data, error } = await supabase.from('sales').insert(saleData).select().single();
        if (error) throw error;
        saleId = data.id;
      }

      // Insert expenses
      const validExpenses = form.expenses.filter(exp => exp.note.trim() || Number(exp.amount) > 0);
      if (validExpenses.length > 0) {
        const expenseRows = validExpenses.map(exp => ({
          sale_id: saleId,
          expense_type: 'own',
          amount: Number(exp.amount) || 0,
          note: exp.note.trim(),
        }));
        const { error: expError } = await supabase.from('sale_expenses').insert(expenseRows);
        if (expError) throw expError;
      }

      // Auto-create CR ledger entry if partner sale has credited_to
      if (form.type === 'partner' && form.credited_to && Number(form.payment_received) > 0) {
        await supabase.from('ledger_entries').insert({
          partner: form.credited_to,
          type: 'cr',
          amount: Number(form.payment_received),
          payment_method: form.payment_method,
          note: `Sale CR: ${form.client_name.trim()}`,
          date: form.date,
          sale_id: saleId,
          source_type: 'sale',
          source_id: saleId,
        });
      }

      // Auto-create DB ledger entry for cost_paid_by
      if (form.cost_paid_by && Number(form.cost) > 0) {
        await supabase.from('ledger_entries').insert({
          partner: form.cost_paid_by,
          type: 'db',
          amount: Number(form.cost),
          payment_method: form.payment_method,
          note: `Sale Cost: ${form.client_name.trim()}`,
          date: form.date,
          sale_id: saleId,
          source_type: 'sale',
          source_id: saleId,
        });
      }

      addToast(editingSale ? 'Sale updated!' : 'Sale added!', 'success');
      setShowModal(false);
      fetchData();
    } catch (err) {
      console.error('Save error:', err);
      addToast('Error saving sale: ' + err.message, 'error');
    }
  }

  async function handleDelete(id) {
    if (!confirm('Are you sure you want to delete this sale?')) return;
    try {
      await supabase.from('ledger_entries').delete().eq('sale_id', id);
      const { error } = await supabase.from('sales').delete().eq('id', id);
      if (error) throw error;
      addToast('Sale deleted', 'success');
      fetchData();
    } catch (err) {
      addToast('Error deleting sale', 'error');
    }
  }

  function addExpenseRow() {
    setForm(prev => ({
      ...prev,
      expenses: [...prev.expenses, { note: '', amount: '' }],
    }));
  }

  function removeExpenseRow(index) {
    setForm(prev => ({
      ...prev,
      expenses: prev.expenses.filter((_, i) => i !== index),
    }));
  }

  function updateExpense(index, field, value) {
    setForm(prev => ({
      ...prev,
      expenses: prev.expenses.map((exp, i) => i === index ? { ...exp, [field]: value } : exp),
    }));
  }

  const fmt = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

  function calcFormTotals() {
    const revenue = Number(form.payment_received) || 0;
    const cost = Number(form.cost) || 0;

    let totalExpenses = 0;
    form.expenses.forEach(exp => {
      totalExpenses += Number(exp.amount) || 0;
    });

    const profit = revenue - cost - totalExpenses;
    const perPerson = profit / 3;

    return { revenue, cost, totalExpenses, profit, perPerson };
  }

  function calcSaleTotals(sale) {
    const revenue = Number(sale.payment_received) || 0;
    const cost = Number(sale.cost) || 0;

    let totalExp = 0;
    (sale.sale_expenses || []).forEach(exp => {
      totalExp += Number(exp.amount);
    });

    const profit = revenue - cost - totalExp;
    const perPerson = profit / 3;

    return { revenue, cost, totalExp, profit, perPerson };
  }

  const filtered = sales.filter(sale => {
    if (filter === 'own' && sale.type !== 'own') return false;
    if (filter === 'partner' && sale.type !== 'partner') return false;
    if (search) {
      const q = search.toLowerCase();
      return sale.client_name.toLowerCase().includes(q) || sale.mobile_no?.includes(q);
    }
    return true;
  });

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

  const totals = calcFormTotals();

  return (
    <div className="page-container">
      <div className="page-header flex-between">
        <div>
          <h1>Sales</h1>
          <p>{isAdmin ? 'All sales records' : 'Partner sales'}</p>
        </div>
        {isAdmin && (
          <button className="btn btn-primary" onClick={openAddModal}>+ New Sale</button>
        )}
      </div>

      {/* Filters */}
      {isAdmin && (
        <div style={{ display: 'flex', gap: 'var(--space-md)', marginBottom: 'var(--space-lg)', flexWrap: 'wrap' }}>
          <div className="filter-tabs">
            <button className={`filter-tab ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>All</button>
            <button className={`filter-tab ${filter === 'partner' ? 'active' : ''}`} onClick={() => setFilter('partner')}>Partner</button>
            <button className={`filter-tab ${filter === 'own' ? 'active' : ''}`} onClick={() => setFilter('own')}>Our Workflow</button>
          </div>
          <input
            className="form-control"
            placeholder="Search client..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ maxWidth: '220px' }}
          />
        </div>
      )}

      {/* Sales table */}
      {filtered.length === 0 ? (
        <div className="empty-state glass-card">
          <div className="empty-icon">💰</div>
          <h3>No sales found</h3>
          <p>Add your first sale to start tracking profit</p>
          {isAdmin && (
            <button className="btn btn-primary mt-md" onClick={openAddModal}>+ New Sale</button>
          )}
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Client</th>
                {isAdmin && <th>Type</th>}
                <th>Images</th>
                <th>Revenue</th>
                <th>Cost</th>
                {isAdmin && <th>Profit</th>}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(sale => {
                const t = calcSaleTotals(sale);
                return (
                  <tr key={sale.id}>
                    <td>{new Date(sale.date).toLocaleDateString('en-IN')}</td>
                    <td style={{ fontWeight: 600 }}>{sale.client_name}</td>
                    {isAdmin && (
                      <td>
                        <span className={`badge badge-${sale.type === 'own' ? 'own' : 'partner'}`}>
                          {sale.type === 'own' ? 'Our Workflow' : 'Partner'}
                        </span>
                      </td>
                    )}
                    <td>{sale.images_given}</td>
                    <td className="text-emerald">{fmt(t.revenue)}</td>
                    <td className="text-rose">{fmt(t.cost)}</td>
                    {isAdmin && (
                      <td className={t.profit >= 0 ? 'text-emerald' : 'text-rose'}>{fmt(t.profit)}</td>
                    )}
                    <td>
                      <div className="flex gap-sm">
                        <button className="btn btn-ghost btn-sm" onClick={() => setViewSale(sale)}>👁️</button>
                        {isAdmin && (
                          <>
                            <button className="btn btn-ghost btn-sm" onClick={() => openEditModal(sale)}>✏️</button>
                            <button className="btn btn-ghost btn-sm" onClick={() => handleDelete(sale.id)}>🗑️</button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingSale ? 'Edit Sale' : 'New Sale'}
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleSubmit}>{editingSale ? 'Update' : 'Save Sale'}</button>
          </>
        }
      >
        <form onSubmit={handleSubmit}>
          {/* Sale Type (admin only) */}
          {isAdmin && (
            <div className="form-group">
              <label>Sale Type</label>
              <div className="toggle-group">
                <button type="button" className={`toggle-option ${form.type === 'partner' ? 'active' : ''}`} onClick={() => setForm(prev => ({ ...prev, type: 'partner' }))}>
                  Partner Sale
                </button>
                <button type="button" className={`toggle-option ${form.type === 'own' ? 'active' : ''}`} onClick={() => setForm(prev => ({ ...prev, type: 'own' }))}>
                  Our Workflow
                </button>
              </div>
            </div>
          )}

          {/* Client Info */}
          <div className="form-group">
            <label>Client Name *</label>
            <input className="form-control" value={form.client_name} onChange={e => setForm(prev => ({ ...prev, client_name: e.target.value }))} placeholder="Client name" />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Mobile No</label>
              <input className="form-control" value={form.mobile_no} onChange={e => setForm(prev => ({ ...prev, mobile_no: e.target.value }))} placeholder="Phone number" />
            </div>
            <div className="form-group">
              <label>Bot Link</label>
              <input className="form-control" value={form.bot_link} onChange={e => setForm(prev => ({ ...prev, bot_link: e.target.value }))} placeholder="Telegram bot link" />
            </div>
          </div>

          {/* Payment */}
          <div className="form-row">
            <div className="form-group">
              <label>Payment Method</label>
              <select className="form-control" value={form.payment_method} onChange={e => setForm(prev => ({ ...prev, payment_method: e.target.value }))}>
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="form-group">
              <label>Payment Received</label>
              <input className="form-control" type="number" step="0.01" value={form.payment_received} onChange={e => setForm(prev => ({ ...prev, payment_received: e.target.value }))} placeholder="₹0" />
            </div>
          </div>

          {/* Credited To (partner sales only) */}
          {form.type === 'partner' && (
            <div className="form-group">
              <label>Credited To (Ledger Account)</label>
              <select className="form-control" value={form.credited_to} onChange={e => setForm(prev => ({ ...prev, credited_to: e.target.value }))}>
                <option value="">Select person...</option>
                {PARTNERS.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          )}

          {/* Date & Images */}
          <div className="form-row">
            <div className="form-group">
              <label>Date</label>
              <input className="form-control" type="date" value={form.date} onChange={e => setForm(prev => ({ ...prev, date: e.target.value }))} />
            </div>
            <div className="form-group">
              <label>Images Given</label>
              <input className="form-control" type="number" value={form.images_given} onChange={e => setForm(prev => ({ ...prev, images_given: e.target.value }))} placeholder="0" />
            </div>
          </div>

          {/* Pricing */}
          <div className="form-row">
            <div className="form-group">
              <label>Selling Price / Image</label>
              <input className="form-control" type="number" step="0.01" value={form.price_per_img} onChange={e => setForm(prev => ({ ...prev, price_per_img: e.target.value }))} placeholder="₹0" />
            </div>
            <div className="form-group">
              <label>Cost / Image <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>(info)</span></label>
              <input className="form-control" type="number" step="0.01" value={form.cost_per_img} onChange={e => setForm(prev => ({ ...prev, cost_per_img: e.target.value }))} placeholder="₹0" />
            </div>
          </div>

          {/* Total Cost */}
          <div className="form-row">
            <div className="form-group">
              <label>Total Cost</label>
              <input className="form-control" type="number" step="0.01" value={form.cost} onChange={e => setForm(prev => ({ ...prev, cost: e.target.value }))} placeholder="₹0" />
            </div>
            <div className="form-group">
              <label>Cost Paid By</label>
              <select className="form-control" value={form.cost_paid_by} onChange={e => setForm(prev => ({ ...prev, cost_paid_by: e.target.value }))}>
                <option value="">Select person...</option>
                {PARTNERS.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Expenses */}
          <div className="form-group">
            <label style={{ fontWeight: 700, textTransform: 'uppercase', fontSize: '0.75rem', letterSpacing: '0.05em' }}>
              Expenses
            </label>
            {form.expenses.map((exp, i) => (
              <div key={i} className="form-row" style={{ marginBottom: 'var(--space-xs)' }}>
                <input className="form-control" style={{ flex: 2 }} value={exp.note} onChange={e => updateExpense(i, 'note', e.target.value)} placeholder="Expense note" />
                <input className="form-control" style={{ flex: 1 }} type="number" step="0.01" value={exp.amount} onChange={e => updateExpense(i, 'amount', e.target.value)} placeholder="₹0" />
                {form.expenses.length > 1 && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeExpenseRow(i)}>✕</button>
                )}
              </div>
            ))}
            <button type="button" className="btn btn-secondary btn-sm" onClick={addExpenseRow} style={{ width: '100%' }}>+ Add Expense</button>
          </div>

          {/* Calculation Summary */}
          <div className="calc-summary">
            <div className="calc-row">
              <span className="calc-label">Payment Received</span>
              <span className="text-emerald">{fmt(totals.revenue)}</span>
            </div>
            <div className="calc-row">
              <span className="calc-label">Total Cost</span>
              <span className="text-rose">{fmt(totals.cost)}</span>
            </div>
            {totals.totalExpenses > 0 && (
              <div className="calc-row">
                <span className="calc-label">Expenses</span>
                <span className="text-rose">{fmt(totals.totalExpenses)}</span>
              </div>
            )}
            <div className="calc-row total">
              <span className="calc-label">Profit</span>
              <span className={totals.profit >= 0 ? 'text-emerald' : 'text-rose'}>{fmt(totals.profit)}</span>
            </div>
            {form.type === 'partner' && totals.profit !== 0 && (
              <div className="calc-summary" style={{ marginTop: 'var(--space-sm)', border: '1px solid rgba(168, 131, 255, 0.2)', background: 'rgba(168, 131, 255, 0.04)' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--accent-violet)', marginBottom: 'var(--space-sm)' }}>💎 Per Person (÷3)</div>
                {PARTNERS.map(p => (
                  <div className="calc-row" key={p.id}>
                    <span className="calc-label">{p.name}</span>
                    <span className={totals.perPerson >= 0 ? 'text-emerald' : 'text-rose'} style={{ fontWeight: 600 }}>{fmt(totals.perPerson)}</span>
                  </div>
                ))}
              </div>
            )}
            {form.type === 'own' && (
              <div className="calc-row" style={{ marginTop: 'var(--space-sm)' }}>
                <span className="calc-label" style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)' }}>100% Admin Profit</span>
                <span className="text-emerald" style={{ fontWeight: 700 }}>{fmt(totals.profit)}</span>
              </div>
            )}
          </div>
        </form>
      </Modal>

      {/* View Sale Modal */}
      <Modal
        isOpen={!!viewSale}
        onClose={() => setViewSale(null)}
        title="Sale Details"
      >
        {viewSale && (() => {
          const t = calcSaleTotals(viewSale);
          return (
            <div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-sm)', marginBottom: 'var(--space-md)' }}>
                <div><span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Client</span><div style={{ fontWeight: 600 }}>{viewSale.client_name}</div></div>
                <div><span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Date</span><div>{new Date(viewSale.date).toLocaleDateString('en-IN')}</div></div>
                <div><span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Type</span><div><span className={`badge badge-${viewSale.type}`}>{viewSale.type === 'own' ? 'Our Workflow' : 'Partner'}</span></div></div>
                <div><span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Images</span><div>{viewSale.images_given}</div></div>
                {viewSale.credited_to && (
                  <div><span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Credited To</span><div style={{ fontWeight: 600 }}>{getPartnerName(viewSale.credited_to)}</div></div>
                )}
                {viewSale.cost_paid_by && (
                  <div><span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Cost Paid By</span><div style={{ fontWeight: 600 }}>{getPartnerName(viewSale.cost_paid_by)}</div></div>
                )}
                {viewSale.payment_method && (
                  <div><span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Payment Method</span><div style={{ textTransform: 'uppercase' }}>{viewSale.payment_method}</div></div>
                )}
              </div>

              <div className="calc-summary">
                <div className="calc-row">
                  <span className="calc-label">Payment Received</span>
                  <span className="text-emerald">{fmt(t.revenue)}</span>
                </div>
                <div className="calc-row">
                  <span className="calc-label">Cost {viewSale.cost_paid_by ? <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>(paid by {getPartnerName(viewSale.cost_paid_by)})</span> : ''}</span>
                  <span className="text-rose">{fmt(t.cost)}</span>
                </div>
                {(viewSale.sale_expenses || []).length > 0 && (
                  <>
                    <div style={{ borderTop: '1px solid var(--border-subtle)', margin: 'var(--space-sm) 0' }} />
                    {(viewSale.sale_expenses || []).map((exp, i) => (
                      <div className="calc-row" key={i}>
                        <span className="calc-label">{exp.note || 'Expense'}</span>
                        <span className="text-rose">{fmt(exp.amount)}</span>
                      </div>
                    ))}
                  </>
                )}
                <div className="calc-row total">
                  <span className="calc-label">Profit</span>
                  <span className={t.profit >= 0 ? 'text-emerald' : 'text-rose'}>{fmt(t.profit)}</span>
                </div>
                {viewSale.type === 'partner' && (
                  <div className="calc-summary" style={{ marginTop: 'var(--space-sm)', border: '1px solid rgba(168, 131, 255, 0.2)', background: 'rgba(168, 131, 255, 0.04)' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--accent-violet)', marginBottom: 'var(--space-sm)' }}>💎 Per Person (÷3)</div>
                    {PARTNERS.map(p => (
                      <div className="calc-row" key={p.id}>
                        <span className="calc-label">{p.name}</span>
                        <span className={t.perPerson >= 0 ? 'text-emerald' : 'text-rose'} style={{ fontWeight: 600 }}>{fmt(t.perPerson)}</span>
                      </div>
                    ))}
                  </div>
                )}
                {viewSale.type === 'own' && (
                  <div className="calc-row" style={{ marginTop: 'var(--space-sm)' }}>
                    <span className="calc-label" style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)' }}>100% Admin Profit</span>
                    <span className="text-emerald" style={{ fontWeight: 700 }}>{fmt(t.profit)}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}

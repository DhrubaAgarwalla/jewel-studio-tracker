import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { loadLedger } from '../lib/ledger';
import { useAuth } from '../lib/auth';
import { PARTNERS, SPLIT_PERCENT, settlements, splitAmount } from '../lib/partners';

function StatCard({ label, value, icon, color = 'violet' }) {
  return (
    <div className={`stat-card ${color}`}>
      <div className="stat-icon">{icon}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

export default function Dashboard() {
  const { isAdmin, isPartner } = useAuth();
  const [stats, setStats] = useState({
    totalRevenue: 0,
    totalCost: 0,
    totalSales: 0,
    totalImages: 0,
    // Partner business
    partnerRevenue: 0,
    partnerCost: 0,
    partnerProfit: 0,
    // Our workflow (admin only)
    ownRevenue: 0,
    ownCost: 0,
    ownProfit: 0,
    // Expenses
    monthlyExpTotal: 0,
    miscExpTotal: 0,
  });
  const [ledgerBalances, setLedgerBalances] = useState({});
  const [recentSales, setRecentSales] = useState([]);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  const fmt = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });

  useEffect(() => {
    let cancelled = false;
    async function fetchDashboardData() {
      try {
        // Fetch sales
        let query = supabase.from('sales').select('*, sale_expenses(*)');
        if (isPartner) query = query.eq('type', 'partner');
        const { data: sales } = await query.throwOnError();

        // Fetch expenses
        const { data: monthlyExp } = await supabase.from('monthly_expenses').select('*').throwOnError();
        const { data: miscExp } = await supabase.from('misc_expenses').select('*').throwOnError();

        // Fetch ledger entries
        const ledgerEntries = await loadLedger();

        let totalRevenue = 0, totalCost = 0, totalImages = 0;
        let partnerRevenue = 0, partnerCost = 0, partnerExpenses = 0;
        let ownRevenue = 0, ownCost = 0, ownExpenses = 0;

        (sales || []).forEach(sale => {
          const revenue = Number(sale.payment_received) || 0;
          const cost = Number(sale.cost) || 0;
          let saleExp = 0;
          (sale.sale_expenses || []).forEach(e => { saleExp += Number(e.amount); });

          totalRevenue += revenue;
          totalCost += cost;
          totalImages += sale.images_given;

          if (sale.type === 'partner') {
            partnerRevenue += revenue;
            partnerCost += cost;
            partnerExpenses += saleExp;
          } else {
            ownRevenue += revenue;
            ownCost += cost;
            ownExpenses += saleExp;
          }
        });

        const rawMonthly = (monthlyExp || []).reduce((sum, e) => sum + Number(e.amount), 0);
        const rawMisc = (miscExp || []).reduce((sum, e) => sum + Number(e.amount), 0);

        const partnerProfit = partnerRevenue - partnerCost - partnerExpenses - rawMonthly - rawMisc;
        const ownProfit = ownRevenue - ownCost - ownExpenses;

        if (cancelled) return;
        const balances = settlements(partnerProfit, ledgerEntries || []);

        setStats({
          totalRevenue,
          totalCost,
          totalSales: (sales || []).length,
          totalImages,
          partnerRevenue,
          partnerCost,
          partnerExpenses,
          partnerProfit,
          ownRevenue,
          ownCost,
          ownProfit,
          monthlyExpTotal: rawMonthly,
          miscExpTotal: rawMisc,
        });

        setLedgerBalances(balances);
        setRecentSales((sales || []).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5));
        setLoading(false);
      } catch (err) {
        if (cancelled) return;
        setFailed(true);
        console.error('Dashboard fetch error:', err);
        setLoading(false);
      }
    }
    fetchDashboardData();
    return () => { cancelled = true; };
  }, [isPartner]);

  if (failed) {
    return <div className="page-container" role="alert">Could not load the full ledger and sales data. Reload to retry.</div>;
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

  const revenueShares = splitAmount(stats.partnerRevenue);

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>Dashboard</h1>
        <p>{isAdmin ? 'Complete business overview' : 'Partner business overview'}</p>
      </div>

      {/* Top Stats */}
      <div className="stats-grid">
        <StatCard label="Total Revenue" value={fmt(stats.partnerRevenue + (isAdmin ? stats.ownRevenue : 0))} icon="💰" color="violet" />
        <StatCard label="Total Sales" value={stats.totalSales} icon="🛒" color="cyan" />
        <StatCard label="Images Delivered" value={stats.totalImages.toLocaleString()} icon="🖼️" color="amber" />
        <StatCard
          label="Partner Profit"
          value={fmt(stats.partnerProfit)}
          icon="📈"
          color={stats.partnerProfit >= 0 ? 'emerald' : 'rose'}
        />
      </div>

      {/* Our Workflow (Admin Only) */}
      {isAdmin && stats.ownRevenue > 0 && (
        <div className="glass-card mb-lg" style={{ border: '1px solid rgba(56, 189, 248, 0.2)' }}>
          <h3 style={{ marginBottom: 'var(--space-md)', color: 'var(--accent-cyan)' }}>🔧 Our Workflow (100% Admin)</h3>
          <div className="calc-summary" style={{ background: 'transparent', padding: 0 }}>
            <div className="calc-row">
              <span className="calc-label">Revenue</span>
              <span className="text-emerald" style={{ fontWeight: 600 }}>{fmt(stats.ownRevenue)}</span>
            </div>
            <div className="calc-row">
              <span className="calc-label">Cost</span>
              <span className="text-rose">{fmt(stats.ownCost)}</span>
            </div>
            <div className="calc-row total">
              <span className="calc-label">Profit (100% yours)</span>
              <span className={stats.ownProfit >= 0 ? 'text-emerald' : 'text-rose'} style={{ fontSize: '1.1rem' }}>
                {fmt(stats.ownProfit)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Partner Business Breakdown */}
      <div className="glass-card mb-lg">
        <h3 style={{ marginBottom: 'var(--space-md)' }}>🤝 Partner Business Breakdown</h3>
        <div className="calc-summary" style={{ background: 'transparent', padding: 0 }}>
          <div className="calc-row">
            <span className="calc-label">Partner Revenue</span>
            <span className="text-emerald" style={{ fontWeight: 600 }}>{fmt(stats.partnerRevenue)}</span>
          </div>
          <div className="calc-row">
            <span className="calc-label">Partner Cost</span>
            <span className="text-rose">{fmt(stats.partnerCost)}</span>
          </div>
          {stats.partnerExpenses > 0 && (
            <div className="calc-row">
              <span className="calc-label">Sale Expenses</span>
              <span className="text-rose">{fmt(stats.partnerExpenses)}</span>
            </div>
          )}
          <div className="calc-row">
            <span className="calc-label">Monthly Costs</span>
            <span className="text-rose">{fmt(stats.monthlyExpTotal)}</span>
          </div>
          <div className="calc-row">
            <span className="calc-label">Misc Expenses</span>
            <span className="text-rose">{fmt(stats.miscExpTotal)}</span>
          </div>
          <div style={{ borderTop: '1px solid var(--border-subtle)', margin: 'var(--space-sm) 0' }} />
          <div className="calc-row total">
            <span className="calc-label">Net Profit ({SPLIT_PERCENT}% each)</span>
            <span className={stats.partnerProfit >= 0 ? 'text-emerald' : 'text-rose'} style={{ fontSize: '1.1rem' }}>
              {fmt(stats.partnerProfit)}
            </span>
          </div>
        </div>
      </div>

      {/* Settlement Cards */}
      <h3 style={{ marginBottom: 'var(--space-md)' }}>💎 Settlement per Partner</h3>
      <div className="stats-grid settlement-grid" style={{ marginBottom: 'var(--space-lg)' }}>
        {PARTNERS.map(p => {
          const b = ledgerBalances[p.id];
          return (
            <div key={p.id} className="glass-card">
              <h4 style={{ marginBottom: 'var(--space-sm)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                {p.name}
                <span style={{ fontSize: '0.65rem', padding: '2px 8px', borderRadius: 'var(--radius-full)', background: 'rgba(168, 131, 255, 0.1)', color: 'var(--accent-violet)' }}>
                  {SPLIT_PERCENT}%
                </span>
              </h4>
              <div className="calc-summary" style={{ background: 'transparent', padding: 0, fontSize: '0.85rem' }}>
                <div className="calc-row">
                  <span className="calc-label">Revenue share</span>
                  <span>{fmt(revenueShares[p.id])}</span>
                </div>
                <div className="calc-row">
                  <span className="calc-label">Costs and expenses</span>
                  <span className="text-rose">{fmt(revenueShares[p.id] - b.profitShare)}</span>
                </div>
                <div className="calc-row">
                  <span className="calc-label">Profit share</span>
                  <span className={b.profitShare >= 0 ? 'text-emerald' : 'text-rose'}>{fmt(b.profitShare)}</span>
                </div>
                <div className="calc-row">
                  <span className="calc-label">{b.directAdjustment ? 'Shared ledger (CR−DB)' : 'Ledger (CR−DB)'}</span>
                  <span className={b.sharedNet >= 0 ? 'text-amber' : 'text-cyan'}>
                    {b.sharedNet >= 0 ? '+' : ''}{fmt(b.sharedNet)}
                  </span>
                </div>
                {b.directAdjustment !== 0 && (
                  <div className="calc-row">
                    <span className="calc-label">Direct images · {b.directAdjustment > 0 ? 'reimbursement' : 'personal cost'}</span>
                    <span className={b.directAdjustment > 0 ? 'text-emerald' : 'text-rose'}>
                      {b.directAdjustment > 0 ? '+' : '−'}{fmt(Math.abs(b.directAdjustment))}
                    </span>
                  </div>
                )}
                <div style={{ borderTop: '1px solid var(--border-subtle)', margin: 'var(--space-xs) 0' }} />
                <div className="calc-row total">
                  <span className="calc-label" style={{ fontSize: '0.8rem' }}>
                    {b.settlement > 0 ? 'Gets back' : b.settlement < 0 ? 'Owes' : 'Settled'}
                  </span>
                  <span className={b.settlement >= 0 ? 'text-emerald' : 'text-rose'} style={{ fontWeight: 700 }}>
                    {fmt(Math.abs(b.settlement))}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Recent Sales */}
      <div className="glass-card">
        <h3 style={{ marginBottom: 'var(--space-md)' }}>Recent Sales</h3>
        {recentSales.length === 0 ? (
          <p style={{ color: 'var(--text-tertiary)' }}>No sales yet</p>
        ) : (
          <div className="table-wrapper">
            <table className="data-table" style={{ fontSize: '0.85rem' }}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Client</th>
                  <th>Type</th>
                  <th>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {recentSales.map(sale => (
                  <tr key={sale.id}>
                    <td>{new Date(sale.date).toLocaleDateString('en-IN')}</td>
                    <td style={{ fontWeight: 600 }}>{sale.client_name}</td>
                    <td>
                      <span className={`badge badge-${sale.type}`}>
                        {sale.type === 'own' ? 'Workflow' : 'Partner'}
                      </span>
                    </td>
                    <td className="text-emerald">{fmt(sale.payment_received)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

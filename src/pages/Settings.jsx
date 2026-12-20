import { PARTNERS, SPLIT_PERCENT } from '../lib/partners';

export default function Settings() {
  return (
    <div className="page-container">
      <div className="page-header">
        <h1>Settings</h1>
        <p>Business configuration</p>
      </div>

      {/* Partner Splits */}
      <div className="glass-card settings-card">
        <div className="setting-row">
          <div>
            <div className="setting-label">Partner Profit Split</div>
            <div className="setting-desc">Partner revenue and expenses are shared equally by {PARTNERS.map(p => p.name).join(' and ')}.</div>
          </div>
        </div>

        <div style={{ marginTop: 'var(--space-md)' }}>
          {PARTNERS.map(p => (
            <div key={p.id} className="calc-row" style={{ padding: 'var(--space-sm) 0' }}>
              <span className="calc-label" style={{ fontWeight: 600 }}>{p.name}</span>
              <span className="text-violet" style={{ fontWeight: 700 }}>{SPLIT_PERCENT}%</span>
            </div>
          ))}
          <div style={{ borderTop: '1px solid var(--border-subtle)', margin: 'var(--space-sm) 0' }} />
          <div className="calc-row">
            <span className="calc-label" style={{ fontWeight: 600 }}>Total</span>
            <span style={{ fontWeight: 700 }}>{(SPLIT_PERCENT * PARTNERS.length).toFixed(2)}%</span>
          </div>
        </div>
      </div>

      {/* How it works */}
      <div className="glass-card mt-lg" style={{ maxWidth: '600px' }}>
        <h4 style={{ marginBottom: 'var(--space-md)' }}>How the System Works</h4>
        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          <p><strong>Partner Sales:</strong></p>
          <div className="calc-summary mt-md" style={{ background: 'var(--bg-input)', fontSize: '0.8rem' }}>
            <div className="calc-row">
              <span className="calc-label">Revenue</span>
              <span>Payment received</span>
            </div>
            <div className="calc-row">
              <span className="calc-label">− Cost</span>
              <span>Direct cost</span>
            </div>
            <div className="calc-row">
              <span className="calc-label">− Expenses</span>
              <span>Sale + Monthly + Misc</span>
            </div>
            <div className="calc-row total">
              <span className="calc-label">= Profit</span>
              <span>Split equally ÷ {PARTNERS.length}</span>
            </div>
          </div>

          <p className="mt-md"><strong>Our Workflow (Admin Only):</strong></p>
          <div className="calc-summary mt-md" style={{ background: 'var(--bg-input)', fontSize: '0.8rem' }}>
            <div className="calc-row">
              <span className="calc-label">Revenue − Cost</span>
              <span>= 100% Admin Profit</span>
            </div>
          </div>

          <p className="mt-md"><strong>Ledger Settlement:</strong></p>
          <div className="calc-summary mt-md" style={{ background: 'var(--bg-input)', fontSize: '0.8rem' }}>
            <div className="calc-row">
              <span className="calc-label">Profit Share</span>
              <span>Total Profit ÷ {PARTNERS.length}</span>
            </div>
            <div className="calc-row">
              <span className="calc-label">− Net Ledger</span>
              <span>Shared credits − shared debits</span>
            </div>
            <div className="calc-row">
              <span className="calc-label">Direct images</span>
              <span>+ Mukul / − Abhishek at cost</span>
            </div>
            <div className="calc-row total">
              <span className="calc-label">= Settlement</span>
              <span>Gets back / Owes</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

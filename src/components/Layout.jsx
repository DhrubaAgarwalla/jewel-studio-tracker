import { useState } from 'react';
import { useAuth } from '../lib/auth';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊', roles: ['admin', 'partner'] },
  { id: 'sales', label: 'Sales', icon: '💰', roles: ['admin', 'partner'] },
  { id: 'ledger', label: 'Ledger', icon: '📒', roles: ['admin', 'partner'] },
  { id: 'monthly', label: 'Monthly Costs', icon: '📅', roles: ['admin', 'partner'] },
  { id: 'misc', label: 'Miscellaneous', icon: '📌', roles: ['admin', 'partner'] },
  { id: 'settings', label: 'Settings', icon: '⚙️', roles: ['admin'] },
];

export default function Layout({ currentPage, onNavigate }) {
  const { role, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter(item => item.roles.includes(role));

  return (
    <div className="app-layout">
      {/* Mobile Header */}
      <div className="mobile-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div className="logo-icon">💎</div>
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700 }}>Studio Tracker</span>
        </div>
        <button className="hamburger-btn" onClick={() => setSidebarOpen(!sidebarOpen)}>
          {sidebarOpen ? '✕' : '☰'}
        </button>
      </div>

      {/* Sidebar Overlay */}
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="logo-icon">💎</div>
          <span className="app-name">Studio Tracker</span>
        </div>

        <nav className="sidebar-nav">
          {visibleNav.map(item => (
            <button
              key={item.id}
              className={`nav-item ${currentPage === item.id ? 'active' : ''}`}
              onClick={() => {
                onNavigate(item.id);
                setSidebarOpen(false);
              }}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button className="logout-btn" onClick={logout}>
            <span className="nav-icon">🚪</span>
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-content">
        {/* Content is passed as children from App.jsx */}
      </main>
    </div>
  );
}

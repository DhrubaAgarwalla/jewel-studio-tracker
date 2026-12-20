import { useState } from 'react';
import { AuthProvider, useAuth } from './lib/auth';
import { ToastProvider } from './components/Toast';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Sales from './pages/Sales';
import DirectImages from './pages/DirectImages';
import Ledger from './pages/Ledger';
import MonthlyExpenses from './pages/MonthlyExpenses';
import MiscExpenses from './pages/MiscExpenses';
import Settings from './pages/Settings';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊', roles: ['admin', 'partner'] },
  { id: 'sales', label: 'Sales', icon: '💰', roles: ['admin', 'partner'] },
  { id: 'direct', label: 'Direct Images', icon: '📷', roles: ['admin', 'partner'] },
  { id: 'ledger', label: 'Ledger', icon: '📒', roles: ['admin', 'partner'] },
  { id: 'monthly', label: 'Monthly Costs', icon: '📅', roles: ['admin', 'partner'] },
  { id: 'misc', label: 'Miscellaneous', icon: '📌', roles: ['admin', 'partner'] },
  { id: 'settings', label: 'Settings', icon: '⚙️', roles: ['admin'] },
];

function AppContent() {
  const { isAuthenticated, role, logout } = useAuth();
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!isAuthenticated) {
    return <Login />;
  }

  const visibleNav = NAV_ITEMS.filter(item => item.roles.includes(role));

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard': return <Dashboard />;
      case 'sales': return <Sales />;
      case 'direct': return <DirectImages />;
      case 'ledger': return <Ledger onDirect={() => setCurrentPage('direct')} />;
      case 'monthly': return <MonthlyExpenses />;
      case 'misc': return <MiscExpenses />;
      case 'settings': return role === 'admin' ? <Settings /> : <Dashboard />;
      default: return <Dashboard />;
    }
  };

  return (
    <div className="app-layout">
      {/* Mobile Header */}
      <div className="mobile-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div className="logo-icon" style={{
            width: '32px', height: '32px',
            background: 'var(--gradient-violet)',
            borderRadius: 'var(--radius-sm)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '0.9rem'
          }}>💎</div>
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.95rem' }}>Studio Tracker</span>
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
          <div className="logo-icon" style={{
            width: '36px', height: '36px',
            background: 'var(--gradient-violet)',
            borderRadius: 'var(--radius-sm)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1rem', flexShrink: 0
          }}>💎</div>
          <span className="app-name">Studio Tracker</span>
        </div>

        <nav className="sidebar-nav">
          {visibleNav.map(item => (
            <button
              key={item.id}
              className={`nav-item ${currentPage === item.id ? 'active' : ''}`}
              onClick={() => {
                setCurrentPage(item.id);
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
        {renderPage()}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <AppContent />
      </ToastProvider>
    </AuthProvider>
  );
}

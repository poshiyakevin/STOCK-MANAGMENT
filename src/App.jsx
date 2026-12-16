import React, { useState, useEffect } from 'react';
import Dashboard from './components/Dashboard';
import StockManager from './components/StockManager';
import CategoryManager from './components/CategoryManager';
import Reports from './components/Reports';
import TransactionModal from './components/TransactionModal';
import Login from './components/Login';
import { authFetch } from './api';

function App() {
  const [activeView, setActiveView] = useState('dashboard');
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'dark');
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const stored = localStorage.getItem('user');
      const parsed = stored ? JSON.parse(stored) : null;
      return parsed && parsed.token ? parsed : null;
    } catch {
      return null;
    }
  });
  
  // Inventory Data State
  const [stockItems, setStockItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [dailyReports, setDailyReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Stock Manager Filter/Sort state passed from Dashboard clicks
  const [stockFilter, setStockFilter] = useState('all');
  const [stockSort, setStockSort] = useState('name');

  // Quick transaction Modal state
  const [adjustItem, setAdjustItem] = useState(null);
  const [adjustType, setAdjustType] = useState('plus'); // 'plus' or 'minus'

  // Logout / Delete Account Modal state
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteAccountError, setDeleteAccountError] = useState(null);

  // Sync theme attribute with state
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Load database information on mount
  const handleLogin = (user) => {
    setStockItems([]);
    setCategories([]);
    setTransactions([]);
    setDailyReports([]);
    setError(null);
    setActiveView('dashboard');
    setCurrentUser(user);
    localStorage.setItem('user', JSON.stringify(user));
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setStockItems([]);
    setCategories([]);
    setTransactions([]);
    setDailyReports([]);
    setError(null);
    setAdjustItem(null);
    setShowLogoutModal(false);
    setConfirmDeleteAccount(false);
    setDeletingAccount(false);
    setDeleteAccountError(null);
    setActiveView('dashboard');
    localStorage.removeItem('user');
  };

  const handleOpenLogoutModal = () => {
    setConfirmDeleteAccount(false);
    setDeleteAccountError(null);
    setShowLogoutModal(true);
  };

  const handlePermanentDeleteAccount = async () => {
    setDeletingAccount(true);
    setDeleteAccountError(null);
    try {
      const response = await authFetch('/api/auth/account', {
        method: 'DELETE',
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to delete account');
      }
      handleLogout();
    } catch (err) {
      setDeleteAccountError(err.message);
      setDeletingAccount(false);
    }
  };

  useEffect(() => {
    const onAuthExpired = () => handleLogout();
    window.addEventListener('auth-expired', onAuthExpired);
    return () => window.removeEventListener('auth-expired', onAuthExpired);
  }, []);

  // Load database information on mount or when user changes
  useEffect(() => {
    if (currentUser) {
      fetchAllData();
    }
  }, [currentUser]);

  const fetchAllData = async () => {
    if (!currentUser) return;
    setLoading(true);
    setError(null);
    try {
      const [stockRes, catRes, txRes, repRes] = await Promise.all([
        authFetch('/api/stock'),
        authFetch('/api/categories'),
        authFetch('/api/transactions'),
        authFetch('/api/reports')
      ]);

      if (!stockRes.ok || !catRes.ok || !txRes.ok || !repRes.ok) {
        throw new Error('Server returned an error. Ensure the backend api server is running.');
      }

      const stockData = await stockRes.json();
      const catData = await catRes.json();
      const txData = await txRes.json();
      const repData = await repRes.json();

      setStockItems(stockData);
      setCategories(catData);
      setTransactions(txData);
      setDailyReports(repData);
    } catch (err) {
      console.error('Error fetching inventory data:', err);
      setError(err.message || 'Failed to sync database');
    } finally {
      setLoading(false);
    }
  };

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  const handleQuickAdjust = (item, type) => {
    setAdjustItem(item);
    setAdjustType(type);
  };

  const handleTransactionSuccess = async (updatedItem) => {
    // Close modal
    setAdjustItem(null);
    // Reload database state
    await fetchAllData();
  };

  // Render view components
  const renderView = () => {
    if (loading && stockItems.length === 0) {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '60vh', color: 'var(--text-muted)' }}>
          <div style={{ width: '48px', height: '48px', border: '4px solid var(--accent-primary-rgba)', borderTopColor: 'var(--accent-primary)', borderRadius: '50%', animation: 'pulse 1s infinite' }}></div>
          <p style={{ marginTop: '16px', fontWeight: '500' }}>Syncing database tables...</p>
        </div>
      );
    }

    if (error && stockItems.length === 0) {
      return (
        <div className="alert-box danger" style={{ margin: '40px auto', maxWidth: '600px' }}>
          <div className="alert-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="8" x2="12" y2="12"></line>
              <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
          </div>
          <div className="alert-message">
            <h4>Failed to Connect to Server</h4>
            <p>{error}</p>
            <button className="btn btn-secondary" style={{ marginTop: '12px' }} onClick={fetchAllData}>
              Try Reconnecting
            </button>
          </div>
        </div>
      );
    }

    switch (activeView) {
      case 'dashboard':
        return (
          <Dashboard 
            stockItems={stockItems}
            categories={categories}
            transactions={transactions}
            onNavigateToStock={(filter = 'all', sort = 'name') => {
              setStockFilter(filter);
              setStockSort(sort);
              setActiveView('stock');
            }}
            onQuickAdjust={handleQuickAdjust}
          />
        );
      case 'stock':
        return (
          <StockManager 
            stockItems={stockItems}
            categories={categories}
            onRefresh={fetchAllData}
            onQuickAdjust={handleQuickAdjust}
            initialFilter={stockFilter}
            initialSort={stockSort}
            onFilterChange={setStockFilter}
            onSortChange={setStockSort}
          />
        );
      case 'categories':
        return (
          <CategoryManager 
            categories={categories}
            stockItems={stockItems}
            onRefresh={fetchAllData}
          />
        );
      case 'reports':
        return (
          <Reports 
            transactions={transactions}
            dailyReports={dailyReports}
            categories={categories}
          />
        );
      default:
        return <div>View not found</div>;
    }
  };

  if (!currentUser) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <aside className="sidebar">
        <div 
          className="logo-container" 
          onClick={() => setActiveView('dashboard')}
          style={{ cursor: 'pointer' }}
          title="Go to Dashboard Overview"
        >
          <div className="logo-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="logo-svg">
              <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" fill="rgba(255,255,255,0.15)"></path>
              <polyline points="3.29 7 12 12 20.71 7"></polyline>
              <line x1="12" y1="22" x2="12" y2="12"></line>
              <path d="M16.5 9.4L7.55 4.24"></path>
            </svg>
          </div>
          <span className="logo-text">
            StockManager <span className="logo-badge">PRO</span>
          </span>
        </div>

        <nav className="sidebar-nav">
          <div 
            className={`nav-item ${activeView === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveView('dashboard')}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="7" height="9"></rect>
              <rect x="14" y="3" width="7" height="5"></rect>
              <rect x="14" y="12" width="7" height="9"></rect>
              <rect x="3" y="16" width="7" height="5"></rect>
            </svg>
            Dashboard
          </div>

          <div 
            className={`nav-item ${activeView === 'stock' ? 'active' : ''}`}
            onClick={() => {
              setStockFilter('all');
              setStockSort('name');
              setActiveView('stock');
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
              <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
              <line x1="12" y1="22.08" x2="12" y2="12"></line>
            </svg>
            Stock
          </div>

          <div 
            className={`nav-item ${activeView === 'categories' ? 'active' : ''}`}
            onClick={() => setActiveView('categories')}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
            </svg>
            Categories
          </div>

          <div 
            className={`nav-item ${activeView === 'reports' ? 'active' : ''}`}
            onClick={() => setActiveView('reports')}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
              <line x1="16" y1="13" x2="8" y2="13"></line>
              <line x1="16" y1="17" x2="8" y2="17"></line>
              <polyline points="10 9 9 9 8 9"></polyline>
            </svg>
            Reports & History
          </div>
        </nav>

        <div className="sidebar-footer">
          {currentUser && (
            <>
              <div className="user-profile-badge">
                <div className="user-profile-avatar">
                  {currentUser.username.charAt(0)}
                </div>
                <div className="user-profile-info">
                  <div className="user-profile-name">{currentUser.username}</div>
                  <div className="user-profile-role">{currentUser.role === 'admin' ? 'Administrator' : 'Staff Member'}</div>
                </div>
              </div>

              <button className="logout-btn" onClick={handleOpenLogoutModal} style={{ marginBottom: '12px' }}>
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                  <polyline points="16 17 21 12 16 7"></polyline>
                  <line x1="21" y1="12" x2="9" y2="12"></line>
                </svg>
                Logout
              </button>
            </>
          )}

          <button className="theme-toggle-btn" onClick={toggleTheme}>
            <span>{theme === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode'}</span>
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="5"></circle>
              <line x1="12" y1="1" x2="12" y2="3"></line>
              <line x1="12" y1="21" x2="12" y2="23"></line>
              <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
              <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
              <line x1="1" y1="12" x2="3" y2="12"></line>
              <line x1="21" y1="12" x2="23" y2="12"></line>
              <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
              <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
            </svg>
          </button>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'center' }}>
            v1.0.0 • SQLite Connected
          </div>
        </div>
      </aside>

      {/* Main Content Pane */}
      <main className="main-content">
        {renderView()}
      </main>

      {/* Transaction Modal Popup overlay */}
      {adjustItem && (
        <TransactionModal 
          item={adjustItem}
          type={adjustType}
          onClose={() => setAdjustItem(null)}
          onSuccess={handleTransactionSuccess}
        />
      )}

      {/* Logout & Permanent Delete Account Modal */}
      {showLogoutModal && (
        <div
          className="modal-overlay"
          onClick={() => {
            if (!deletingAccount) setShowLogoutModal(false);
          }}
        >
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '440px' }}>
            <div className="modal-header">
              <h2>Account Options</h2>
              <button
                className="modal-close-btn"
                onClick={() => setShowLogoutModal(false)}
                disabled={deletingAccount}
                aria-label="Close modal"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>

            <div className="modal-body">
              {deleteAccountError && (
                <div className="alert-box danger" style={{ marginBottom: '16px' }}>
                  <div className="alert-message">
                    <h4>Error</h4>
                    <p>{deleteAccountError}</p>
                  </div>
                </div>
              )}

              {!confirmDeleteAccount ? (
                <p style={{ color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: '8px' }}>
                  Signed in as <strong>{currentUser.username}</strong>. Do you want to log out or permanently delete your account?
                </p>
              ) : (
                <div className="alert-box danger" style={{ marginBottom: '4px' }}>
                  <div className="alert-message">
                    <h4>Permanent Account Delete</h4>
                    <p>
                      This will permanently delete <strong>{currentUser.username}</strong> and all your stock items, categories, and transaction history. This cannot be undone.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="modal-footer" style={{ flexWrap: 'wrap', gap: '10px', justifyContent: 'space-between' }}>
              {!confirmDeleteAccount ? (
                <>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => setConfirmDeleteAccount(true)}
                    disabled={deletingAccount}
                  >
                    Permanent Delete Account
                  </button>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setShowLogoutModal(false)}
                      disabled={deletingAccount}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={handleLogout}
                      disabled={deletingAccount}
                    >
                      Logout
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setConfirmDeleteAccount(false)}
                    disabled={deletingAccount}
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={handlePermanentDeleteAccount}
                    disabled={deletingAccount}
                  >
                    {deletingAccount ? 'Deleting...' : 'Yes, Delete Permanently'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;

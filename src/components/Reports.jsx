import React, { useState } from 'react';

export default function Reports({ transactions, dailyReports, categories }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedType, setSelectedType] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [activeTab, setActiveTab] = useState('daily'); // 'daily' or 'logs'

  // Filter raw transactions based on user inputs
  const filteredTransactions = transactions.filter(tx => {
    const matchesSearch = tx.item_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (tx.sku && tx.sku.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesCategory = selectedCategory === 'All' || tx.category_name === selectedCategory;
    const matchesType = selectedType === 'All' || tx.type === selectedType;

    // Date filter matching
    let matchesDate = true;
    if (tx.created_at) {
      const txDate = new Date(tx.created_at).toISOString().split('T')[0];
      if (startDate && txDate < startDate) matchesDate = false;
      if (endDate && txDate > endDate) matchesDate = false;
    }

    return matchesSearch && matchesCategory && matchesType && matchesDate;
  });



  const handleExportPDF = () => {
    if (filteredTransactions.length === 0) return;

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow popups to export PDF reports');
      return;
    }

    const rowsHTML = filteredTransactions.map(tx => `
      <tr>
        <td>${new Date(tx.created_at).toLocaleString('en-IN')}</td>
        <td><strong>${tx.item_name || 'Deleted Product'}</strong></td>
        <td><code>${tx.sku || 'N/A'}</code></td>
        <td>${tx.category_name || 'Uncategorized'}</td>
        <td class="text-center">
          <span class="badge badge-${tx.type}">
            ${tx.type === 'plus' ? 'Add' : 'Remove'}
          </span>
        </td>
        <td class="text-center font-bold ${tx.type === 'plus' ? 'color-success' : 'color-danger'}">
          ${tx.type === 'plus' ? `+${tx.quantity}` : `-${tx.quantity}`}
        </td>
        <td class="text-center font-bold">${tx.remaining_qty !== undefined && tx.remaining_qty !== null ? tx.remaining_qty : 'N/A'}</td>
        <td>${tx.notes || ''}</td>
      </tr>
    `).join('');

    printWindow.document.write(`
      <html>
        <head>
          <title>Report</title>
          <style>
            body {
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
              color: #1e293b;
              padding: 40px;
              margin: 0;
            }
            .header {
              border-bottom: 2px solid #e2e8f0;
              padding-bottom: 20px;
              margin-bottom: 30px;
              text-align: center;
            }
            .title {
              margin-bottom: 12px;
            }
            .title h1 {
              font-size: 26px;
              margin: 0;
              color: #0f172a;
              text-align: center;
            }
            .meta {
              display: flex;
              justify-content: space-between;
              font-size: 13px;
              color: #64748b;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 20px;
              font-size: 13px;
            }
            th {
              background-color: #4f46e5;
              color: white;
              font-weight: 600;
              text-align: left;
              padding: 12px;
              text-transform: uppercase;
              font-size: 11px;
              letter-spacing: 0.5px;
            }
            td {
              padding: 12px;
              border-bottom: 1px solid #e2e8f0;
              color: #334155;
            }
            tr:nth-child(even) td {
              background-color: #f8fafc;
            }
            code {
              font-family: Consolas, Monaco, monospace;
              background-color: #f1f5f9;
              padding: 2px 6px;
              border-radius: 4px;
              font-size: 12px;
            }
            .text-center {
              text-align: center;
            }
            .font-bold {
              font-weight: bold;
            }
            .color-success {
              color: #10b981;
            }
            .color-danger {
              color: #ef4444;
            }
            .badge {
              display: inline-block;
              padding: 3px 8px;
              border-radius: 9999px;
              font-size: 11px;
              font-weight: 600;
              text-transform: uppercase;
            }
            .badge-plus {
              background-color: #ecfdf5;
              color: #10b981;
            }
            .badge-minus {
              background-color: #fef2f2;
              color: #ef4444;
            }
            @media print {
              @page { margin: 0; }
              body { padding: 0; margin: 1.6cm; }
              button { display: none; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="title" style="text-align: center;">
              <h1 style="text-align: center;">Stock Transactions Report</h1>
            </div>
            <div class="meta">
              <div>Records: ${filteredTransactions.length} items</div>
              <div>Date: ${new Date().toLocaleDateString('en-IN')}</div>
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Date & Time</th>
                <th>Product Name</th>
                <th>SKU</th>
                <th>Category</th>
                <th class="text-center">Type</th>
                <th class="text-center">Qty Change</th>
                <th class="text-center">Remaining Stock</th>
                <th>Notes / Comment</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHTML}
            </tbody>
          </table>
          <script>
            window.onload = function() {
              window.print();
              setTimeout(function() { window.close(); }, 500);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const formatDateTime = (dateStr) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <h1>Stock & Transaction Reports</h1>
          <p>Analyze daily updates and view chronological audit trails of stock changes.</p>
        </div>
        <div className="header-actions">
          {activeTab === 'logs' && filteredTransactions.length > 0 && (
            <button className="btn btn-primary" onClick={handleExportPDF} style={{ display: 'inline-flex', gap: '8px' }}>
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
                <line x1="16" y1="13" x2="8" y2="13"></line>
                <line x1="16" y1="17" x2="8" y2="17"></line>
                <polyline points="10 9 9 9 8 9"></polyline>
              </svg>
              Export Report to PDF
            </button>
          )}
        </div>
      </div>

      {/* Reports Nav Tabs */}
      <div className="category-tabs" style={{ marginBottom: '24px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
        <button
          className={`tab-btn ${activeTab === 'daily' ? 'active' : ''}`}
          onClick={() => setActiveTab('daily')}
          style={{ borderRadius: 'var(--radius-md)' }}
        >
          📅 Daily Summaries
        </button>
        <button
          className={`tab-btn ${activeTab === 'logs' ? 'active' : ''}`}
          onClick={() => setActiveTab('logs')}
          style={{ borderRadius: 'var(--radius-md)' }}
        >
          📜 Detailed Transaction Logs
        </button>
      </div>

      {activeTab === 'daily' ? (
        /* ================= DAILY SUMMARIES ================= */
        <div className="content-card">
          <h2 className="card-title">Day-to-Day Stock Updates</h2>
          {dailyReports.length === 0 ? (
            <div className="empty-state">
              <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                <line x1="16" y1="2" x2="16" y2="6"></line>
                <line x1="8" y1="2" x2="8" y2="6"></line>
                <line x1="3" y1="10" x2="21" y2="10"></line>
              </svg>
              <h3>No transaction history available</h3>
              <p>Day-to-day reports will populate automatically once stock quantities are increased or decreased.</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th style={{ textAlign: 'center' }}>Total Operations</th>
                    <th style={{ textAlign: 'center', color: 'var(--success)' }}>Total Added (Quantity)</th>
                    <th style={{ textAlign: 'center', color: 'var(--danger)' }}>Total Deducted (Quantity)</th>
                    <th style={{ textAlign: 'right' }}>Net Stock Change</th>
                  </tr>
                </thead>
                <tbody>
                  {dailyReports.map((report) => {
                    const netChange = report.total_added - report.total_removed;
                    const dateFormatted = new Date(report.date).toLocaleDateString('en-IN', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    });

                    return (
                      <tr key={report.date}>
                        <td style={{ fontWeight: '600' }}>{dateFormatted}</td>
                        <td style={{ textAlign: 'center' }}>{report.total_transactions} txs</td>
                        <td style={{ textAlign: 'center', fontWeight: '500', color: 'var(--success)' }}>+{report.total_added}</td>
                        <td style={{ textAlign: 'center', fontWeight: '500', color: 'var(--danger)' }}>-{report.total_removed}</td>
                        <td style={{ textAlign: 'right', fontWeight: '700' }}>
                          <span className={netChange >= 0 ? 'net-plus' : 'net-minus'}>
                            {netChange >= 0 ? `+${netChange}` : `${netChange}`} quantity
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* ================= DETAILED TRANSACTION LOGS ================= */
        <div>
          {/* Filters card */}
          <div className="content-card" style={{ marginBottom: '20px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', alignItems: 'end' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Search Product</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Product name or SKU..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Category</label>
                <select
                  className="form-input"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                >
                  <option value="All">All Categories</option>
                  {categories.map(c => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Change Type</label>
                <select
                  className="form-input"
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value)}
                >
                  <option value="All">All Operations</option>
                  <option value="plus">Stock Additions (+)</option>
                  <option value="minus">Stock Subtractions (-)</option>
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>From Date</label>
                <input
                  type="date"
                  className="form-input"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>To Date</label>
                <input
                  type="date"
                  className="form-input"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Logs table card */}
          <div className="content-card">
            <h2 className="card-title">Audit Trail logs ({filteredTransactions.length} items matched)</h2>
            {filteredTransactions.length === 0 ? (
              <div className="empty-state">
                <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                  <polyline points="14 2 14 8 20 8"></polyline>
                  <line x1="9" y1="15" x2="15" y2="15"></line>
                  <line x1="9" y1="11" x2="15" y2="11"></line>
                  <line x1="9" y1="18" x2="11" y2="18"></line>
                </svg>
                <h3>No records match criteria</h3>
                <p>Try resetting the search terms or modifying date filters to find matching logs.</p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="custom-table">
                  <thead>
                    <tr>
                      <th>Date & Time</th>
                      <th>Product</th>
                      <th>SKU</th>
                      <th>Category</th>
                      <th style={{ textAlign: 'center' }}>Type</th>
                      <th style={{ textAlign: 'center' }}>Qty Change</th>
                      <th style={{ textAlign: 'center' }}>Remaining Stock</th>
                      <th>Notes / Comment</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTransactions.map((tx) => (
                      <tr key={tx.id}>
                        <td>{formatDateTime(tx.created_at)}</td>
                        <td style={{ fontWeight: '600', color: 'var(--text-primary)' }}>{tx.item_name || 'Deleted Product'}</td>
                        <td><code>{tx.sku || 'N/A'}</code></td>
                        <td>
                          <span className="badge badge-info" style={{ backgroundColor: 'var(--bg-tertiary)', color: 'var(--text-secondary)' }}>
                            {tx.category_name || 'Uncategorized'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span className={`badge ${tx.type === 'plus' ? 'badge-success' : 'badge-danger'}`}>
                            {tx.type === 'plus' ? 'Add' : 'Remove'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center', fontWeight: '700' }}>
                          <span style={{ color: tx.type === 'plus' ? 'var(--success)' : 'var(--danger)' }}>
                            {tx.type === 'plus' ? `+${tx.quantity}` : `-${tx.quantity}`}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center', fontWeight: '700', color: 'var(--text-primary)' }}>
                          {tx.remaining_qty !== undefined && tx.remaining_qty !== null ? tx.remaining_qty : 'N/A'}
                        </td>
                        <td>{tx.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

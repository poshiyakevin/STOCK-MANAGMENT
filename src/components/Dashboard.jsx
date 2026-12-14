import React, { useState } from 'react';

export default function Dashboard({ stockItems, categories, transactions, onNavigateToStock, onQuickAdjust }) {
  const [summaryMetric, setSummaryMetric] = useState('quantity'); // 'quantity' or 'valuation'
  const [hoveredBar, setHoveredBar] = useState(null);

  // Compute Stats
  const totalItems = stockItems.length;
  const totalQuantity = stockItems.reduce((acc, item) => acc + item.quantity, 0);
  const totalValue = stockItems.reduce((acc, item) => acc + (item.quantity * item.price), 0);

  const lowStockItems = stockItems.filter(item => item.quantity <= item.min_stock);
  const lowStockCount = lowStockItems.length;

  // Group by category to find category stats
  const itemsByCategory = stockItems.reduce((acc, item) => {
    const catName = item.category_name || 'Uncategorized';
    acc[catName] = (acc[catName] || 0) + 1;
    return acc;
  }, {});

  // Format helper for currency
  const formatCurrency = (val) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2
    }).format(val);
  };

  // Format date helper
  const formatDateTime = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleString('en-IN', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const chartData = Object.entries(itemsByCategory).map(([catName, count]) => {
    const totalItemsInCat = stockItems.filter(i => (i.category_name || 'Uncategorized') === catName);
    const totalStock = totalItemsInCat.reduce((sum, item) => sum + item.quantity, 0);
    const totalValuation = totalItemsInCat.reduce((sum, item) => sum + (item.quantity * item.price), 0);
    const val = summaryMetric === 'quantity' ? totalStock : totalValuation;
    return { catName, count, totalStock, totalValuation, val };
  });

  const maxVal = Math.max(...chartData.map(d => d.val), 1);

  const colors = [
    '#f97316', // orange
    '#3b82f6', // blue
    '#10b981', // emerald
    '#a855f7', // purple
    '#ec4899', // pink
    '#eab308', // yellow
    '#06b6d4', // cyan
  ];

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <h1>Dashboard Overview</h1>
          <p>Real-time statistics of your warehouse and stock levels.</p>
        </div>
      </div>

      {/* Top statistics widgets */}
      <div className="dashboard-grid">
        <div
          className="stat-card primary"
          onClick={() => onNavigateToStock('all', 'name')}
          style={{ cursor: 'pointer' }}
          title="Click to view all stock items"
        >
          <div className="stat-info">
            <h3>Total Unique Items</h3>
            <div className="stat-value">{totalItems}</div>
          </div>
          <div className="stat-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
              <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
              <line x1="12" y1="22.08" x2="12" y2="12"></line>
            </svg>
          </div>
        </div>

        <div
          className="stat-card info"
          onClick={() => onNavigateToStock('all', 'quantity')}
          style={{ cursor: 'pointer' }}
          title="Click to view items sorted by quantity"
        >
          <div className="stat-info">
            <h3>Total Stock Quantity</h3>
            <div className="stat-value">{totalQuantity}</div>
          </div>
          <div className="stat-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="16.5" y1="9.4" x2="7.5" y2="4.21"></line>
              <polygon points="12 22.08 12 12 3 6.92 3 17 12 22.08"></polygon>
              <polygon points="12 22.08 21 17 21 6.92 12 12 12 22.08"></polygon>
              <polygon points="12 12 21 6.92 12 1.84 3 6.92 12 12"></polygon>
            </svg>
          </div>
        </div>

        <div
          className="stat-card success"
          style={{ minWidth: 0, cursor: 'pointer' }}
          onClick={() => onNavigateToStock('all', 'valuation')}
          title="Click to view items sorted by valuation"
        >
          <div className="stat-info" style={{ minWidth: 0, flex: 1 }}>
            <h3>Total Valuation</h3>
            <div className="stat-value" style={{
              fontSize: '1.5rem',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }} title={formatCurrency(totalValue)}>
              {formatCurrency(totalValue)}
            </div>
          </div>
          <div className="stat-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 3h12M6 8h12M6 13h4.5a5.5 5.5 0 0 0 5.5-5.5v0A5.5 5.5 0 0 0 16 2H6M9 18l6 6"></path>
            </svg>
          </div>
        </div>

        <div
          className="stat-card warning"
          onClick={() => onNavigateToStock('low-stock', 'name')}
          style={{ cursor: 'pointer' }}
          title="Click to view low stock items"
        >
          <div className="stat-info">
            <h3>Low Stock Alerts</h3>
            <div className="stat-value">{lowStockCount}</div>
          </div>
          <div className="stat-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
              <line x1="12" y1="9" x2="12" y2="13"></line>
              <line x1="12" y1="17" x2="12.01" y2="17"></line>
            </svg>
          </div>
        </div>
      </div>

      {/* Low Stock Alerts Banner / Panel */}
      {lowStockCount > 0 && (
        <div className="content-card" style={{ borderLeft: '4px solid var(--warning)' }}>
          <div className="card-title">
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="pulse-dot"></span>
              Attention: Low Stock Products
            </span>
            <button className="btn btn-secondary" style={{ padding: '4px 12px', fontSize: '0.8rem' }} onClick={onNavigateToStock}>
              View All Stock
            </button>
          </div>

          <div className="table-responsive">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Product Name</th>
                  <th>SKU</th>
                  <th>Category</th>
                  <th>Current Stock</th>
                  <th>Minimum Required</th>
                  <th>Quick Action</th>
                </tr>
              </thead>
              <tbody>
                {lowStockItems.slice(0, 5).map((item) => (
                  <tr key={item.id}>
                    <td style={{ fontWeight: '600' }}>{item.name}</td>
                    <td><code>{item.sku || 'N/A'}</code></td>
                    <td>{item.category_name || 'Uncategorized'}</td>
                    <td>
                      <span className="badge badge-danger">{item.quantity} quantity</span>
                    </td>
                    <td>{item.min_stock} quantity</td>
                    <td>
                      <button
                        className="btn btn-primary"
                        style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                        onClick={() => onQuickAdjust(item, 'plus')}
                      >
                        + Add Stock
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Main Grid: Category Distribution & Recent Activity */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
        {/* Category breakdown */}
        <div className="content-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <h2 className="card-title" style={{ margin: 0 }}>Category Stock Summary</h2>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '4px 0 0 0' }}>Visual analysis of product categories</p>
            </div>
            <div className="category-tabs" style={{ margin: 0, padding: 0, border: 'none', display: 'flex', gap: '4px' }}>
              <button 
                className={`tab-btn ${summaryMetric === 'quantity' ? 'active' : ''}`}
                style={{ padding: '4px 10px', fontSize: '0.8rem', borderRadius: '4px', height: '30px' }}
                onClick={() => setSummaryMetric('quantity')}
              >
                Stock Quantity
              </button>
              <button 
                className={`tab-btn ${summaryMetric === 'valuation' ? 'active' : ''}`}
                style={{ padding: '4px 10px', fontSize: '0.8rem', borderRadius: '4px', height: '30px' }}
                onClick={() => setSummaryMetric('valuation')}
              >
                Valuation
              </button>
            </div>
          </div>

          {Object.keys(itemsByCategory).length === 0 ? (
            <div className="empty-state">
              <h3>No items added yet</h3>
              <p>Add products to see category distribution details here.</p>
            </div>
          ) : (
            <div>
              {/* SVG Animated Vertical Bar Chart */}
              <div style={{ position: 'relative', width: '100%', height: '240px', backgroundColor: 'var(--bg-secondary)', borderRadius: '8px', padding: '10px', boxSizing: 'border-box', border: '1px solid var(--border-color)' }}>
                <svg width="100%" height="100%" viewBox="0 0 500 240" preserveAspectRatio="xMidYMid meet">
                  {/* Grid Lines & Y-axis labels */}
                  {(() => {
                    const lines = [];
                    for (let j = 0; j <= 4; j++) {
                      const y = 200 - j * 42.5;
                      const gridVal = (j / 4) * maxVal;
                      
                      // Format label
                      let label = '';
                      if (summaryMetric === 'quantity') {
                        label = Math.round(gridVal).toString();
                      } else {
                        // Compact currency format
                        if (gridVal >= 10000000) label = `₹${(gridVal / 10000000).toFixed(1)}Cr`;
                        else if (gridVal >= 100000) label = `₹${(gridVal / 100000).toFixed(1)}L`;
                        else if (gridVal >= 1000) label = `₹${(gridVal / 1000).toFixed(0)}k`;
                        else label = `₹${gridVal.toFixed(0)}`;
                      }

                      lines.push(
                        <g key={j}>
                          {/* Grid line */}
                          <line x1="50" y1={y} x2="480" y2={y} stroke="var(--border-color)" strokeDasharray="4 4" strokeWidth="1" />
                          {/* Label */}
                          <text x="42" y={y + 4} textAnchor="end" fill="var(--text-muted)" fontSize="9" fontWeight="500">
                            {label}
                          </text>
                        </g>
                      );
                    }
                    return lines;
                  })()}

                  {/* Bars & Labels */}
                  {chartData.map((data, idx) => {
                    const N = chartData.length;
                    const W = Math.min(32, (430 / N) * 0.6);
                    const G = (430 / N) - W;
                    const x = 50 + idx * (W + G) + G / 2;
                    const h = maxVal > 0 ? (data.val / maxVal) * 170 : 0;
                    const y = 200 - h;
                    const color = colors[idx % colors.length];
                    const isHovered = hoveredBar === idx;

                    return (
                      <g 
                        key={data.catName}
                        onMouseEnter={() => setHoveredBar(idx)}
                        onMouseLeave={() => setHoveredBar(null)}
                      >
                        {/* Interactive transparent container around bar for easier hovering */}
                        <rect
                          x={x - G/4}
                          y="20"
                          width={W + G/2}
                          height="190"
                          fill="transparent"
                          style={{ cursor: 'pointer' }}
                        />

                        {/* Visual Bar */}
                        <rect
                          x={x}
                          y={200} // starts at bottom for animation
                          width={W}
                          height={0} // starts at 0 for animation
                          rx={W > 8 ? "4" : "2"}
                          ry={W > 8 ? "4" : "2"}
                          fill={color}
                          opacity={hoveredBar !== null && !isHovered ? 0.4 : 1}
                          style={{
                            transition: 'opacity 0.25s ease, fill-opacity 0.25s ease',
                            filter: isHovered ? `drop-shadow(0 0 6px ${color}88)` : 'none'
                          }}
                        >
                          <animate
                            attributeName="height"
                            from="0"
                            to={h}
                            dur="0.8s"
                            fill="freeze"
                            calcMode="spline"
                            keySplines="0.16 1 0.3 1"
                          />
                          <animate
                            attributeName="y"
                            from="200"
                            to={y}
                            dur="0.8s"
                            fill="freeze"
                            calcMode="spline"
                            keySplines="0.16 1 0.3 1"
                          />
                        </rect>

                        {/* Top Value Label (appears on hover) */}
                        {isHovered && (
                          <g>
                            <rect
                              x={x + W/2 - 45}
                              y={y - 26}
                              width="90"
                              height="18"
                              rx="4"
                              fill="var(--bg-primary)"
                              stroke={color}
                              strokeWidth="1"
                            />
                            <text
                              x={x + W/2}
                              y={y - 14}
                              textAnchor="middle"
                              fill="var(--text-primary)"
                              fontSize="9"
                              fontWeight="700"
                            >
                              {summaryMetric === 'quantity' ? `${data.val} units` : formatCurrency(data.val)}
                            </text>
                          </g>
                        )}

                        {/* X-axis Label */}
                        <text
                          x={x + W/2}
                          y="218"
                          textAnchor="middle"
                          fill={isHovered ? 'var(--text-primary)' : 'var(--text-muted)'}
                          fontSize="9"
                          fontWeight={isHovered ? "700" : "500"}
                          style={{ transition: 'fill 0.2s ease' }}
                        >
                          {data.catName.length > 7 ? `${data.catName.slice(0, 6)}…` : data.catName}
                        </text>
                      </g>
                    );
                  })}
                  
                  {/* Base X-axis Line */}
                  <line x1="50" y1="200" x2="480" y2="200" stroke="var(--border-color)" strokeWidth="1.5" />
                </svg>
              </div>

              {/* Detail Info Panel (Interactive Look) */}
              <div 
                style={{ 
                  marginTop: '16px', 
                  padding: '12px 16px', 
                  borderRadius: '8px', 
                  backgroundColor: 'var(--bg-secondary)', 
                  border: '1px dashed var(--border-color)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  minHeight: '50px',
                  boxSizing: 'border-box',
                  transition: 'all 0.3s ease'
                }}
              >
                {hoveredBar !== null ? (
                  (() => {
                    const active = chartData[hoveredBar];
                    const color = colors[hoveredBar % colors.length];
                    return (
                      <>
                        <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: color, boxShadow: `0 0 8px ${color}`, flexShrink: 0 }}></span>
                        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                          <span style={{ fontWeight: '700', color: 'var(--text-primary)', fontSize: '0.95rem' }}>{active.catName}</span>
                          <div style={{ display: 'flex', gap: '16px', fontSize: '0.85rem' }}>
                            <span>Products: <strong style={{ color: 'var(--text-primary)' }}>{active.count}</strong></span>
                            <span>Stock Quantity: <strong style={{ color: 'var(--text-primary)' }}>{active.totalStock}</strong></span>
                            <span>Valuation: <strong style={{ color: color }}>{formatCurrency(active.totalValuation)}</strong></span>
                          </div>
                        </div>
                      </>
                    );
                  })()
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', fontSize: '0.85rem', width: '100%', justifyContent: 'center' }}>
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ animation: 'bounce 1s infinite' }}>
                      <circle cx="12" cy="12" r="10"></circle>
                      <line x1="12" y1="16" x2="12" y2="12"></line>
                      <line x1="12" y1="8" x2="12.01" y2="8"></line>
                    </svg>
                    <span>Hover over any bar to view detailed metrics for that category.</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="content-card">
          <h2 className="card-title">Recent Transactions Activity</h2>
          {transactions.length === 0 ? (
            <div className="empty-state">
              <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                <line x1="16" y1="2" x2="16" y2="6"></line>
                <line x1="8" y1="2" x2="8" y2="6"></line>
                <line x1="3" y1="10" x2="21" y2="10"></line>
              </svg>
              <h3>No activity recorded</h3>
              <p>Transactions will appear here when you adjust stock levels.</p>
            </div>
          ) : (
            <div className="timeline-list">
              {transactions.slice(0, 5).map((tx) => (
                <div key={tx.id} className="timeline-item">
                  <div className={`timeline-badge ${tx.type}`}>
                    {tx.type === 'plus' ? (
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <line x1="12" y1="5" x2="12" y2="19"></line>
                        <line x1="5" y1="12" x2="19" y2="12"></line>
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <line x1="5" y1="12" x2="19" y2="12"></line>
                      </svg>
                    )}
                  </div>
                  <div className="timeline-details">
                    <div className="timeline-action">
                      <span>{tx.type === 'plus' ? 'Added' : 'Subtracted'}</span> {tx.quantity} quantity of <strong>{tx.item_name || 'Deleted Product'}</strong>
                    </div>
                    <div className="timeline-note">“{tx.notes}”</div>
                  </div>
                  <div className="timeline-time">{formatDateTime(tx.created_at)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

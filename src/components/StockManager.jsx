import React, { useState, useEffect } from 'react';
import { apiUrl } from '../api';

export default function StockManager({ 
  stockItems, 
  categories, 
  onRefresh, 
  onQuickAdjust,
  initialFilter = 'all',
  initialSort = 'name',
  onFilterChange,
  onSortChange 
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  
  const [selectedFilter, setSelectedFilter] = useState(initialFilter);
  const [selectedSort, setSelectedSort] = useState(initialSort);

  // Sync state if props change (e.g. clicked dashboard card)
  useEffect(() => {
    setSelectedFilter(initialFilter);
  }, [initialFilter]);

  useEffect(() => {
    setSelectedSort(initialSort);
  }, [initialSort]);
  
  // Form State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editItem, setEditItem] = useState(null); // When editing, holds the item object
  const [itemName, setItemName] = useState('');
  const [sku, setSku] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [quantity, setQuantity] = useState('0');
  const [minStock, setMinStock] = useState('5');
  const [price, setPrice] = useState('0.00');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const resetForm = () => {
    setItemName('');
    setSku('');
    setCategoryId('');
    setQuantity('0');
    setMinStock('5');
    setPrice('0.00');
    setEditItem(null);
    setIsFormOpen(false);
    setError(null);
  };

  const handleOpenAddForm = () => {
    resetForm();
    setIsFormOpen(true);
  };

  const handleOpenEditForm = (item) => {
    setError(null);
    setSuccess(null);
    setEditItem(item);
    setItemName(item.name);
    setSku(item.sku || '');
    setCategoryId(item.category_id || '');
    setQuantity(item.quantity.toString()); // Displayed but disabled in edit mode
    setMinStock(item.min_stock.toString());
    setPrice(item.price.toString());
    setIsFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!itemName.trim()) {
      setError('Product Name is required.');
      return;
    }

    setLoading(true);

    try {
      let response;
      const url = editItem 
        ? apiUrl(`/api/stock/${editItem.id}`)
        : apiUrl('/api/stock');
      
      const method = editItem ? 'PUT' : 'POST';

      const payload = {
        name: itemName.trim(),
        sku: sku.trim() || null,
        category_id: categoryId ? parseInt(categoryId) : null,
        min_stock: parseInt(minStock),
        price: parseFloat(price),
      };

      // Quantity can only be set initially during product creation.
      // Afterwards, adjustments must be made using the +/- transaction buttons.
      if (!editItem) {
        payload.quantity = parseInt(quantity);
      }

      response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to save product');
      }

      setSuccess(`Product "${data.name}" ${editItem ? 'updated' : 'created'} successfully!`);
      resetForm();
      onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteItem = async (itemId, name) => {
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      const response = await fetch(apiUrl(`/api/stock/${itemId}`), {
        method: 'DELETE',
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to delete product');
      }

      setSuccess(`Product "${name}" deleted successfully.`);
      onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Filter products by search query, category tab selection, and stock level filter
  const filteredItems = stockItems.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          (item.sku && item.sku.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesCategory = selectedCategory === 'All' || (item.category_name || 'Uncategorized') === selectedCategory;
    
    const matchesLevel = selectedFilter === 'all' || (item.quantity <= item.min_stock);
    
    return matchesSearch && matchesCategory && matchesLevel;
  });

  // Sort products based on selectedSort
  filteredItems.sort((a, b) => {
    if (selectedSort === 'quantity') {
      return b.quantity - a.quantity;
    } else if (selectedSort === 'valuation') {
      const valA = a.quantity * a.price;
      const valB = b.quantity * b.price;
      return valB - valA;
    } else {
      // Default: name A-Z
      return a.name.localeCompare(b.name);
    }
  });

  const formatCurrency = (val) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2
    }).format(val);
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <h1>Stock</h1>
          <p>Add products, edit details, and quickly update stock counts.</p>
        </div>
        <div className="header-actions">
          {!isFormOpen && (
            <button className="btn btn-primary" onClick={handleOpenAddForm}>
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
              Add New Product
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="alert-box danger">
          <div className="alert-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="8" x2="12" y2="12"></line>
              <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
          </div>
          <div className="alert-message">
            <h4>Error Operation</h4>
            <p>{error}</p>
          </div>
        </div>
      )}

      {success && (
        <div className="alert-box" style={{ backgroundColor: 'var(--success-rgba)', borderColor: 'var(--success)' }}>
          <div className="alert-icon" style={{ color: 'var(--success)' }}>
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
              <polyline points="22 4 12 14.01 9 11.01"></polyline>
            </svg>
          </div>
          <div className="alert-message">
            <h4 style={{ color: 'var(--text-primary)' }}>Success</h4>
            <p style={{ color: 'var(--text-secondary)' }}>{success}</p>
          </div>
        </div>
      )}

      {/* Add / Edit Form Card */}
      {isFormOpen && (
        <div className="content-card" style={{ borderLeft: '4px solid var(--accent-primary)', animation: 'slideUp 0.2s ease-out' }}>
          <h2 className="card-title">
            {editItem ? `Edit Product Details: ${editItem.name}` : 'Register New Product'}
          </h2>
          <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', alignItems: 'end' }}>
            <div className="form-group">
              <label htmlFor="itemName">Product Name *</label>
              <input
                type="text"
                id="itemName"
                className="form-input"
                required
                placeholder="e.g. Wireless Router"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                disabled={loading}
              />
            </div>
            
            <div className="form-group">
              <label htmlFor="sku">SKU Code (Unique ID)</label>
              <input
                type="text"
                id="sku"
                className="form-input"
                placeholder="e.g. NET-RTR-02"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="form-group">
              <label htmlFor="categoryId">Category</label>
              <select
                id="categoryId"
                className="form-input"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                disabled={loading}
              >
                <option value="">-- Select Category --</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="price">Price (₹ per unit) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                id="price"
                className="form-input"
                required
                placeholder="0.00"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                disabled={loading}
              />
            </div>

            <div className="form-group">
              <label htmlFor="minStock">Min Alert Qty *</label>
              <input
                type="number"
                min="0"
                id="minStock"
                className="form-input"
                required
                placeholder="5"
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                disabled={loading}
              />
            </div>

            {/* Initial stock can only be set when adding a new item, not during edit */}
            {!editItem ? (
              <div className="form-group">
                <label htmlFor="quantity">Initial Quantity</label>
                <input
                  type="number"
                  min="0"
                  id="quantity"
                  className="form-input"
                  required
                  placeholder="0"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  disabled={loading}
                />
              </div>
            ) : (
              <div className="form-group">
                <label htmlFor="quantity">Quantity (Adjust via +/- below)</label>
                <input
                  type="text"
                  id="quantity"
                  className="form-input"
                  disabled
                  value={`${quantity} (Read-only)`}
                  style={{ opacity: 0.6 }}
                />
              </div>
            )}

            <div style={{ display: 'flex', gap: '12px', gridColumn: '1 / -1', justifyContent: 'flex-end', marginTop: '12px' }}>
              <button type="button" className="btn btn-secondary" onClick={resetForm} disabled={loading}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Saving...' : (editItem ? 'Save Changes' : 'Create Product')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Main Stock Inventory Table Card */}
      <div className="content-card">
        {/* Filter / Search Bar row */}
        <div className="filter-row">
          <div className="search-wrapper">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              className="form-input search-input"
              placeholder="Search by product name or SKU..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="category-tabs" style={{ margin: 0 }}>
            <button
              className={`tab-btn ${selectedCategory === 'All' ? 'active' : ''}`}
              onClick={() => setSelectedCategory('All')}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                className={`tab-btn ${selectedCategory === cat.name ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat.name)}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Filter and Sort Sub-row */}
        <div style={{ display: 'flex', gap: '16px', alignItems: 'center', justifyContent: 'flex-end', marginBottom: '20px', flexWrap: 'wrap', borderTop: '1px solid var(--border-color)', paddingTop: '12px' }}>
          {/* Active Filter Indicator Badge (if filtered) */}
          {(selectedFilter !== 'all' || selectedSort !== 'name') && (
            <div style={{ marginRight: 'auto', display: 'flex', gap: '8px', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Active view:</span>
              {selectedFilter === 'low-stock' && (
                <span className="badge badge-danger" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'var(--danger-rgba)', color: 'var(--danger)', border: '1px solid var(--danger)', padding: '4px 10px', borderRadius: '4px', fontSize: '0.8rem', fontWeight: '600' }}>
                  Low Stock Only
                  <button 
                    onClick={() => {
                      setSelectedFilter('all');
                      if (onFilterChange) onFilterChange('all');
                    }}
                    style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontWeight: 'bold', paddingLeft: '6px', fontSize: '1rem', display: 'inline-flex', alignItems: 'center' }}
                  >
                    ×
                  </button>
                </span>
              )}
              {selectedSort !== 'name' && (
                <span className="badge badge-info" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: 'var(--accent-primary-rgba)', color: 'var(--accent-primary)', border: '1px solid var(--accent-primary)', padding: '4px 10px', borderRadius: '4px', fontSize: '0.8rem', fontWeight: '600' }}>
                  Sorted by {selectedSort === 'quantity' ? 'Quantity' : 'Valuation'}
                  <button 
                    onClick={() => {
                      setSelectedSort('name');
                      if (onSortChange) onSortChange('name');
                    }}
                    style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontWeight: 'bold', paddingLeft: '6px', fontSize: '1rem', display: 'inline-flex', alignItems: 'center' }}
                  >
                    ×
                  </button>
                </span>
              )}
            </div>
          )}

          {/* Filter options */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Stock Level:</span>
            <select
              className="form-input"
              style={{ padding: '6px 12px', fontSize: '0.85rem', width: 'auto', minWidth: '130px', margin: 0, height: '38px', borderRadius: '6px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
              value={selectedFilter}
              onChange={(e) => {
                setSelectedFilter(e.target.value);
                if (onFilterChange) onFilterChange(e.target.value);
              }}
            >
              <option value="all">All Items</option>
              <option value="low-stock">Low Stock Only</option>
            </select>
          </div>

          {/* Sort options */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Sort by:</span>
            <select
              className="form-input"
              style={{ padding: '6px 12px', fontSize: '0.85rem', width: 'auto', minWidth: '160px', margin: 0, height: '38px', borderRadius: '6px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
              value={selectedSort}
              onChange={(e) => {
                setSelectedSort(e.target.value);
                if (onSortChange) onSortChange(e.target.value);
              }}
            >
              <option value="name">Product Name (A-Z)</option>
              <option value="quantity">Quantity (High to Low)</option>
              <option value="valuation">Valuation (High to Low)</option>
            </select>
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="empty-state">
            <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
              <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
            </svg>
            <h3>No products found</h3>
            <p>Try resetting the search terms, clicking other category tabs, or create a new product above.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Product Details</th>
                  <th>SKU</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th style={{ textAlign: 'center', width: '200px' }}>In Stock Quantity</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item) => {
                  const isLow = item.quantity <= item.min_stock;
                  return (
                    <tr key={item.id}>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ fontWeight: '600', color: 'var(--text-primary)' }}>{item.name}</span>
                          {isLow && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', fontSize: '0.8rem', color: 'var(--warning)', marginTop: '2px', fontWeight: '500' }}>
                              <span className="pulse-dot"></span>
                              Low stock limit ({item.min_stock})
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <code>{item.sku || 'N/A'}</code>
                      </td>
                      <td>
                        <span className="badge badge-info" style={{ backgroundColor: 'var(--bg-tertiary)', color: 'var(--text-secondary)' }}>
                          {item.category_name || 'Uncategorized'}
                        </span>
                      </td>
                      <td>{formatCurrency(item.price)}</td>
                      <td style={{ textAlign: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '14px' }}>
                          <button 
                            className="btn-plus-minus btn-minus" 
                            title="Subtract stock (-)"
                            onClick={() => onQuickAdjust(item, 'minus')}
                          >
                            −
                          </button>
                          <span 
                            style={{ 
                              fontSize: '1.15rem', 
                              fontWeight: '700', 
                              minWidth: '40px',
                              color: isLow ? 'var(--danger)' : 'var(--text-primary)'
                            }}
                          >
                            {item.quantity}
                          </span>
                          <button 
                            className="btn-plus-minus btn-plus" 
                            title="Add stock (+)"
                            onClick={() => onQuickAdjust(item, 'plus')}
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                          <button
                            className="btn btn-secondary btn-icon"
                            title="Edit general details"
                            onClick={() => handleOpenEditForm(item)}
                            disabled={loading}
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                              <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                            </svg>
                          </button>
                          
                          <button
                            className="btn btn-secondary btn-icon"
                            style={{ color: 'var(--danger)', borderColor: 'var(--border-color)' }}
                            onClick={() => handleDeleteItem(item.id, item.name)}
                            disabled={loading}
                            title="Delete product"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="3 6 5 6 21 6"></polyline>
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

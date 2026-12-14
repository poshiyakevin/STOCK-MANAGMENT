import React, { useState } from 'react';
import { apiUrl } from '../api';

export default function CategoryManager({ categories, stockItems, onRefresh }) {
  const [newCategoryName, setNewCategoryName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // Calculate item counts per category
  const getCategoryItemCount = (catId) => {
    return stockItems.filter(item => Number(item.category_id) === Number(catId)).length;
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!newCategoryName.trim()) {
      setError('Category name cannot be empty');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(apiUrl('/api/categories'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: newCategoryName.trim() }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to add category');
      }

      setNewCategoryName('');
      setSuccess(`Category "${data.name}" added successfully!`);
      onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCategory = async (catId, catName) => {
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      const response = await fetch(apiUrl(`/api/categories/${catId}`), {
        method: 'DELETE',
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to delete category');
      }

      setSuccess(`Category "${catName}" deleted successfully.`);
      onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <h1>Stock Categories</h1>
          <p>Group and organize your stock items by category.</p>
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

      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 2fr', gap: '32px', alignItems: 'start' }}>
        {/* Add Category Form */}
        <div className="content-card">
          <h2 className="card-title">Create New Category</h2>
          <form onSubmit={handleAddCategory}>
            <div className="form-group">
              <label htmlFor="cat-name">Category Name</label>
              <input
                type="text"
                id="cat-name"
                className="form-input"
                placeholder="e.g. Office Supplies"
                required
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                disabled={loading}
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
              {loading ? 'Adding Category...' : 'Add Category'}
            </button>
          </form>
        </div>

        {/* Categories List */}
        <div className="content-card">
          <h2 className="card-title">Existing Categories ({categories.length})</h2>
          {categories.length === 0 ? (
            <div className="empty-state">
              <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
              </svg>
              <h3>No categories found</h3>
              <p>Create a category using the form on the left to get started.</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Category Name</th>
                    <th>Linked Products</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((cat) => {
                    const count = getCategoryItemCount(cat.id);
                    return (
                      <tr key={cat.id}>
                        <td style={{ fontWeight: '600' }}>{cat.name}</td>
                        <td>
                          <span className={`badge ${count > 0 ? 'badge-info' : 'badge-warning'}`}>
                            {count} products
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            className="btn btn-secondary btn-icon"
                            style={{ color: 'var(--danger)', borderColor: 'var(--border-color)' }}
                            onClick={() => handleDeleteCategory(cat.id, cat.name)}
                            disabled={loading}
                            title="Delete category"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="3 6 5 6 21 6"></polyline>
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                              <line x1="10" y1="11" x2="10" y2="17"></line>
                              <line x1="14" y1="11" x2="14" y2="17"></line>
                            </svg>
                          </button>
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
    </div>
  );
}

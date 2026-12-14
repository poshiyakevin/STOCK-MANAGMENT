import React, { useState } from 'react';
import { apiUrl } from '../api';

export default function TransactionModal({ item, type, onClose, onSuccess }) {
  const [quantity, setQuantity] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    const qty = parseInt(quantity);
    if (isNaN(qty) || qty <= 0) {
      setError('Please enter a valid quantity greater than 0.');
      return;
    }

    if (type === 'minus' && item.quantity < qty) {
      setError(`Cannot subtract ${qty} items. Only ${item.quantity} items are currently in stock.`);
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(apiUrl(`/api/stock/${item.id}/transaction`), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type,
          quantity: qty,
          notes: notes.trim() || (type === 'plus' ? 'Manual stock addition' : 'Manual stock deduction'),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to process transaction');
      }

      onSuccess(data.item);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>
            {type === 'plus' ? 'Add Stock' : 'Subtract Stock'} - {item.name}
          </h2>
          <button className="modal-close-btn" onClick={onClose} aria-label="Close modal">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && (
              <div className="alert-box danger" style={{ marginBottom: '16px' }}>
                <div className="alert-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10"></circle>
                    <line x1="12" y1="8" x2="12" y2="12"></line>
                    <line x1="12" y1="16" x2="12.01" y2="16"></line>
                  </svg>
                </div>
                <div className="alert-message">
                  <h4>Error Processing Request</h4>
                  <p>{error}</p>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: '16px', marginBottom: '16px', alignItems: 'center', backgroundColor: 'var(--bg-tertiary)', padding: '12px', borderRadius: 'var(--radius-md)' }}>
              <div>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Current Stock</span>
                <strong style={{ fontSize: '1.25rem', color: 'var(--text-primary)' }}>{item.quantity}</strong>
              </div>
              <div style={{ fontSize: '1.25rem', color: 'var(--text-muted)' }}>➔</div>
              <div>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>New Projected Stock</span>
                <strong style={{ fontSize: '1.25rem', color: type === 'plus' ? 'var(--success)' : 'var(--danger)' }}>
                  {isNaN(parseInt(quantity)) ? item.quantity : (type === 'plus' ? item.quantity + parseInt(quantity) : item.quantity - parseInt(quantity))}
                </strong>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="quantity">Quantity to {type === 'plus' ? 'Add' : 'Deduct'}</label>
              <input
                type="number"
                id="quantity"
                className="form-input"
                placeholder="e.g. 10"
                min="1"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                autoFocus
              />
            </div>

            <div className="form-group">
              <label htmlFor="notes">Notes / Reason</label>
              <textarea
                id="notes"
                className="form-input"
                style={{ minHeight: '80px', resize: 'vertical' }}
                placeholder={type === 'plus' ? 'e.g. Supplier delivery, restock' : 'e.g. Customer sale, wastage, damage'}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" className={`btn ${type === 'plus' ? 'btn-primary' : 'btn-danger'}`} disabled={loading}>
              {loading ? 'Processing...' : (type === 'plus' ? 'Confirm Addition' : 'Confirm Deduction')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

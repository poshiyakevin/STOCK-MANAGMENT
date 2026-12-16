import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import {
  dbReady,
  dbRun,
  dbGet,
  dbAll,
  hashPassword,
  verifyPassword,
  createAuthToken,
  verifyAuthToken
} from './database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Ensure database initialization/migration completes before handling API requests
app.use('/api', async (req, res, next) => {
  try {
    await dbReady;
    next();
  } catch (error) {
    res.status(500).json({ error: error.message || 'Database initialization failed' });
  }
});

// Verify Bearer token and attach req.user
async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const decoded = verifyAuthToken(token);

  if (!decoded) {
    return res.status(401).json({ error: 'Authentication required. Please log in again.' });
  }

  try {
    const user = await dbGet('SELECT id, username, role FROM users WHERE id = ?', [decoded.id]);
    if (!user) {
      return res.status(401).json({ error: 'User account not found. Please log in again.' });
    }
    req.user = user;
    next();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

// ==========================================
// AUTHENTICATION ENDPOINTS
// ==========================================

// User Login
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password || username.trim() === '' || password.trim() === '') {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const cleanUsername = username.trim().toLowerCase();

  try {
    const user = await dbGet('SELECT * FROM users WHERE username = ?', [cleanUsername]);
    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const isMatch = verifyPassword(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const userPayload = {
      id: user.id,
      username: user.username,
      role: user.role
    };

    res.json({
      ...userPayload,
      token: createAuthToken(userPayload)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// User Registration (creates a standard staff account with empty isolated data)
app.post('/api/auth/register', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password || username.trim() === '' || password.trim() === '') {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const cleanUsername = username.trim().toLowerCase();
  if (cleanUsername.length < 3) {
    return res.status(400).json({ error: 'Username must be at least 3 characters' });
  }
  if (password.length < 4) {
    return res.status(400).json({ error: 'Password must be at least 4 characters' });
  }

  try {
    const existingUser = await dbGet('SELECT id FROM users WHERE username = ?', [cleanUsername]);
    if (existingUser) {
      return res.status(400).json({ error: 'Username is already taken' });
    }

    const hashedPassword = hashPassword(password);
    const result = await dbRun(
      'INSERT INTO users (username, password, role) VALUES (?, ?, ?)',
      [cleanUsername, hashedPassword, 'staff']
    );

    const userPayload = {
      id: result.id,
      username: cleanUsername,
      role: 'staff'
    };

    res.status(201).json({
      ...userPayload,
      token: createAuthToken(userPayload)
    });
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed')) {
      res.status(400).json({ error: 'Username is already taken' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
});

// Permanently delete the currently authenticated user's account and all their data
app.delete('/api/auth/account', authenticate, async (req, res) => {
  try {
    await dbRun('BEGIN TRANSACTION');
    try {
      await dbRun('DELETE FROM transactions WHERE user_id = ?', [req.user.id]);
      await dbRun('DELETE FROM stock_items WHERE user_id = ?', [req.user.id]);
      await dbRun('DELETE FROM categories WHERE user_id = ?', [req.user.id]);
      const result = await dbRun('DELETE FROM users WHERE id = ?', [req.user.id]);

      if (result.changes === 0) {
        await dbRun('ROLLBACK');
        return res.status(404).json({ error: 'User account not found' });
      }

      await dbRun('COMMIT');
      res.json({ message: 'Account permanently deleted' });
    } catch (txError) {
      await dbRun('ROLLBACK');
      throw txError;
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// CATEGORIES ENDPOINTS (PER-USER)
// ==========================================

// Get categories for the logged-in user
app.get('/api/categories', authenticate, async (req, res) => {
  try {
    const categories = await dbAll(
      'SELECT * FROM categories WHERE user_id = ? ORDER BY name ASC',
      [req.user.id]
    );
    res.json(categories);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add a category for the logged-in user
app.post('/api/categories', authenticate, async (req, res) => {
  const { name } = req.body;
  if (!name || name.trim() === '') {
    return res.status(400).json({ error: 'Category name is required' });
  }
  try {
    const result = await dbRun(
      'INSERT INTO categories (user_id, name) VALUES (?, ?)',
      [req.user.id, name.trim()]
    );
    res.status(201).json({ id: result.id, user_id: req.user.id, name: name.trim() });
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed')) {
      res.status(400).json({ error: 'Category already exists' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
});

// Delete a category belonging to the logged-in user
app.delete('/api/categories/:id', authenticate, async (req, res) => {
  const { id } = req.params;
  const categoryId = parseInt(id);

  if (isNaN(categoryId)) {
    return res.status(400).json({ error: 'Invalid category ID' });
  }

  try {
    const result = await dbRun(
      'DELETE FROM categories WHERE id = ? AND user_id = ?',
      [categoryId, req.user.id]
    );
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Category not found' });
    }
    res.json({ message: 'Category deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// STOCK ITEMS ENDPOINTS (PER-USER)
// ==========================================

// Verify that a category_id belongs to the current user when provided
async function resolveOwnedCategoryId(categoryId, userId) {
  if (!categoryId) return null;
  const cat = await dbGet('SELECT id FROM categories WHERE id = ? AND user_id = ?', [categoryId, userId]);
  return cat ? cat.id : undefined;
}

// Get all stock items with category name for the logged-in user
app.get('/api/stock', authenticate, async (req, res) => {
  try {
    const stock = await dbAll(`
      SELECT s.*, c.name as category_name 
      FROM stock_items s 
      LEFT JOIN categories c ON s.category_id = c.id AND c.user_id = s.user_id
      WHERE s.user_id = ?
      ORDER BY s.name ASC
    `, [req.user.id]);
    res.json(stock);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add new stock item for the logged-in user
app.post('/api/stock', authenticate, async (req, res) => {
  const { name, sku, category_id, quantity, min_stock, price } = req.body;

  if (!name || name.trim() === '') {
    return res.status(400).json({ error: 'Item name is required' });
  }

  const initialQty = quantity !== undefined ? parseInt(quantity) : 0;
  const alertLimit = min_stock !== undefined ? parseInt(min_stock) : 5;
  const itemPrice = price !== undefined ? parseFloat(price) : 0.0;

  try {
    const ownedCategoryId = await resolveOwnedCategoryId(category_id, req.user.id);
    if (ownedCategoryId === undefined) {
      return res.status(400).json({ error: 'Selected category not found' });
    }

    const result = await dbRun(`
      INSERT INTO stock_items (user_id, name, sku, category_id, quantity, min_stock, price)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [
      req.user.id,
      name.trim(),
      sku ? sku.trim() : null,
      ownedCategoryId,
      initialQty,
      alertLimit,
      itemPrice
    ]);

    // Record initial stock transaction if initial stock > 0
    if (initialQty > 0) {
      await dbRun(`
        INSERT INTO transactions (user_id, item_id, type, quantity, remaining_qty, notes)
        VALUES (?, ?, 'plus', ?, ?, 'Initial stock setup')
      `, [req.user.id, result.id, initialQty, initialQty]);
    }

    const newItem = await dbGet(`
      SELECT s.*, c.name as category_name 
      FROM stock_items s 
      LEFT JOIN categories c ON s.category_id = c.id AND c.user_id = s.user_id
      WHERE s.id = ? AND s.user_id = ?
    `, [result.id, req.user.id]);

    res.status(201).json(newItem);
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed')) {
      res.status(400).json({ error: 'SKU must be unique' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
});

// Edit general details of a stock item belonging to the logged-in user
app.put('/api/stock/:id', authenticate, async (req, res) => {
  const { id } = req.params;
  const { name, sku, category_id, min_stock, price } = req.body;

  if (!name || name.trim() === '') {
    return res.status(400).json({ error: 'Item name is required' });
  }

  try {
    const ownedCategoryId = await resolveOwnedCategoryId(category_id, req.user.id);
    if (ownedCategoryId === undefined) {
      return res.status(400).json({ error: 'Selected category not found' });
    }

    const result = await dbRun(`
      UPDATE stock_items 
      SET name = ?, sku = ?, category_id = ?, min_stock = ?, price = ?
      WHERE id = ? AND user_id = ?
    `, [
      name.trim(),
      sku ? sku.trim() : null,
      ownedCategoryId,
      min_stock !== undefined ? parseInt(min_stock) : 5,
      price !== undefined ? parseFloat(price) : 0.0,
      id,
      req.user.id
    ]);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Item not found' });
    }

    const updatedItem = await dbGet(`
      SELECT s.*, c.name as category_name 
      FROM stock_items s 
      LEFT JOIN categories c ON s.category_id = c.id AND c.user_id = s.user_id
      WHERE s.id = ? AND s.user_id = ?
    `, [id, req.user.id]);

    res.json(updatedItem);
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed')) {
      res.status(400).json({ error: 'SKU must be unique' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
});

// Delete stock item belonging to the logged-in user
app.delete('/api/stock/:id', authenticate, async (req, res) => {
  const { id } = req.params;
  try {
    const result = await dbRun(
      'DELETE FROM stock_items WHERE id = ? AND user_id = ?',
      [id, req.user.id]
    );
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Item not found' });
    }
    res.json({ message: 'Stock item deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Post a stock transaction (+ or - stock) for an item belonging to the logged-in user
app.post('/api/stock/:id/transaction', authenticate, async (req, res) => {
  const { id } = req.params;
  const { type, quantity, notes } = req.body;

  if (!type || !['plus', 'minus'].includes(type)) {
    return res.status(400).json({ error: "Transaction type must be 'plus' or 'minus'" });
  }

  const qty = parseInt(quantity);
  if (isNaN(qty) || qty <= 0) {
    return res.status(400).json({ error: 'Quantity must be a positive number greater than 0' });
  }

  try {
    const item = await dbGet(
      'SELECT * FROM stock_items WHERE id = ? AND user_id = ?',
      [id, req.user.id]
    );
    if (!item) {
      return res.status(404).json({ error: 'Stock item not found' });
    }

    let newQuantity = item.quantity;
    if (type === 'plus') {
      newQuantity += qty;
    } else {
      if (item.quantity < qty) {
        return res.status(400).json({
          error: `Insufficient stock. Current stock is ${item.quantity}, but you attempted to remove ${qty}.`
        });
      }
      newQuantity -= qty;
    }

    await dbRun('BEGIN TRANSACTION');
    try {
      await dbRun(
        'UPDATE stock_items SET quantity = ? WHERE id = ? AND user_id = ?',
        [newQuantity, id, req.user.id]
      );
      await dbRun(`
        INSERT INTO transactions (user_id, item_id, type, quantity, remaining_qty, notes)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [
        req.user.id,
        id,
        type,
        qty,
        newQuantity,
        notes ? notes.trim() : `Stock ${type === 'plus' ? 'added' : 'subtracted'}`
      ]);

      await dbRun('COMMIT');
    } catch (txError) {
      await dbRun('ROLLBACK');
      throw txError;
    }

    const updatedItem = await dbGet(`
      SELECT s.*, c.name as category_name 
      FROM stock_items s 
      LEFT JOIN categories c ON s.category_id = c.id AND c.user_id = s.user_id
      WHERE s.id = ? AND s.user_id = ?
    `, [id, req.user.id]);

    res.json({
      message: 'Transaction successfully processed',
      item: updatedItem
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// REPORTS & TRANSACTIONS ENDPOINTS (PER-USER)
// ==========================================

// Get list of all transactions for the logged-in user
app.get('/api/transactions', authenticate, async (req, res) => {
  try {
    const transactions = await dbAll(`
      SELECT t.*, s.name as item_name, s.sku, c.name as category_name
      FROM transactions t
      JOIN stock_items s ON t.item_id = s.id AND s.user_id = t.user_id
      LEFT JOIN categories c ON s.category_id = c.id AND c.user_id = t.user_id
      WHERE t.user_id = ?
      ORDER BY t.created_at DESC
    `, [req.user.id]);
    res.json(transactions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get day-to-day transaction reports for the logged-in user
app.get('/api/reports', authenticate, async (req, res) => {
  try {
    const reports = await dbAll(`
      SELECT 
        date(t.created_at) as date,
        COUNT(t.id) as total_transactions,
        SUM(CASE WHEN t.type = 'plus' THEN t.quantity ELSE 0 END) as total_added,
        SUM(CASE WHEN t.type = 'minus' THEN t.quantity ELSE 0 END) as total_removed
      FROM transactions t
      WHERE t.user_id = ?
      GROUP BY date(t.created_at)
      ORDER BY date DESC
    `, [req.user.id]);
    res.json(reports);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Health check endpoint for hosting providers (e.g. Render)
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Return JSON 404 for unknown API endpoints
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

// Serve built React frontend in production
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Start server
app.listen(PORT, () => {
  console.log(`Backend server is running on http://localhost:${PORT}`);
});

import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { dbRun, dbGet, dbAll, hashPassword, verifyPassword } from './database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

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

    res.json({
      id: user.id,
      username: user.username,
      role: user.role
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// User Registration (creates a standard staff account)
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

    res.status(201).json({
      id: result.id,
      username: cleanUsername,
      role: 'staff'
    });
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed')) {
      res.status(400).json({ error: 'Username is already taken' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
});

// ==========================================
// CATEGORIES ENDPOINTS
// ==========================================

// Get all categories
app.get('/api/categories', async (req, res) => {
  try {
    const categories = await dbAll('SELECT * FROM categories ORDER BY name ASC');
    res.json(categories);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add a category
app.post('/api/categories', async (req, res) => {
  const { name } = req.body;
  if (!name || name.trim() === '') {
    return res.status(400).json({ error: 'Category name is required' });
  }
  try {
    const result = await dbRun('INSERT INTO categories (name) VALUES (?)', [name.trim()]);
    res.status(201).json({ id: result.id, name: name.trim() });
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed')) {
      res.status(400).json({ error: 'Category already exists' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
});

// Delete a category
app.delete('/api/categories/:id', async (req, res) => {
  const { id } = req.params;
  const categoryId = parseInt(id);

  if (isNaN(categoryId)) {
    return res.status(400).json({ error: 'Invalid category ID' });
  }

  try {
    // Delete the category directly. SQLite ON DELETE SET NULL triggers automatically
    // to set category_id = NULL on any stock_items referencing this category.
    const result = await dbRun('DELETE FROM categories WHERE id = ?', [categoryId]);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Category not found' });
    }
    res.json({ message: 'Category deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


// ==========================================
// STOCK ITEMS ENDPOINTS
// ==========================================

// Get all stock items with category name
app.get('/api/stock', async (req, res) => {
  try {
    const stock = await dbAll(`
      SELECT s.*, c.name as category_name 
      FROM stock_items s 
      LEFT JOIN categories c ON s.category_id = c.id
      ORDER BY s.name ASC
    `);
    res.json(stock);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add new stock item
app.post('/api/stock', async (req, res) => {
  const { name, sku, category_id, quantity, min_stock, price } = req.body;

  if (!name || name.trim() === '') {
    return res.status(400).json({ error: 'Item name is required' });
  }

  const initialQty = quantity !== undefined ? parseInt(quantity) : 0;
  const alertLimit = min_stock !== undefined ? parseInt(min_stock) : 5;
  const itemPrice = price !== undefined ? parseFloat(price) : 0.0;

  try {
    const result = await dbRun(`
      INSERT INTO stock_items (name, sku, category_id, quantity, min_stock, price)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [
      name.trim(),
      sku ? sku.trim() : null,
      category_id || null,
      initialQty,
      alertLimit,
      itemPrice
    ]);

    // Record initial stock transaction if initial stock > 0
    if (initialQty > 0) {
      await dbRun(`
        INSERT INTO transactions (item_id, type, quantity, remaining_qty, notes)
        VALUES (?, 'plus', ?, ?, 'Initial stock setup')
      `, [result.id, initialQty, initialQty]);
    }

    const newItem = await dbGet(`
      SELECT s.*, c.name as category_name 
      FROM stock_items s 
      LEFT JOIN categories c ON s.category_id = c.id
      WHERE s.id = ?
    `, [result.id]);

    res.status(201).json(newItem);
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed')) {
      res.status(400).json({ error: 'SKU must be unique' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
});

// Edit general details of a stock item
app.put('/api/stock/:id', async (req, res) => {
  const { id } = req.params;
  const { name, sku, category_id, min_stock, price } = req.body;

  if (!name || name.trim() === '') {
    return res.status(400).json({ error: 'Item name is required' });
  }

  try {
    await dbRun(`
      UPDATE stock_items 
      SET name = ?, sku = ?, category_id = ?, min_stock = ?, price = ?
      WHERE id = ?
    `, [
      name.trim(),
      sku ? sku.trim() : null,
      category_id || null,
      min_stock !== undefined ? parseInt(min_stock) : 5,
      price !== undefined ? parseFloat(price) : 0.0,
      id
    ]);

    const updatedItem = await dbGet(`
      SELECT s.*, c.name as category_name 
      FROM stock_items s 
      LEFT JOIN categories c ON s.category_id = c.id
      WHERE s.id = ?
    `, [id]);

    if (!updatedItem) {
      return res.status(404).json({ error: 'Item not found' });
    }

    res.json(updatedItem);
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed')) {
      res.status(400).json({ error: 'SKU must be unique' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
});

// Delete stock item
app.delete('/api/stock/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await dbRun('DELETE FROM stock_items WHERE id = ?', [id]);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Item not found' });
    }
    res.json({ message: 'Stock item deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Post a stock transaction (+ or - stock)
app.post('/api/stock/:id/transaction', async (req, res) => {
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
    // Get item current state
    const item = await dbGet('SELECT * FROM stock_items WHERE id = ?', [id]);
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

    // Atomic updates: Write to stock table, and insert transaction record.
    await dbRun('BEGIN TRANSACTION');
    try {
      await dbRun('UPDATE stock_items SET quantity = ? WHERE id = ?', [newQuantity, id]);
      await dbRun(`
        INSERT INTO transactions (item_id, type, quantity, remaining_qty, notes)
        VALUES (?, ?, ?, ?, ?)
      `, [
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
      LEFT JOIN categories c ON s.category_id = c.id
      WHERE s.id = ?
    `, [id]);

    res.json({
      message: 'Transaction successfully processed',
      item: updatedItem
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});


// ==========================================
// REPORTS & TRANSACTIONS ENDPOINTS
// ==========================================

// Get list of all transactions
app.get('/api/transactions', async (req, res) => {
  try {
    const transactions = await dbAll(`
      SELECT t.*, s.name as item_name, s.sku, c.name as category_name
      FROM transactions t
      JOIN stock_items s ON t.item_id = s.id
      LEFT JOIN categories c ON s.category_id = c.id
      ORDER BY t.created_at DESC
    `);
    res.json(transactions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get day-to-day transaction reports
app.get('/api/reports', async (req, res) => {
  try {
    // Return summary of transactions grouped by date
    const reports = await dbAll(`
      SELECT 
        date(t.created_at) as date,
        COUNT(t.id) as total_transactions,
        SUM(CASE WHEN t.type = 'plus' THEN t.quantity ELSE 0 END) as total_added,
        SUM(CASE WHEN t.type = 'minus' THEN t.quantity ELSE 0 END) as total_removed
      FROM transactions t
      GROUP BY date(t.created_at)
      ORDER BY date DESC
    `);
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

import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);

// Cryptographic Password Hashing Utility using pbkdf2
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, storedPassword) {
  if (!storedPassword || !storedPassword.includes(':')) return false;
  const [salt, originalHash] = storedPassword.split(':');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return hash === originalHash;
}
const __dirname = path.dirname(__filename);

const dbPath = process.env.DB_PATH || path.join(__dirname, 'data', 'inventory.db');
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening SQLite database:', err.message);
  } else {
    console.log('Connected to SQLite database at:', dbPath);
    initializeDatabase();
  }
});

// Convert sqlite callback methods to promises for clean async/await
export const dbRun = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });
};

export const dbGet = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

export const dbAll = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

async function initializeDatabase() {
  try {
    // Enable Foreign Keys
    await dbRun('PRAGMA foreign_keys = ON;');

    // Users Table
    await dbRun(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role TEXT DEFAULT 'admin'
      )
    `);

    // Seed default user if not exists
    const userCheck = await dbGet("SELECT * FROM users WHERE username = 'kevin'");
    if (!userCheck) {
      const hashedPassword = hashPassword('12345');
      await dbRun("INSERT INTO users (username, password, role) VALUES ('kevin', ?, 'admin')", [hashedPassword]);
      console.log('Seeded default user (kevin / 12345).');

      // Clean up previous default users
      await dbRun("DELETE FROM users WHERE username IN ('admin', 'kevinposhiya', 'kevin poshiya')");
    }

    // Categories Table
    await dbRun(`
      CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL
      )
    `);

    // Stock Items Table
    await dbRun(`
      CREATE TABLE IF NOT EXISTS stock_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        sku TEXT UNIQUE,
        category_id INTEGER,
        quantity INTEGER DEFAULT 0,
        min_stock INTEGER DEFAULT 5,
        price REAL DEFAULT 0.0,
        FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE SET NULL
      )
    `);

    // Transactions Table
    await dbRun(`
      CREATE TABLE IF NOT EXISTS transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        item_id INTEGER,
        type TEXT CHECK(type IN ('plus', 'minus')) NOT NULL,
        quantity INTEGER NOT NULL,
        remaining_qty INTEGER DEFAULT 0,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (item_id) REFERENCES stock_items (id) ON DELETE CASCADE
      )
    `);

    // Migration check: add remaining_qty column to existing database if missing
    try {
      await dbRun('ALTER TABLE transactions ADD COLUMN remaining_qty INTEGER DEFAULT 0');
      console.log('Added remaining_qty column to transactions table.');
    } catch (e) {
      // Column already exists or table is new, safe to ignore
    }

    // Seed default categories if empty
    const catCheck = await dbGet('SELECT COUNT(*) as count FROM categories');
    if (catCheck.count === 0) {
      await dbRun("INSERT INTO categories (name) VALUES ('Electronics')");
      await dbRun("INSERT INTO categories (name) VALUES ('Clothing')");
      await dbRun("INSERT INTO categories (name) VALUES ('Groceries')");
      await dbRun("INSERT INTO categories (name) VALUES ('Stationery')");
      console.log('Seeded default categories.');
    }

    // Seed default items if empty
    const itemCheck = await dbGet('SELECT COUNT(*) as count FROM stock_items');
    if (itemCheck.count === 0) {
      const electronics = await dbGet("SELECT id FROM categories WHERE name = 'Electronics'");
      const clothing = await dbGet("SELECT id FROM categories WHERE name = 'Clothing'");

      if (electronics) {
        await dbRun(`
          INSERT INTO stock_items (name, sku, category_id, quantity, min_stock, price) 
          VALUES ('Wireless Mouse', 'MOU-001', ?, 15, 5, 25.99)
        `, [electronics.id]);
        await dbRun(`
          INSERT INTO stock_items (name, sku, category_id, quantity, min_stock, price) 
          VALUES ('Bluetooth Keyboard', 'KEY-002', ?, 8, 3, 49.99)
        `, [electronics.id]);
      }

      if (clothing) {
        await dbRun(`
          INSERT INTO stock_items (name, sku, category_id, quantity, min_stock, price) 
          VALUES ('Cotton T-Shirt', 'TSH-001', ?, 45, 10, 15.99)
        `, [clothing.id]);
      }
      console.log('Seeded default stock items.');
    }

    console.log('Database initialization completed successfully.');
  } catch (error) {
    console.error('Error during database initialization:', error);
  }
}

export default db;

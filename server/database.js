import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

const dbPath = process.env.DB_PATH || path.join(__dirname, 'data', 'inventory.db');
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// Persistent HMAC secret for signing auth tokens
function getAuthSecret() {
  if (process.env.AUTH_SECRET) {
    return process.env.AUTH_SECRET;
  }
  const secretPath = path.join(dbDir, '.auth_secret');
  if (fs.existsSync(secretPath)) {
    const existing = fs.readFileSync(secretPath, 'utf8').trim();
    if (existing) return existing;
  }
  const generated = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(secretPath, generated, { mode: 0o600 });
  return generated;
}

const AUTH_SECRET = getAuthSecret();

export function createAuthToken(user) {
  const payload = Buffer.from(
    JSON.stringify({
      id: user.id,
      username: user.username,
      role: user.role,
      iat: Date.now()
    })
  ).toString('base64url');
  const signature = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

export function verifyAuthToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  const expectedSig = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!decoded || typeof decoded.id !== 'number') return null;
    return decoded;
  } catch {
    return null;
  }
}

let resolveDbReady;
let rejectDbReady;
export const dbReady = new Promise((resolve, reject) => {
  resolveDbReady = resolve;
  rejectDbReady = reject;
});

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening SQLite database:', err.message);
    rejectDbReady(err);
  } else {
    console.log('Connected to SQLite database at:', dbPath);
    initializeDatabase().then(resolveDbReady).catch(rejectDbReady);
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

    // Seed default admin user if not exists
    let adminUser = await dbGet("SELECT * FROM users WHERE username = 'kevin'");
    if (!adminUser) {
      const hashedPassword = hashPassword('12345');
      const inserted = await dbRun("INSERT INTO users (username, password, role) VALUES ('kevin', ?, 'admin')", [hashedPassword]);
      console.log('Seeded default user (kevin / 12345).');

      // Clean up previous default users
      await dbRun("DELETE FROM users WHERE username IN ('admin', 'kevinposhiya', 'kevin poshiya')");
      adminUser = { id: inserted.id, username: 'kevin', role: 'admin' };
    }

    // Check if existing inventory tables need migration to per-user ownership
    const catCols = await dbAll('PRAGMA table_info(categories)');
    const needsUserMigration = catCols.length > 0 && !catCols.some((c) => c.name === 'user_id');

    if (needsUserMigration) {
      console.log('Migrating inventory tables to per-user ownership...');
      await dbRun('PRAGMA foreign_keys = OFF;');
      await dbRun('BEGIN TRANSACTION;');
      try {
        await dbRun(`
          CREATE TABLE categories_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            UNIQUE(user_id, name),
            FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
          )
        `);
        await dbRun('INSERT INTO categories_new (id, user_id, name) SELECT id, ?, name FROM categories', [adminUser.id]);
        await dbRun('DROP TABLE categories');
        await dbRun('ALTER TABLE categories_new RENAME TO categories');

        await dbRun(`
          CREATE TABLE stock_items_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            sku TEXT,
            category_id INTEGER,
            quantity INTEGER DEFAULT 0,
            min_stock INTEGER DEFAULT 5,
            price REAL DEFAULT 0.0,
            UNIQUE(user_id, sku),
            FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
            FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE SET NULL
          )
        `);
        await dbRun(
          'INSERT INTO stock_items_new (id, user_id, name, sku, category_id, quantity, min_stock, price) SELECT id, ?, name, sku, category_id, quantity, min_stock, price FROM stock_items',
          [adminUser.id]
        );
        await dbRun('DROP TABLE stock_items');
        await dbRun('ALTER TABLE stock_items_new RENAME TO stock_items');

        await dbRun(`
          CREATE TABLE transactions_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            item_id INTEGER,
            type TEXT CHECK(type IN ('plus', 'minus')) NOT NULL,
            quantity INTEGER NOT NULL,
            remaining_qty INTEGER DEFAULT 0,
            notes TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
            FOREIGN KEY (item_id) REFERENCES stock_items (id) ON DELETE CASCADE
          )
        `);
        await dbRun(
          'INSERT INTO transactions_new (id, user_id, item_id, type, quantity, remaining_qty, notes, created_at) SELECT id, ?, item_id, type, quantity, remaining_qty, notes, created_at FROM transactions',
          [adminUser.id]
        );
        await dbRun('DROP TABLE transactions');
        await dbRun('ALTER TABLE transactions_new RENAME TO transactions');

        await dbRun('COMMIT;');
        console.log('Per-user inventory migration completed.');
      } catch (migrationErr) {
        await dbRun('ROLLBACK;');
        throw migrationErr;
      } finally {
        await dbRun('PRAGMA foreign_keys = ON;');
      }
    } else {
      // Categories Table (per-user unique name)
      await dbRun(`
        CREATE TABLE IF NOT EXISTS categories (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          UNIQUE(user_id, name),
          FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
        )
      `);

      // Stock Items Table (per-user unique SKU)
      await dbRun(`
        CREATE TABLE IF NOT EXISTS stock_items (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          sku TEXT,
          category_id INTEGER,
          quantity INTEGER DEFAULT 0,
          min_stock INTEGER DEFAULT 5,
          price REAL DEFAULT 0.0,
          UNIQUE(user_id, sku),
          FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
          FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE SET NULL
        )
      `);

      // Transactions Table
      await dbRun(`
        CREATE TABLE IF NOT EXISTS transactions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          item_id INTEGER,
          type TEXT CHECK(type IN ('plus', 'minus')) NOT NULL,
          quantity INTEGER NOT NULL,
          remaining_qty INTEGER DEFAULT 0,
          notes TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
          FOREIGN KEY (item_id) REFERENCES stock_items (id) ON DELETE CASCADE
        )
      `);
    }

    // Seed default categories for admin if database has no categories yet
    const catCheck = await dbGet('SELECT COUNT(*) as count FROM categories');
    if (catCheck.count === 0) {
      await dbRun("INSERT INTO categories (user_id, name) VALUES (?, 'Electronics')", [adminUser.id]);
      await dbRun("INSERT INTO categories (user_id, name) VALUES (?, 'Clothing')", [adminUser.id]);
      await dbRun("INSERT INTO categories (user_id, name) VALUES (?, 'Groceries')", [adminUser.id]);
      await dbRun("INSERT INTO categories (user_id, name) VALUES (?, 'Stationery')", [adminUser.id]);
      console.log('Seeded default categories.');
    }

    // Seed default items for admin if database has no items yet
    const itemCheck = await dbGet('SELECT COUNT(*) as count FROM stock_items');
    if (itemCheck.count === 0) {
      const electronics = await dbGet("SELECT id FROM categories WHERE user_id = ? AND name = 'Electronics'", [adminUser.id]);
      const clothing = await dbGet("SELECT id FROM categories WHERE user_id = ? AND name = 'Clothing'", [adminUser.id]);

      if (electronics) {
        await dbRun(
          "INSERT INTO stock_items (user_id, name, sku, category_id, quantity, min_stock, price) VALUES (?, 'Wireless Mouse', 'MOU-001', ?, 15, 5, 25.99)",
          [adminUser.id, electronics.id]
        );
        await dbRun(
          "INSERT INTO stock_items (user_id, name, sku, category_id, quantity, min_stock, price) VALUES (?, 'Bluetooth Keyboard', 'KEY-002', ?, 8, 3, 49.99)",
          [adminUser.id, electronics.id]
        );
      }

      if (clothing) {
        await dbRun(
          "INSERT INTO stock_items (user_id, name, sku, category_id, quantity, min_stock, price) VALUES (?, 'Cotton T-Shirt', 'TSH-001', ?, 45, 10, 15.99)",
          [adminUser.id, clothing.id]
        );
      }
      console.log('Seeded default stock items.');
    }

    console.log('Database initialization completed successfully.');
  } catch (error) {
    console.error('Error during database initialization:', error);
    throw error;
  }
}

export default db;

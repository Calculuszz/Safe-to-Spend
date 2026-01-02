// lib/db/sqlite.ts
import Database from "better-sqlite3";
import fs from "fs";
import path from "path";

const dataDir = path.join(process.cwd(), "data");
const dbPath = path.join(dataDir, "app.db");

function ensureDir() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
}

let _db: Database.Database | null = null;

export function db() {
  if (_db) return _db;
  ensureDir();
  _db = new Database(dbPath);
  _db.pragma("journal_mode = WAL");
  migrate(_db);
  return _db;
}

function migrate(d: Database.Database) {
  d.exec(`
    CREATE TABLE IF NOT EXISTS profiles (
      user_id TEXT PRIMARY KEY,
      monthly_income INTEGER NOT NULL DEFAULT 0,
      fixed_expenses INTEGER NOT NULL DEFAULT 0,
      savings_goal_monthly INTEGER NOT NULL DEFAULT 0,
      payday_day INTEGER NOT NULL DEFAULT 30,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      amount INTEGER NOT NULL,
      category TEXT NOT NULL,
      note TEXT,
      spent_at TEXT NOT NULL, -- 'YYYY-MM-DD'
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY(user_id) REFERENCES profiles(user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_tx_user_spentat ON transactions(user_id, spent_at);
  `);
}

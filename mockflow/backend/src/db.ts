import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DB_PATH = path.join(__dirname, '..', 'mockflow.db');

let db: Database.Database;

export function getDb(): Database.Database {
  if (!db) {
    try {
      db = new Database(DB_PATH);
    } catch (err: unknown) {
      const sqliteErr = err as { code?: string };
      // Handle orphaned WAL/SHM files from unclean shutdown (kill -9 etc.)
      if (sqliteErr.code === 'SQLITE_IOERR_SHORT_READ' || sqliteErr.code === 'SQLITE_CORRUPT') {
        console.warn('[db] Detected corrupt WAL/SHM files, cleaning up and retrying...');
        fs.rmSync(DB_PATH + '-shm', { force: true });
        fs.rmSync(DB_PATH + '-wal', { force: true });
        db = new Database(DB_PATH);
      } else {
        throw err;
      }
    }
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initializeSchema();
  }
  return db;
}

function initializeSchema() {
  const database = db;

  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      hashed_password TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS device_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT UNIQUE NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id),
      name TEXT NOT NULL DEFAULT 'Unknown Device',
      pairing_token TEXT UNIQUE NOT NULL,
      is_online INTEGER NOT NULL DEFAULT 0,
      last_seen TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS request_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT,
      user_id INTEGER,
      method TEXT NOT NULL,
      url TEXT NOT NULL,
      path TEXT NOT NULL DEFAULT '',
      request_headers TEXT NOT NULL DEFAULT '{}',
      request_body TEXT,
      response_status INTEGER,
      response_headers TEXT NOT NULL DEFAULT '{}',
      response_body TEXT,
      duration_ms INTEGER,
      is_mocked INTEGER NOT NULL DEFAULT 0,
      mock_id INTEGER,
      dns_ms INTEGER,
      connect_ms INTEGER,
      ttfb_ms INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS mock_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      name TEXT NOT NULL,
      url_pattern TEXT NOT NULL,
      match_type TEXT NOT NULL DEFAULT 'exact',
      method TEXT,
      is_active INTEGER NOT NULL DEFAULT 0,
      active_version_id INTEGER,
      delay_ms INTEGER NOT NULL DEFAULT 0,
      condition_field_type TEXT,
      condition_field_key TEXT,
      condition_field_value TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS mock_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rule_id INTEGER NOT NULL REFERENCES mock_rules(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id),
      name TEXT NOT NULL,
      response_status INTEGER NOT NULL DEFAULT 200,
      response_headers TEXT NOT NULL DEFAULT '{"Content-Type":"application/json"}',
      response_body TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_settings (
      user_id INTEGER PRIMARY KEY REFERENCES users(id),
      exclusion_domains TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

export default getDb;

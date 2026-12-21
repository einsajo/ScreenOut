import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

/** DDL mirrors docs/ARCHITECTURE.md §9 — update both together. */
const DDL = `
CREATE TABLE IF NOT EXISTS news_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  category      TEXT NOT NULL CHECK (category IN ('tech','sport','world','science')),
  title         TEXT NOT NULL,
  summary       TEXT NOT NULL,
  source_name   TEXT NOT NULL,
  url           TEXT NOT NULL UNIQUE,
  published_at  TEXT NOT NULL,
  fetched_at    TEXT NOT NULL,
  is_safe       INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS calls (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  call_sid          TEXT UNIQUE,
  session_id        TEXT NOT NULL,
  phone_hash        TEXT NOT NULL,
  phone_tail        TEXT NOT NULL,
  direction         TEXT NOT NULL CHECK (direction IN ('outbound','inbound')),
  trigger_id        TEXT,
  character_id      TEXT NOT NULL,
  news_item_id      INTEGER REFERENCES news_items(id),
  status            TEXT NOT NULL,
  started_at        TEXT,
  ended_at          TEXT,
  duration_sec      INTEGER,
  physical_reset_hit INTEGER NOT NULL DEFAULT 0,
  news_woven_hit     INTEGER NOT NULL DEFAULT 0,
  far_field_hit      INTEGER NOT NULL DEFAULT 0,
  user_snoozed      INTEGER NOT NULL DEFAULT 0,
  transcript_json   TEXT,
  reveal_summary    TEXT,
  created_at        TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_calls_phone_hash ON calls(phone_hash);
CREATE INDEX IF NOT EXISTS idx_calls_created    ON calls(created_at);

CREATE TABLE IF NOT EXISTS caller_memory (
  phone_hash   TEXT NOT NULL,
  character_id TEXT NOT NULL,
  last_call_at TEXT NOT NULL,
  memory_note  TEXT NOT NULL,
  call_count   INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (phone_hash, character_id)
);
`;

export type AppDatabase = Database.Database;

export function openDatabase(path: string): AppDatabase {
  mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma('journal_mode = WAL');
  db.exec(DDL);
  return db;
}

import type { AppDatabase } from './schema.js';
import type { CharacterId, NewsCategory, TriggerId } from '../characters/types.js';
import type { RawNewsItem } from '../news/filter.js';

export type CallStatus =
  | 'countdown'
  | 'ringing'
  | 'connected'
  | 'in_progress'
  | 'completed'
  | 'no_answer'
  | 'failed'
  | 'snoozed'
  | 'no_response';

export interface CallRow {
  id: number;
  call_sid: string | null;
  session_id: string;
  phone_hash: string;
  phone_tail: string;
  direction: 'outbound' | 'inbound';
  trigger_id: string | null;
  character_id: CharacterId;
  news_item_id: number | null;
  status: CallStatus;
  started_at: string | null;
  ended_at: string | null;
  duration_sec: number | null;
  physical_reset_hit: number;
  news_woven_hit: number;
  far_field_hit: number;
  user_snoozed: number;
  transcript_json: string | null;
  reveal_summary: string | null;
  created_at: string;
}

// --- news items ---

/** Insert-ignore by URL (dedupe per ARCHITECTURE §8). Returns rows inserted. */
export function storeNewsItems(db: AppDatabase, items: RawNewsItem[]): number {
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO news_items (category, title, summary, source_name, url, published_at, fetched_at, is_safe)
     VALUES (@category, @title, @summary, @sourceName, @url, @publishedAt, @fetchedAt, 1)`,
  );
  let inserted = 0;
  const now = new Date().toISOString();
  for (const item of items) {
    inserted += stmt.run({ ...item, fetchedAt: now }).changes;
  }
  return inserted;
}

export interface NewsItemRow {
  id: number;
  category: NewsCategory;
  title: string;
  summary: string;
  source_name: string;
  url: string;
  published_at: string;
}

/** Latest safe item in one of the persona's lens categories. */
export function pickNewsItem(db: AppDatabase, categories: readonly NewsCategory[]): NewsItemRow | null {
  const placeholders = categories.map(() => '?').join(',');
  return (
    (db
      .prepare(
        `SELECT id, category, title, summary, source_name, url, published_at
         FROM news_items WHERE is_safe = 1 AND category IN (${placeholders})
         ORDER BY published_at DESC LIMIT 1`,
      )
      .get(...categories) as NewsItemRow | undefined) ?? null
  );
}

// --- calls ---

export function insertCall(
  db: AppDatabase,
  call: {
    sessionId: string;
    phoneHash: string;
    phoneTail: string;
    direction: 'outbound' | 'inbound';
    triggerId: TriggerId | null;
    characterId: CharacterId;
    newsItemId: number | null;
    status: CallStatus;
  },
): number {
  const result = db
    .prepare(
      `INSERT INTO calls (session_id, phone_hash, phone_tail, direction, trigger_id, character_id, news_item_id, status)
       VALUES (@sessionId, @phoneHash, @phoneTail, @direction, @triggerId, @characterId, @newsItemId, @status)`,
    )
    .run(call);
  return Number(result.lastInsertRowid);
}

export function updateCallStatus(
  db: AppDatabase,
  sessionId: string,
  status: CallStatus,
  extra: { callSid?: string; startedAt?: string } = {},
): void {
  db.prepare(
    `UPDATE calls SET status = @status,
       call_sid = COALESCE(@callSid, call_sid),
       started_at = COALESCE(@startedAt, started_at)
     WHERE session_id = @sessionId`,
  ).run({ sessionId, status, callSid: extra.callSid ?? null, startedAt: extra.startedAt ?? null });
}

export function completeCall(
  db: AppDatabase,
  sessionId: string,
  outcome: {
    status: CallStatus;
    durationSec: number | null;
    physicalReset: boolean;
    newsWoven: boolean;
    farField: boolean;
    userSnoozed: boolean;
    transcriptJson: string;
    revealSummary: string;
  },
): void {
  db.prepare(
    `UPDATE calls SET status = @status, ended_at = datetime('now'), duration_sec = @durationSec,
       physical_reset_hit = @physicalReset, news_woven_hit = @newsWoven, far_field_hit = @farField,
       user_snoozed = @userSnoozed, transcript_json = @transcriptJson, reveal_summary = @revealSummary
     WHERE session_id = @sessionId`,
  ).run({
    sessionId,
    status: outcome.status,
    durationSec: outcome.durationSec,
    physicalReset: outcome.physicalReset ? 1 : 0,
    newsWoven: outcome.newsWoven ? 1 : 0,
    farField: outcome.farField ? 1 : 0,
    userSnoozed: outcome.userSnoozed ? 1 : 0,
    transcriptJson: outcome.transcriptJson,
    revealSummary: outcome.revealSummary,
  });
}

export function listRecentCalls(db: AppDatabase, limit = 10): CallRow[] {
  return db
    .prepare(`SELECT * FROM calls ORDER BY created_at DESC LIMIT ?`)
    .all(limit) as CallRow[];
}

/** Cumulative off-screen time today = sum of completed-call durations (UTC day). */
export function todayOffscreenSeconds(db: AppDatabase, phoneHash: string): number {
  const row = db
    .prepare(
      `SELECT COALESCE(SUM(duration_sec), 0) AS total FROM calls
       WHERE phone_hash = ? AND status = 'completed' AND date(created_at) = date('now')`,
    )
    .get(phoneHash) as { total: number };
  return row.total;
}

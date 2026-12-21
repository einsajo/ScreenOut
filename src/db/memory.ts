import type { AppDatabase } from './schema.js';
import type { CharacterId } from '../characters/types.js';

export interface CallerMemoryRow {
  phone_hash: string;
  character_id: CharacterId;
  last_call_at: string;
  memory_note: string;
  call_count: number;
}

/** Cross-call memory lookup (SPEC FR-20). Keyed by salted hash only. */
export function getMemory(db: AppDatabase, phoneHash: string, characterId: CharacterId): CallerMemoryRow | null {
  return (
    (db
      .prepare(`SELECT * FROM caller_memory WHERE phone_hash = ? AND character_id = ?`)
      .get(phoneHash, characterId) as CallerMemoryRow | undefined) ?? null
  );
}

/**
 * Stores/updates the 1–2 sentence memory note. The note must never contain
 * the caller's name, number, or identifying facts — enforced at extraction
 * time (src/llm/dossier.ts).
 */
export function upsertMemory(db: AppDatabase, phoneHash: string, characterId: CharacterId, memoryNote: string): void {
  db.prepare(
    `INSERT INTO caller_memory (phone_hash, character_id, last_call_at, memory_note, call_count)
     VALUES (@phoneHash, @characterId, datetime('now'), @memoryNote, 1)
     ON CONFLICT (phone_hash, character_id)
     DO UPDATE SET last_call_at = datetime('now'),
                   memory_note = CASE WHEN @memoryNote = '' THEN caller_memory.memory_note ELSE @memoryNote END,
                   call_count = caller_memory.call_count + 1`,
  ).run({ phoneHash, characterId, memoryNote });
}

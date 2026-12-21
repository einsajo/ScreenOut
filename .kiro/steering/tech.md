---
inclusion: always
---

# Tech Stack & Conventions

## Stack

- Node.js 22+ / TypeScript (strict, ESM, NodeNext — relative imports end in `.js`)
- Express 4 + `ws` (single process; HTTP webhooks + two WS endpoints)
- SQLite via `better-sqlite3` (no external DB)
- Twilio ConversationRelay (`<Connect><ConversationRelay>`) + Twilio Node SDK
- Google Gemini via `@google/genai` (model id from `GEMINI_MODEL` env;
  default `gemini-3.5-flash-lite` — confirm id + minimal-thinking flag
  against current SDK during M1)
- RSS via `fast-xml-parser`; dashboard is zero-build vanilla HTML/CSS/JS in `public/`

## Commands

- `npm run dev` — tsx watch dev server
- `npm run typecheck` / `npm run build` / `npm start`
- No test framework yet; acceptance criteria live in `docs/SPEC.md` §8
  (AC-1..AC-10) and are run manually per milestone exit criteria.

## Hard technical invariants

- `speechTimeout >= turnMinSilence + 300ms` in every ConversationRelay config
  (defaults 400/2000; physical mode 1600/2000).
- All ConversationRelay attributes live only in `src/twilio/twiml.ts` — schema
  drift is a one-file fix.
- Explicit `<Failover><Language code="en-US"/></Failover>` in TwiML (avoids
  error 64101). Error codes: ignore 64112; 64111/64114 → failover with
  handoffData; final `<Say>` fallback.
- `X-Twilio-Signature` on all Twilio HTTP webhooks; relay WS handshake
  requires a single-use HMAC token from `/twilio/voice`.
- Raw phone numbers: in-memory only, never logged/stored/rendered. Store
  SHA-256(salt + E.164) + last-2-digit tail (`•••42`).
- Dossier extraction (second Gemini JSON call) runs strictly post-hangup —
  never on the live turn path.

## Conventions

- Secrets only in `.env` (gitignored); commit `.env.example` changes in lockstep.
- Milestone-gated TODOs: `TODO(M1)..TODO(M5)` reference `docs/MILESTONES.md`.
- Docs and code change in the same commit when behavior changes; SPEC.md is
  the behavior authority, ARCHITECTURE.md §9 owns the schema DDL.
- Dashboard design tokens live in `docs/DESIGN.md` §1; `public/styles.css`
  mirrors them exactly.

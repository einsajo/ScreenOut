# ScreenOut — Architecture

Single-process Node.js service. Twilio owns telephony; the service owns
conversation state, pacing, news, memory, and the dashboard feed.

> Parameter and attribute names below follow the Twilio ConversationRelay
> contract as specified in the project brief. Voice IDs and any GA-era
> attribute changes must be re-verified against Twilio Console and the current
> ConversationRelay docs during Milestone 1.

## 1. System Overview

```mermaid
flowchart LR
    subgraph Client["Browser (judges, zero-install)"]
        UI[Pure-black dashboard<br/>public/]
    end

    subgraph Service["Node 22 + TypeScript service"]
        HTTP[Express HTTP<br/>webhooks · API · static]
        RELAYWS[Relay WS handler<br/>/ws/relay]
        DASHWS[Dashboard WS<br/>/ws/dashboard]
        FLOW[RelaySession<br/>pacing · exit arc · memory]
        NEWS[News poller<br/>30-min interval]
        LLM[Gemini client<br/>streaming + dossier JSON]
        DB[(SQLite<br/>better-sqlite3)]
    end

    TW[Twilio Voice<br/>PSTN in/out]
    CR[ConversationRelay<br/>STT · TTS · turn detection]
    RSS[Public RSS feeds]

    UI <-->|HTTPS API| HTTP
    UI <-->|WSS /ws/dashboard| DASHWS
    TW <-->|signed webhook POST /twilio/voice| HTTP
    TW <--> CR
    CR <-->|WSS /ws/relay| RELAYWS
    RELAYWS <--> FLOW
    FLOW <--> LLM
    FLOW <--> DB
    NEWS --> RSS
    NEWS --> DB
    DASHWS <--> FLOW
```

## 2. Call Setup Flow

1. `POST /api/trigger { phone, triggerId }` → validate E.164 + rate limits →
   create `sessionId`, pick `newsItemId` (category = persona lens), start a
   15s server timer, push `countdown` events to the dashboard.
2. Timer fires → `client.calls.create({ to, url: /twilio/voice?session=… })`.
   The session query param is a single-use signed token; the voice webhook
   resolves it to the full session (trigger, character, news item, memory).
3. `/twilio/voice` answers with TwiML:

```xml
<Response>
  <Connect>
    <ConversationRelay url="wss://{host}/ws/relay" language="en-US"
        ttsProvider="{personaProvider}" voice="{personaVoice}"
        turnDetection="true" turnMinSilence="400" speechTimeout="2000"
        eotThreshold="0.8" includeInPrompt="turnState"
        hints="{personaEraHints}">
      <Parameter name="sessionId" value="…"/>
      <Parameter name="triggerId" value="…"/>
      <Parameter name="newsItemId" value="…"/>
      <Failover><Language code="en-US" /></Failover>
    </ConversationRelay>
  </Connect>
</Response>
```

Naming `en-US` explicitly in `<Failover>` avoids error `64101` on unsupported
defaults. Subscribe to `events="config-updated"` so dynamic pacing changes are
acknowledged.

## 3. ConversationRelay Message Lifecycle

```mermaid
sequenceDiagram
    participant T as Twilio/ConversationRelay
    participant S as RelaySession (server)
    participant G as Gemini
    participant D as Dashboard WS

    T->>S: setup (callSid, customParameters)
    S->>DB: load character, news item, caller memory
    S->>T: play intro sting (preemptible)
    S->>G: system prompt + memory + news → stream cold open
    loop token stream
        G-->>S: token
        S->>T: { type:"text", token, last:false }
        S->>D: audio-activity pulse
    end
    S->>T: { type:"text", token:"", last:true }
    S->>S: arm 7s initial-silence guard + elapsed-call clock

    loop conversation turns
        T->>S: prompt (utterance, turnState)
        alt persona asked user to walk/inspect
            S->>T: config { turnMinSilence:1600, speechTimeout:2000 }
        end
        S->>G: history + utterance → stream reply
        G-->>S: tokens → relayed as text frames
        S->>T: config { turnMinSilence:400, speechTimeout:2000 } (restore)
    end

    T->>S: interrupt (utteranceUntilInterrupt)
    S->>S: truncate last assistant message in history

    T->>S: dtmf { digit:"1" }
    S->>T: in-character snooze line → end (handoffData)

    Note over S: at ~65s inject hidden "WRAP UP SOON" cue<br/>at ~105s inject "EXIT NOW"
    S->>T: play exit sting
    S->>T: end { handoffData: session JSON }
    T->>S: session ends
    S->>G: post-call dossier extraction (structured JSON, off the live path)
    S->>D: reveal event (dossier payload)
```

Outbound message types used: `text` (token streaming), `play` (stings),
`config` (dynamic pacing), `end` (with `handoffData`).
Inbound: `setup`, `prompt`, `interrupt`, `dtmf`, `error`, `config-updated`.

## 4. Dynamic Turn Pacing State Machine

ConversationRelay's defaults are tuned for desk talk. A persona that sends the
user walking to a window needs longer silence tolerance — footsteps and room
tone must not read as end-of-turn, and walking pauses must not trigger
barge-in.

```mermaid
stateDiagram-v2
    [*] --> DESK: setup
    DESK: DESK<br/>turnMinSilence 400ms<br/>speechTimeout 2000ms
    PHYSICAL: PHYSICAL<br/>turnMinSilence 1600ms<br/>speechTimeout 2000ms
    DESK --> PHYSICAL: assistant turn contains a physical directive<br/>(walk to window / inspect object / pace)
    PHYSICAL --> DESK: next caller prompt received<br/>(user responded)
    PHYSICAL --> PHYSICAL: silence persists (no nudge; guard only fires pre-first-speech)
```

Invariants:

- `speechTimeout ≥ turnMinSilence + 300ms` always. The two config pairs above
  satisfy this (2000 ≥ 400+300; 2000 ≥ 1600+300).
- Config changes are sent *before* the persona's directive finishes streaming,
  so the widened window is active when the user starts moving.
- Every `config` send is awaited against `config-updated`; on failure the
  session continues on defaults (degraded, never broken).

## 5. Initial-Silence Guard

ConversationRelay's `speechTimeout` only starts counting *after the caller has
spoken once*. A silent pickup would dead-air forever, so the server runs its
own guard:

```
opening line finishes → arm 7s timer
  caller speaks (any prompt) → disarm permanently
  7s fires → inject hidden cue → persona nudges in-world ("Hello? Still on the line?") → re-arm 8s
  second fire (~15s) → final in-world line → end call, status no_response
```

## 6. Exit Arc

Server-side elapsed clock, independent of turn count:

| t (s) | Action |
|---|---|
| 65 | Hidden system cue appended to next LLM turn: `[WRAP UP SOON — deliver exit twist within 2 turns]` |
| 105 | Hard cue: `[EXIT NOW — one urgent goodbye line, then end]` |
| after exit line | Play exit sting → `end` with `handoffData` |
| 120 | Force-terminate via REST (`calls(sid).update(status=completed)`) if still up |

`handoffData` carries `{ sessionId, triggerId, newsItemId, durationSec }` so
any failover re-entry or status callback can rehydrate the session.

## 7. TTS/STT Failover

- `<Failover><Language code="en-US" /></Failover>` declares the fallback
  language explicitly (prevents `64101`).
- `error` events are triaged by code:
  - `64111`, `64114` (TTS failures) → re-`end` the session with
    `handoffData`; the voice webhook's failover path re-enters with a backup
    TTS provider, and ultimately a plain `<Say>` fallback line
    (in-character, brief) before a clean hangup.
  - `64112` (`input_timeout_exceeded`) → ignored; the server's own silence
    guard owns this behavior.
- Failover never changes persona: `handoffData` rehydrates character, history
  tail, news item, and elapsed clock.

## 8. News Pipeline

```mermaid
flowchart LR
    CRON[30-min interval] --> FETCH[Fetch feeds<br/>5s timeout each, parallel]
    FETCH --> PARSE[XML parse<br/>fast-xml-parser]
    PARSE --> SAN[Sanitize<br/>strip HTML/scripts, length caps]
    SAN --> SAFE{Editorial<br/>safety filter}
    SAFE -->|reject| DROP[(dropped)]
    SAFE -->|pass| DEDUP{URL seen?}
    DEDUP -->|yes| SKIP[(skip)]
    DEDUP -->|no| STORE[(SQLite news_items)]
    FALL[data/fallback-news.json<br/>12 verified items] -.->|all feeds failed| STORE
    STORE --> SERVE[Session picker:<br/>latest safe item in persona lens]
```

Feeds:

| Lens | Feed |
|---|---|
| World | `https://feeds.bbci.co.uk/news/world/rss.xml` |
| Science & environment | `https://feeds.bbci.co.uk/news/science_and_environment/rss.xml` |
| Sport | `https://feeds.bbci.co.uk/sport/rss.xml` |
| Tech | `https://feeds.arstechnica.com/arstechnica/index` |
| Space/NASA | `https://www.nasa.gov/news-release/feed/` |
| General backup | `https://feeds.npr.org/1001/rss.xml` |

Editorial filter (`src/news/filter.ts`): denylist matching on title+summary
for graphic violence, explicit content, suicide/self-harm, and hyper-partisan
election endorsement language. Items that pass are marked `is_safe=1`; only
`is_safe=1` rows are servable. The filter errs toward dropping — a dropped
story costs one call's news beat, a bad story costs the demo.

## 9. Data Model (SQLite)

```sql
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
  phone_tail        TEXT NOT NULL,          -- last 2 digits, for "•••42"
  direction         TEXT NOT NULL CHECK (direction IN ('outbound','inbound')),
  trigger_id        TEXT,
  character_id      TEXT NOT NULL,
  news_item_id      INTEGER REFERENCES news_items(id),
  status            TEXT NOT NULL,          -- countdown|ringing|connected|in_progress|completed|no_answer|failed|snoozed|no_response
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
  memory_note  TEXT NOT NULL,               -- 1–2 non-sensitive sentences
  call_count   INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (phone_hash, character_id)
);
```

Privacy: only `phone_hash` (SHA-256 + server salt) and `phone_tail` are
stored. `memory_note` must never contain the caller's name, number, or
identifiable facts — the dossier extractor prompt enforces this.

## 10. Security

### Webhook authentication

- Every Twilio HTTP webhook passes `X-Twilio-Signature` validation
  (`twilio.validateRequest(authToken, signature, fullExternalUrl, params)`).
  The URL must be the exact external URL Twilio requested — built from
  `PUBLIC_BASE_URL`, never from the `Host` header.
- ConversationRelay's WebSocket handshake carries no signature header, so the
  `url` in TwiML embeds a single-use HMAC token minted by the voice webhook
  (`/ws/relay?auth=…`). Tokens expire in 60s and are bound to `sessionId`.

### Public trigger-link abuse controls

- Per-number: 3 calls/hour. Per-IP: 5 calls/hour. Global daily cap via
  `GLOBAL_DAILY_CALL_CAP` to protect Twilio balance.
- E.164 validation up front; optional `ALLOWED_COUNTRY_CODES` prefix list.
- One active session per phone number at a time.
- Rate-limit and validation errors return clean copy suitable for a judge to
  read on stream.

### Secrets & privacy

- All credentials in `.env` (gitignored); only `.env.example` is committed.
- Raw phone numbers exist only in-memory for the lifetime of a trigger
  request; they are never logged, stored, or rendered.

## 11. Module Map

```
src/server.ts            bootstrap, HTTP routes, WS upgrade routing
src/config.ts            env parsing & validation
src/twilio/twiml.ts      ConversationRelay TwiML builder
src/twilio/outbound.ts   client.calls.create wrapper
src/twilio/signature.ts  X-Twilio-Signature middleware + WS token mint/verify
src/twilio/relaySession.ts  per-call state machine (pacing, exit arc, silence guard)
src/llm/gemini.ts        streaming chat turns
src/llm/dossier.ts       post-call structured extraction
src/news/rss.ts          feed poller + parser + fallback loader
src/news/filter.ts       editorial safety filter
src/db/schema.ts         DDL + migrations
src/db/calls.ts          call log queries (+ off-screen totals)
src/db/memory.ts         caller memory queries
src/characters/          persona registry (see docs/CHARACTERS.md)
public/                  dashboard (zero-build HTML/CSS/JS)
audio/                   CC0 stings (see audio/README.md)
```

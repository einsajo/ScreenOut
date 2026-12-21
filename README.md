# ScreenOut

> A mystery phone line that rings when you've been locked onto a screen too long — putting a nameless historical mind on the line with an urgent pretext, live real-world news, and a hidden physical break.

**Entry for the Twilio Voice AI Hackathon — Track 2: The Voice-First NPC.**

ScreenOut is an anti-addiction voice agent that helps you regain concentration and refresh yourself during long study or development sessions — and intercepts doomscrolling — without ever living inside the screen it's rescuing you from. It never mentions screen time, wellness, or breaks. Instead, a public-domain historical mind calls your real phone with an urgent in-world pretext, weaves a verified live headline into the conversation through their era's worldview, gets you standing, walking, and looking out a window — then hangs up on you within two minutes so you go back to work refreshed.

The reveal — who called, the real headline they slipped in, and the physical resets you completed — lands on a pure-black web dashboard the moment you hang up. No SMS. No nagging. No name until the line goes dead.

## The Four Triggers

| Trigger button | Mystery caller (revealed post-call) | News lens | Hidden physical reset |
|---|---|---|---|
| **Coding in Java** | Ada Lovelace | Tech, AI & computing | Step back, roll shoulders, describe a patterned/mechanical object |
| **Studying for IELTS** | Sherlock Holmes | Sport & quirky world human-interest | Walk to a window, describe 3 moving/distant details |
| **Doomscrolling** | Socrates | Calm world headlines & culture (non-partisan) | Pace the room, debate one Socratic counter-question |
| **Late-Night WFH** | Nikola Tesla | Science, space & energy | Stand, step away from glare, slow breath, describe ambient sound/light |

## How It Works

1. On the dashboard you pick a trigger, enter your phone number, and hit **Trigger 1 Hour Screentime**.
2. A 15-second dramatic countdown runs (`"ScreenOut line routing in 15s… step away from your screen."`). The caller's identity is never shown before pickup.
3. The server places an outbound Twilio call. `<Connect><ConversationRelay>` streams the call audio to the backend, passing `triggerId`, `sessionId`, and `newsItemId` as `<Parameter>`s.
4. A nameless character cold-opens mid-scene over a 1.5–2.5s ambient audio sting, hijacks your attention with a pretext, and weaves in one cached, safety-filtered real headline.
5. The server tracks elapsed seconds and forces a hard in-world exit at 75–120s.
6. On hangup, the dashboard animates the **ScreenOut Call Dossier**: caller identity, exact talktime, cumulative off-screen time, the clickable real news article, and which hidden resets fired.
7. Dialing the Twilio number directly (the judge fallback) assigns a random character from the same pipeline.

## Architecture Overview

```mermaid
flowchart LR
    subgraph Browser
        UI[Pure-black dashboard] <-->|WS /ws/dashboard| SRV
    end
    Phone[Caller's phone] <-->|PSTN| TW[Twilio Voice]
    TW <-->|TwiML + media| CR[ConversationRelay]
    CR <-->|WSS /ws/relay<br/>signed webhooks| SRV[Node 22 + TS<br/>Express + ws]
    SRV <-->|token stream| GEM[Gemini<br/>gemini-3.5-flash-lite]
    RSS[Public RSS feeds<br/>BBC · NASA · Ars · NPR] -->|30-min poll<br/>sanitize · dedupe · safety filter| DB[(SQLite)]
    SRV <--> DB
```

Full pipeline, state machines, and failover flows: **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.

## Quickstart

### Prerequisites

- Node.js 22+
- A Twilio account with a voice-capable number. **Upgrade from Trial** — outbound calls to unverified judge phones require a paid account.
- A Google Gemini API key.
- A public HTTPS URL for webhooks (a tunnel for dev, an always-on host for judging — zero cold starts required Feb 4–16, 2027).

### Setup

```bash
npm install
cp .env.example .env    # fill in the keys below
npm run dev
```

### Environment keys

| Key | Purpose |
|---|---|
| `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` | Twilio REST credentials; auth token also validates `X-Twilio-Signature` |
| `TWILIO_PHONE_NUMBER` | E.164 voice number; doubles as the public dial-in line |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | LLM streaming + post-call dossier extraction |
| `PUBLIC_BASE_URL` | External HTTPS base URL for webhooks and signature checks |
| `PHONE_HASH_SALT` | Salt for SHA-256 phone hashing; raw numbers are never stored or shown |
| `RATE_LIMIT_*`, `GLOBAL_DAILY_CALL_CAP`, `ALLOWED_COUNTRY_CODES` | Public judge-link abuse controls |
| `NEWS_REFRESH_MINUTES` | RSS poll interval (default 30) |
| `DATABASE_PATH` | SQLite file location |

### Twilio configuration

1. Point the phone number's **Voice webhook** at `POST {PUBLIC_BASE_URL}/twilio/voice`.
2. The server answers with `<Connect><ConversationRelay url="wss://…/ws/relay">` TwiML — see `src/twilio/twiml.ts`.
3. Confirm the four persona voice IDs and `en-US` failover language in Twilio Console (Milestone 1).

## ConversationRelay Feature Highlights

- Smart turn detection (`turnDetection`, `turnMinSilence=400`, `speechTimeout=2000`, `eotThreshold=0.8`, `includeInPrompt="turnState"`), with `speechTimeout` kept ≥ 300 ms above `turnMinSilence`.
- **Dynamic pacing:** when a character sends the user walking to a window, the server widens silence thresholds live via a `config` message so footsteps don't trigger interruptions — then tightens back.
- **Initial-silence guard:** server-side 7s timer covers the gap ConversationRelay's `speechTimeout` can't (caller hasn't spoken yet), nudging in-character.
- Token streaming with `interrupt` truncation via `utteranceUntilInterrupt`, so the character knows exactly where it was cut off.
- Preemptible ambient `play` stings for cold opens and exits.
- `<Failover><Language code="en-US" /></Failover>` plus error-code handling (`64111`/`64114` failover, `64112` ignored) with `handoffData` continuity to a final `<Say>` fallback.
- `X-Twilio-Signature` validation on HTTP webhooks and a signed-token check on the relay WebSocket handshake.

## Repository Layout

```
docs/            VISION · SPEC · ARCHITECTURE · DESIGN · CHARACTERS · MILESTONES · DEMO_SCRIPT
src/server.ts    Express app, webhook routes, WS upgrade routing
src/twilio/      TwiML builder, outbound calls, signature validation, relay session
src/llm/         Gemini streaming client, post-call dossier extractor
src/news/        RSS poller + editorial safety filter
src/db/          SQLite schema, call logs, caller memory
src/characters/  Persona registry: prompts, voices, stings, STT hints
public/          Pure-black dashboard (single-page, zero-build)
audio/           CC0 intro/exit stings (see audio/README.md)
data/            fallback-news.json seed (real, verified, safe items)
.kiro/steering/  Product, tech, and structure steering for AI agents
```

## Docs

| Doc | Contents |
|---|---|
| [docs/VISION.md](docs/VISION.md) | Problem, diegetic break philosophy, privacy-first watcher design, non-goals |
| [docs/SPEC.md](docs/SPEC.md) | Functional requirements, triggers, reveal rules, edge-case matrix, acceptance criteria |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Diagrams, ConversationRelay lifecycle, pacing state machine, schema, security |
| [docs/DESIGN.md](docs/DESIGN.md) | Pure-black dashboard system, states, wireframes |
| [docs/CHARACTERS.md](docs/CHARACTERS.md) | Character sheets, system prompts, voices, stings, news-translation rules |
| [docs/MILESTONES.md](docs/MILESTONES.md) | M1–M5 plan to the Jan 25, 2027 deadline + Feb 4–16 judging uptime |
| [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) | Under-3-minute YouTube storyboard and pre-flight checklist |

## License

[MIT](LICENSE) © 2026 Ein Sajo.

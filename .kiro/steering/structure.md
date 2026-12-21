---
inclusion: always
---

# Repository Structure

```
docs/                  canonical project docs (VISION, SPEC, ARCHITECTURE,
                       DESIGN, CHARACTERS, MILESTONES, DEMO_SCRIPT)
src/server.ts          bootstrap: HTTP routes, WS upgrade routing, news poller
src/config.ts          env parsing (config object + hasLiveCallCredentials)
src/twilio/            twiml.ts (sole owner of ConversationRelay attributes),
                       outbound.ts, signature.ts (HTTP + WS token auth),
                       relaySession.ts (per-call state machine)
src/llm/               gemini.ts (streaming turns), dossier.ts (post-call JSON)
src/news/              rss.ts (feeds + poller + fallback loader),
                       filter.ts (editorial safety + sanitization)
src/db/                schema.ts (DDL mirrors ARCHITECTURE §9),
                       calls.ts, memory.ts
src/characters/        types.ts + one file per persona + index.ts registry
public/                zero-build dashboard (index.html, styles.css, app.js)
audio/                 CC0 stings (see audio/README.md; 8 files, M2)
data/                  fallback-news.json (verified evergreen bank, FR-25)
.kiro/steering/        this directory
```

## Placement rules

- New persona → new file in `src/characters/` + registration in `index.ts` +
  sheet in `docs/CHARACTERS.md`. Never inline prompts elsewhere.
- New ConversationRelay attribute/param → `src/twilio/twiml.ts` only.
- New dashboard state → update `docs/DESIGN.md` §3 first, then `public/app.js`.
- Schema change → `docs/ARCHITECTURE.md` §9 and `src/db/schema.ts` together.
- Anything user-facing must respect the reveal boundary: character identity,
  voice name, and dossier content are post-hangup only (dashboard reveal +
  `calls.reveal_summary`).

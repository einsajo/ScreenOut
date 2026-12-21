# ScreenOut — Milestones

| Milestone | Window | Theme |
|---|---|---|
| M1 | Dec 21 – Dec 27, 2026 | Core voice pipe & repo scaffold |
| M2 | Dec 28, 2026 – Jan 3, 2027 | Personas, audio stings, dynamic pacing |
| M3 | Jan 4 – Jan 10, 2027 | News pipeline & dossier engine |
| M4 | Jan 11 – Jan 17, 2027 | Dashboard UI & public hosting |
| M5 | Jan 18 – Jan 25, 2027 | Stress testing, demo video, submission |

Hard dates:

- **Jan 25, 2027, 5:00 PM PST** — Devpost submission deadline
- **Feb 4 – Feb 16, 2027** — judging; hosted demo + phone number live with
  **zero cold starts** the entire window
- **Feb 19, 2027** — winners announced

---

## M1 — Core Voice Pipe & Repo Scaffold (Dec 21–27)

- [x] Repo docs, MIT `LICENSE`, `.env.example`, TS skeleton, steering files
- [ ] Twilio account **upgraded from Trial** (outbound to unverified judge
      numbers requires it) + voice-capable number purchased
- [ ] `POST /twilio/voice` returns `<Connect><ConversationRelay>` TwiML with
      `<Parameter>`s and `<Failover><Language code="en-US"/></Failover>`
- [ ] `ws` relay handler: `setup/prompt/interrupt/dtmf/error` routing
- [ ] Gemini streaming turn loop (`gemini-3.5-flash-lite`,
      `thinkingLevel: "minimal"` — verify current SDK flag name)
- [ ] `X-Twilio-Signature` middleware + signed WS handshake token
- [ ] Confirm the 4 persona voice IDs and provider support in Twilio Console

**Exit criteria:** one hardcoded persona completes a real outbound call with
token streaming and barge-in, on an upgraded account.

## M2 — Personas, Audio Stings & Dynamic Pacing (Dec 28 – Jan 3)

- [ ] 4 system prompts + scene banks per `docs/CHARACTERS.md`
- [ ] 4 distinct voices cast; blind-identification test passed
- [ ] 8 CC0/synthesized stings produced and hosted (see `audio/README.md`)
- [ ] `turnDetection=true` + `turnState` in prompts; dynamic `config`
      widening/restoring per ARCHITECTURE §4 (incl. the ≥300ms invariant)
- [ ] Server-side initial-silence guard (7s) per ARCHITECTURE §5
- [ ] DTMF `1` + spoken snooze → in-world exit + 15-min retry scheduling
- [ ] `utteranceUntilInterrupt` truncation in history
- [ ] Exit arc cues at 65s/105s + 120s force-end
- [ ] Persona red-team passed (CHARACTERS.md checklist)

**Exit criteria:** all 4 personas complete natural 75–120s calls on
speakerphone with a walking-to-window beat and zero false interruptions.

## M3 — News Pipeline & Dossier Engine (Jan 4–10)

- [ ] RSS poller: 6 feeds, 30-min interval, 5s timeouts, sanitize + dedupe
- [ ] Editorial safety filter with drop-biased behavior
- [ ] `data/fallback-news.json` wired in as full-outage fallback
- [ ] SQLite persistence for news, calls, memory (schema per ARCHITECTURE §9)
- [ ] Hashed caller memory write + repeat-call callback weaving
- [ ] Post-call Gemini structured-JSON dossier extraction (off the live path)
- [ ] Telemetry detection (`physical_reset`, `news_woven_in`, `far_field`)

**Exit criteria:** AC-6, AC-7, AC-9 green on staging.

## M4 — Dashboard UI & Public Hosting (Jan 11–17)

- [ ] Pure-black dashboard per `docs/DESIGN.md`: 4 triggers, 15s countdown,
      redacted live status, telemetry chips, animated dossier reveal,
      Recent ScreenOut Calls, dial-in banner
- [ ] `/ws/dashboard` event feed; client as dumb renderer
- [ ] Rate limits + E.164 validation + country-code toggle per SPEC §4
- [ ] Snooze toggle honoring/canceling the 15-min retry
- [ ] Always-on deployment with zero cold starts (paid tier — no sleep
      plans), health check + uptime monitor armed through Feb 16

**Exit criteria:** full trigger→reveal loop works from a phone hotspot on
the public URL; AC-1, AC-2, AC-8, AC-10 green.

## M5 — Stress Test, Demo & Submission (Jan 18–25)

- [ ] Speakerphone barge-in soak test (AC-3), fresh-phone dial-in (FR-22),
      failover drill (kill TTS mid-call), repeat-call memory (AC-7)
- [ ] Load test: 20 rapid triggers → clean rate limiting, zero overspend
- [ ] Demo video per `docs/DEMO_SCRIPT.md`: < 3:00 (target ≤ 2:50), live
      ring within 10–15s, no copyrighted music/trademarks
- [ ] README finalized (real demo URL + dial-in number), architecture
      diagram exported, Devpost write-up against all 5 judging criteria
- [ ] Submission dry-run 48h early; buffer for Devpost issues
- [ ] **Jan 25, before 5:00 PM PST: submitted**

## Judging-Window Ops (Feb 4–16, 2027)

- [ ] Deploy freeze except incident fixes
- [ ] Daily: place one test call per trigger; check uptime monitor and
      Twilio balance; rotate news bank if stale
- [ ] Rate-limit and global daily cap reviewed weekly against judge traffic

## Risk Register

| Risk | Mitigation |
|---|---|
| Trial account blocks judge calls | M1 upgrade gate; verified before any persona work |
| ConversationRelay attribute drift | Re-verify names/values in Console during M1; keep TwiML builder centralized in `src/twilio/twiml.ts` |
| Cold starts during judging | Paid always-on host (M4), no serverless sleep tiers |
| Speakerphone echo self-interrupts | Echo prompt filtering + balanced interrupt sensitivity (M2 soak tests) |
| RSS outage during demo/judging | Fallback bank (AC-9); refresh fallback file weekly in M5+ |
| Demo audio quality | DEMO_SCRIPT pre-flight checklist; record a backup take per segment |
| Voice latency spikes | `thinkingLevel: minimal`, streaming first-token path, keep turns ≤ 35 words by prompt design |

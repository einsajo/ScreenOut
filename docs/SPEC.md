# ScreenOut — Product Specification

Status: finalized for hackathon MVP. Changes require editing this document in
the same commit as the code that implements them.

## 1. Scope

**In scope (MVP):** zero-install web dashboard, 4 triggers, 15-second countdown,
outbound Twilio ConversationRelay calls, inbound dial-in fallback, live
redacted call status, post-call dossier reveal, RSS news pipeline with
fallback bank, SQLite persistence, hashed caller memory, rate limiting.

**Out of scope (MVP):** desktop/mobile watcher daemon (design only, see
`docs/VISION.md`), user accounts, SMS anything, paid tiers, mobile apps.

## 2. Definitions

- **Trigger** — one of exactly 4 dashboard buttons mapping a screen-activity
  context to a mystery caller, news lens, and hidden physical reset.
- **Session** — one trigger click through one completed (or failed) call and
  its dossier reveal.
- **Dossier** — the post-call reveal card shown on the dashboard.
- **Turn state** — ConversationRelay `includeInPrompt="turnState"` annotations
  (`StartOfTurn`, `EagerEndOfTurn`, `EndOfTurn`).

## 3. The Four Triggers

| # | Button label | Caller (hidden pre-hangup) | News lens | Hidden physical reset |
|---|---|---|---|---|
| 1 | **Coding in Java** | Ada Lovelace | Tech, AI & computing | Step back from desk, roll shoulders, inspect/describe a patterned or mechanical object nearby |
| 2 | **Studying for IELTS** | Sherlock Holmes | Sport (records, Paralympics) & quirky world human-interest | Walk to nearest window, describe 3 moving/distant details (far-field focus + spontaneous English) |
| 3 | **Doomscrolling** | Socrates | Major calm world headlines & culture, strictly non-partisan | Pace the room while debating one Socratic counter-question on a real headline |
| 4 | **Late-Night WFH** | Nikola Tesla | Science, space (NASA) & energy | Stand, dim/step away from screen glare, slow breath, describe ambient room sound or lighting |

Exactly four. Quality over quantity is deliberate; do not add triggers for the
hackathon.

The `1 Hour` in the button label is the default intervention threshold —
rationale in `docs/VISION.md` ("Why One Hour"). The production watcher makes
it user-configurable; the MVP label stays fixed for demo clarity.

## 4. Functional Requirements

### Trigger & countdown

- **FR-1** The dashboard shows a control labeled **Trigger 1 Hour Screentime**,
  a phone-number input, and the 4 trigger buttons from §3.
- **FR-2** Clicking a trigger locks the UI into a 15-second countdown:
  `"ScreenOut line routing in 15s… step away from your screen."` The character
  name, voice, and persona hints must not appear anywhere in the UI before the
  call ends.
- **FR-3** At T=0 the server places the outbound call via the Twilio REST API,
  and passes `triggerId`, `sessionId`, and the selected `newsItemId` into
  `<ConversationRelay>` via `<Parameter>` tags.
- **FR-4** The dashboard displays the dial-in Twilio number as a visible
  fallback for judges who prefer to call in.

### Call experience

- **FR-5** Cold open: a 1.5–2.5s preemptible ambient intro sting plays, then
  the character opens mid-scene. No greetings, no introductions, no
  "how can I help you."
- **FR-6** Personas obey all realism rules in `docs/CHARACTERS.md`: 1–2 crisp
  sentences per turn (15–35 words), no markdown/stage directions, never
  naming themselves, never confessing to being AI, playing "who is this?"
  completely straight.
- **FR-7** Exactly one cached, safety-filtered news item is woven into the
  call, translated through the character's era. Dates, scores, and facts must
  match the cached item; invention is a defect.
- **FR-8** Dynamic pacing: when a persona asks the user to walk/inspect, the
  server sends a live `config` message widening `turnMinSilence` (≈1600ms)
  and `speechTimeout` (≈2000ms), then restores defaults (400/2000) after the
  user responds. `speechTimeout` must always stay ≥ 300ms above
  `turnMinSilence`.
- **FR-9** Initial-silence guard: a server-side 7s timer starts after the
  opening line; if the caller has not spoken, the character nudges in-world
  ("Hello? Still on the line?").
- **FR-10** Interruptions: on an inbound `interrupt` event, the assistant's
  last message is truncated at `utteranceUntilInterrupt` in conversation
  history.
- **FR-11** Exit arc: server tracks elapsed call seconds. A hidden system cue
  is injected at ~65s (`WRAP UP SOON — deliver exit twist within 2 turns`) and
  at ~105s (`EXIT NOW`). An exit sting plays, then the `end` message is sent
  with `handoffData`. Hard cap: 120s.

### Snooze

- **FR-12** Pressing DTMF `1`, or saying "busy / in a meeting / bad time",
  produces an in-character exit ("Say no more — wrong moment. I'll try again
  in fifteen.") and a clean hangup. No scolding.
- **FR-13** A dashboard toggle controls whether a 15-minute retry is scheduled,
  and allows canceling a pending retry.

### Live dashboard during call

- **FR-14** Dashboard receives call state over `/ws/dashboard`:
  `ringing → connected → in_progress → completed`, plus a call timer and a
  subtle audio-activity pulse.
- **FR-15** Caller label is always redacted pre-hangup:
  `Caller: [UNKNOWN — LISTENING...]`.
- **FR-16** Telemetry chips turn green when the backend detects them in the
  conversation: `Physical Reset`, `Far-Field / Away-From-Desk`,
  `Real-World Headline Woven In`.

### Post-call reveal

- **FR-17** On hangup the dashboard animates the **ScreenOut Call Dossier**:
  - caller identity: name, 1-line bio, voice profile used
  - actual talktime (e.g. `01:42`) and cumulative off-screen time today
  - **Did You Catch It?** — the exact real headline + publisher + outbound
    link, with a 1-sentence note on why it mattered
  - hidden break outcome: which physical/cognitive resets fired
  - compact call history
- **FR-18** Dossier extraction runs *after* hangup via a second structured-JSON
  Gemini call (memory note, `physical_reset`, `news_woven_in`, summary). It
  must never block live call turns.
- **FR-19** No post-call information is delivered by SMS or any channel other
  than the dashboard.

### Memory

- **FR-20** A 1–2 sentence non-sensitive summary is persisted per caller keyed
  by SHA-256(salt + E.164). On repeat calls the character weaves in a subtle
  callback to the prior call.
- **FR-21** Inbound dial-ins with no dashboard session appear on the "Recent
  ScreenOut Calls" feed with an anonymized tail code (`•••42`).

### Inbound easter egg

- **FR-22** Direct dials to the Twilio number are assigned a random character
  from the 4 triggers and run the same live-news pipeline and dossier flow.

### News pipeline

- **FR-23** A background job refreshes the RSS feeds listed in
  `docs/ARCHITECTURE.md` every 30 minutes, with XML sanitization and
  URL-based dedupe.
- **FR-24** The editorial filter strips graphic violence, explicit content,
  suicide/self-harm, and hyper-partisan election endorsements.
- **FR-25** If every feed is unreachable, calls fall back to
  `data/fallback-news.json` (real, verified, evergreen-safe items).

### Security & abuse controls

- **FR-26** `X-Twilio-Signature` is validated on every Twilio HTTP webhook;
  the relay WebSocket requires a per-call signed token from the voice webhook.
- **FR-27** Rate limits: max 3 calls/hour per phone number, 5/hour per IP, and
  a configurable global daily cap (env vars). Violations return a clean,
  human-readable error.
- **FR-28** Phone numbers are E.164-validated with clear errors; an optional
  country-code allow-list toggle exists.
- **FR-29** Raw phone numbers never appear in the public dashboard, logs, or
  the repository. Only salted hashes and masked tails (`•••42`) are stored.

## 5. Countdown UX

| Moment | UI |
|---|---|
| Trigger clicked | Buttons disable; phone field locks |
| T=15…1 | Full-panel countdown, routing copy, subtle pulse; **no persona hints** |
| T=0 | Countdown resolves to `Calling •••42…`; state becomes `ringing` |
| Failure (invalid number, rate limit, Twilio error) | Countdown aborts to `idle` with the specific error message |

## 6. Call State Model

```
idle → countdown → ringing → connected → in_progress → completed → reveal
                   ↘ no_answer / busy / failed ↙ (dossier shows outcome, no reveal animation)
```

`reveal` returns to `idle` when dismissed.

## 7. Edge-Case Matrix

| Case | Expected behavior |
|---|---|
| No answer / voicemail | Mark `no_answer`, end cleanly, no retry unless snooze retry is armed |
| Caller silent on pickup | FR-9 nudge at 7s; second nudge ~15s; hang up politely in-world at ~25s |
| "Who is this? How did you get my number?" | Play it straight and urgent per CHARACTERS.md §shared rules; never break character |
| "Busy / in a meeting / bad time" or DTMF 1 | FR-12/FR-13 snooze flow |
| Caller barges in mid-sentence | FR-10 truncation; character continues from the cut point naturally |
| Walking pause (footsteps, no speech) | FR-8 widened thresholds prevent false turn-taking |
| All RSS feeds down | FR-25 fallback bank; call proceeds normally |
| TTS error mid-call (`64111`, `64114`) | Failover with `handoffData`; final `<Say>` fallback; `64112` ignored |
| Repeat caller | FR-20 memory callback woven into first two turns |
| Same number double-triggered concurrently | Second request rejected while a session is active for that number |
| Trigger spam from public link | FR-27 limits with clean 429 copy |
| Invalid / non-E.164 number | Inline validation error before countdown starts |
| Call exceeds 120s | FR-11 hard exit already fired; server force-ends |
| Judge dials in directly | FR-22 random character; dossier via tail code on Recent ScreenOut Calls |

## 8. Acceptance Criteria

- **AC-1** From a cold dashboard, clicking **Studying for IELTS → Trigger 1
  Hour Screentime** rings a real phone in ≤ 15s + carrier latency.
- **AC-2** Within the first 15 seconds of pickup the caller hears the intro
  sting and a mid-scene opening line containing no name and no greeting.
- **AC-3** A judge can interrupt the character mid-sentence on speakerphone;
  the character recovers without repeating itself or hallucinating a topic
  change.
- **AC-4** Walking to a window and back mid-call produces zero false
  interruptions and zero awkward dead air.
- **AC-5** The call ends between 75s and 120s with an in-world exit line and
  exit sting, even if the user tries to keep talking.
- **AC-6** Within 3s of hangup the dossier reveals the correct character, the
  exact cached headline with a working outbound link, and accurate talktime.
- **AC-7** A second call to the same number produces an audible callback to
  something from the first call.
- **AC-8** 20 rapid trigger attempts from one IP yield clean rate-limit
  errors and zero Twilio spend beyond the cap.
- **AC-9** With outbound internet access to all RSS hosts blocked, a call
  still succeeds end-to-end on the fallback bank.
- **AC-10** A raw phone number appears nowhere in the dashboard DOM, server
  logs, or the git history.

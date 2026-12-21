# ScreenOut — Dashboard Design

A minimalist late-night switchboard console. It should read as serious
infrastructure, photograph beautifully in a split-screen demo, and never hint
at which character is calling until the reveal stamps it.

## 1. Design Tokens

| Token | Value | Use |
|---|---|---|
| `--bg` | `#000000` | Page background, always pure black |
| `--border` | `1px solid rgba(255,255,255,0.18)` | All panels, cards, inputs |
| `--text` | `#E8E8E8` | Primary text |
| `--text-dim` | `#7A7A7A` | Labels, redacted text, metadata |
| `--accent-amber` | `#D9A441` | Live/ringing/active states, countdown digits |
| `--accent-emerald` | `#3FA97C` | Telemetry chips passing, reveal stamps |
| `--danger` | `#C05353` | Errors, rate-limit notices |
| `--font-mono` | `"JetBrains Mono", "SFMono-Regular", Consolas, monospace` | Everything |
| `--font-size-base` | `14px` | Body; `11px` uppercase labels, `28px` countdown |

Typography is monospace throughout with generous letter-spacing on labels
(`0.12em`, uppercase). No rounded corners beyond `2px`; no shadows; no
gradients. Motion is restrained: opacity and border-color transitions only,
plus one reveal animation.

## 2. Layout (desktop, demo-optimized)

```
┌──────────────────────────────────────────────────────────────────┐
│ SCREENOUT                                         LINE: LIVE  ●  │
│ an unlisted number for overloaded eyes                           │
├──────────────────────────────────────────────────────────────────┤
│ DIAL-IN (JUDGES): {TWILIO_NUMBER}   ·   WEB TRIGGER: {BASE_URL}  │
├───────────────────────────────┬──────────────────────────────────┤
│  YOUR NUMBER                  │  CALL STATUS                     │
│  [ +1  ___ ___ ____ ]         │  ┌────────────────────────────┐  │
│                               │  │ idle                       │  │
│  WHAT ARE YOU DOING?          │  │                            │  │
│  ┌─────────────┐┌────────────┐│  │ Caller: —                  │  │
│  │ CODING IN   ││ STUDYING   ││  │ Timer: --:--               │  │
│  │ JAVA        ││ FOR IELTS  ││  │                            │  │
│  └─────────────┘└────────────┘│  │ ○ Physical Reset           │  │
│  ┌─────────────┐┌────────────┐│  │ ○ Far-Field / Away-Desk    │  │
│  │ DOOM-       ││ LATE-NIGHT ││  │ ○ Headline Woven In        │  │
│  │ SCROLLING   ││ WFH        ││  └────────────────────────────┘  │
│  └─────────────┘└────────────┘│                                  │
│  [ TRIGGER 1 HOUR SCREENTIME ]│                                  │
├───────────────────────────────┴──────────────────────────────────┤
│  RECENT SCREENOUT CALLS                                          │
│  •••42 · 01:42 · dossier sealed · 2h ago    [view]               │
└──────────────────────────────────────────────────────────────────┘
```

## 3. Call States

```
idle → countdown → ringing → active_redacted → reveal
```

| State | Console rendering |
|---|---|
| `idle` | Empty state, dim border, no timer |
| `countdown` | Full-console takeover: 28px amber digits `15 → 0`, copy `"ScreenOut line routing in {n}s… step away from your screen."`, thin amber progress hairline. **Zero persona hints.** Inputs locked. |
| `ringing` | `Calling •••42…` pulsing amber dot |
| `active_redacted` | Timer running; caller label fixed to `Caller: [UNKNOWN — LISTENING...]`; subtle audio-activity pulse (2px border flicker at low opacity); telemetry chips dim |
| `reveal` | Dossier animation (below) |

Error states (`failed`, `no_answer`, `snoozed`, `no_response`) render a
single dim line in the console — no dossier animation, outcome noted in
Recent ScreenOut Calls.

## 4. The Dossier Reveal

The reveal is the emotional payoff of the whole product. It must feel like a
declassification stamp, not a modal.

Sequence (≈1.2s total, staggered 150ms per block):

1. Console border flashes emerald once.
2. `SCREENOUT CALL — DOSSIER` header types in.
3. Blocks stamp in with a slight translateY(4px) + opacity fade:
   - **CALLER IDENTIFIED** — name, 1-line bio, voice profile
   - **TALKTIME 01:42** · off-screen today: 23 min
   - **DID YOU CATCH IT?** — headline, publisher, outbound link
     (`target="_blank" rel="noopener"`), 1-sentence "why it mattered"
   - **HIDDEN BREAK OUTCOME** — chips from the live view, now in emerald:
     ✓ Physical Reset · ✓ Far-Field / Away-From-Desk · ✓ Headline Woven In
4. `[ RETURN TO CONSOLE ]` restores `idle`.

## 5. Components

- **Trigger card** — bordered tile, uppercase mono label, 2-line description
  on hover (never naming the character). Selected state: amber border.
- **Telemetry chip** — `○` dim → `●` emerald on detection; 11px uppercase
  label. Server-driven; never client-guessed.
- **Recent calls row** — tail code, duration, sealed/revealed marker,
  relative time. Inbound easter-egg calls appear here with the tail code only.
- **Snooze toggle** — single bordered switch: `RETRY IN 15 MIN: ON/OFF`,
  visible only while a snooze is pending.

## 6. Responsive & Capture

- Single-column stack under 900px: number input → triggers → console →
  recent calls.
- Demo capture: the layout is designed for a 50/50 split with a phone camera
  feed; the console panel holds a stable aspect at half-width and all critical
  text stays ≥ 13px at 1080p.
- Contrast passes WCAG AA for body text on `#000`; amber is used only for
  accents and large digits, never long paragraphs.
- No autoplaying audio in the browser. All call audio lives on the phone.

## 7. Implementation Notes

- Zero-build single page: `public/index.html`, `styles.css`, `app.js`,
  vanilla JS + native WebSocket. Served by the same Node process for
  single-container deployment. (If interactivity outgrows vanilla, migrate to
  Vite+React in M4 without changing tokens or layout.)
- All state transitions arrive over `/ws/dashboard`; the client is a dumb
  renderer. Countdown numbers tick client-side but are anchored to the
  server's `countdownStart` timestamp to survive refresh.

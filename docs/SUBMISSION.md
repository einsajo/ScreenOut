# ScreenOut — Hackathon Submission Playbook

Working document for the Devpost submission. Maps each judging criterion to
where ScreenOut answers it, the current gap, and the action that closes it.
Update as milestones land; the Devpost write-up is assembled from §2.

## 1. Verified Facts

- Event: Twilio Voice AI Hackathon — Track 2: The Voice-First NPC
  ([twilio.devpost.com](https://twilio.devpost.com/),
  [rules](https://twilio.devpost.com/rules))
- Submission window: Dec 1, 2026 9:00 AM PT → **Jan 25, 2027 5:00 PM PT**
- Judging: Feb 4–16, 2027 (demo + dial-in must stay live, zero cold starts)
- Winners: Feb 19, 2027 · Prize pool: $30,000
- ConversationRelay is GA — attributes are stable; still re-verify our exact
  set in Twilio Console during M1.
- Criteria (equally weighted): Technological Implementation, Design,
  Potential Impact, Innovation/Idea, Presentation
- Deliverables: working ConversationRelay voice agent · public repo with
  visible open-source license (MIT ✓ at root) · public YouTube demo < 3 min
  (live call ringing in first 10–15s, no copyrighted music) · testing access
  (live dial-in number + zero-install hosted trigger) · architecture write-up

## 2. Criterion Map

### Technological Implementation
- **Our answer:** dynamic `turnMinSilence`/`speechTimeout` reconfiguration
  mid-call; server-side initial-silence guard; interrupt truncation via
  `utteranceUntilInterrupt`; `<Failover>` + `handoffData` TTS failover;
  HMAC-signed WS handshake; 30-min RSS pipeline with drop-biased editorial
  filter and offline fallback bank; post-call structured-JSON dossier engine.
- **Gap → win-level action:**
  - [ ] Publish a measured **first-token-to-TTS latency** number in the
        README/Devpost write-up (target < 1.2s on speakerphone). Judges feel
        latency before they understand anything else.
  - [ ] GitHub Actions CI: typecheck + unit tests (safety filter, TwiML
        builder, HMAC token, rate limiter, RSS parser) with badges in README.
  - [ ] Structured logging + public status endpoint for the judging window.

### Design
- **Our answer:** pure-black switchboard console, redacted live state,
  telemetry chips, the stamp-style dossier reveal (`docs/DESIGN.md`).
- **Gap → win-level action:**
  - [ ] Reveal animation must be flawless at 60fps — rehearse on a mid-range
        laptop, not just a dev machine.
  - [ ] Mobile + 50/50 split-screen pass; WCAG AA contrast check.
  - [ ] GIF of countdown → ring → reveal at the top of the README.

### Potential Impact
- **Our answer:** break tools fail inside the screen; ScreenOut moves the
  intervention to a ringing phone. Audience: remote devs, exam/interview
  students, anyone in 45–60+ min screen blocks. IELTS trigger doubles as
  spontaneous-speaking practice.
- **Gap → win-level action:**
  - [ ] Cite 2–3 screen-time/vision-strain statistics with sources in the
        Devpost write-up (don't assert numbers without them).
  - [ ] 3–5 real beta-user quotes collected during M4.
  - [ ] The watcher privacy contract (`docs/VISION.md`) as the post-hackathon
        credibility story — judges reward a credible "what's next".

### Innovation / Idea
- **Our answer:** the *diegetic break* — the only break tool that never
  names the break; an anti-engagement voice agent that hangs up on you;
  live verified news translated through a historical worldview; reveal-only
  identity.
- **Field check (Track 2 submissions so far):** mostly fiction/entertainment
  NPCs — a sci-fi consciousness with multiple endings, a multi-character RPG
  swapping voices with inventory/reputation, a ship-computer with lore, and
  one expedition-captain with live map/weather data sync. **Nobody else owns
  utility + live news + post-call reveal.** Our closest technical rival is
  the live-data expedition captain; our counter is that our live data
  *changes behavior* (the headline drives the hidden reset and the dossier).
- **Gap → win-level action:**
  - [ ] Name the concept consistently: "diegetic break" in README, video VO,
        and write-up. Ownable terms win judging rooms.
  - [ ] The repeat-call memory callback (AC-7) must be in the video — it's
        the moment judges realize the system has continuity.

### Presentation
- **Our answer:** `docs/DEMO_SCRIPT.md` — ring inside 15s, real walk to a
  window, barge-in proof, hard exit, dossier reveal, judge call-to-action.
- **Gap → win-level action:**
  - [ ] 20+ rehearsals; multiple takes of the un-fakeable Segment 2.
  - [ ] Devpost write-up assembled from this file §2, each criterion with a
        headline claim + proof point + link.
  - [ ] Submit 48h early; verify video is public, under 3:00, no copyrighted
        audio.

## 3. Pre-Submission Checklist

- [ ] MIT license visible at top of repo page (✓ already)
- [ ] README: real dial-in number + hosted trigger URL + demo GIF + badges
- [ ] Architecture diagram rendered (export Mermaid to PNG for Devpost)
- [ ] Demo video < 3:00, live ring in first 10–15s
- [ ] Dial-in answered from a fresh phone; trigger works from a phone hotspot
- [ ] Rate limits + daily cap armed; Twilio balance alert set
- [ ] Uptime monitor green through the judging window
- [ ] Fallback news bank refreshed within 7 days of submission

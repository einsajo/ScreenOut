# ScreenOut — Demo Video Blueprint

Public YouTube video, **strictly under 3 minutes** (target ≤ 2:50). A live
phone call must be ringing within the first 10–15 seconds. No copyrighted
music (use only our own CC0 stings), no third-party trademarks on screen.

## Storyboard

### 0:00–0:15 — Cold Hook

- **Split screen from frame one:** pure-black dashboard on the left, phone
  on speaker (camera on the phone, screen visible) on the right.
- Cursor selects **Studying for IELTS**, hits **Trigger 1 Hour Screentime**,
  15s countdown visible (jump-cut the countdown down to ~3s in edit).
- Fast cut to the phone ringing. Wet-London sting plays. Nameless Victorian
  voice, mid-scene: *"Don't hang up — get to the nearest window and tell me
  the first moving thing you see."*
- On-screen caption only: `ScreenOut — a call that gets you off the screen.`

### 0:15–1:05 — Live Call Magic

Single unbroken take. Show, in order:

1. The user actually stands and walks to a window — no awkward interruption
   (this is the dynamic `turnMinSilence` demo; do not explain it yet, just
   let it visibly work).
2. The user describes three moving/distant things; Holmes reacts in-world.
3. The user **interrupts Holmes mid-sentence** once — proof of low-latency
   barge-in. Holmes recovers naturally.
4. Holmes weaves in that day's real headline (record the day of submission
   week so the linked article in the reveal is verifiably current).
5. Dashboard left side shows redacted status + a telemetry chip flipping
   green live (`Far-Field / Away-From-Desk`).

### 1:05–1:25 — Hard Exit + Reveal

- Exit sting, Holmes hangs up on the user — visibly at ~90 seconds.
- Dashboard snaps open the dossier: **SHERLOCK HOLMES**, talktime, hidden
  break checks in emerald, and the clickable real news article.
- Cursor clicks the article link; it loads. 3 seconds is enough.

### 1:25–2:15 — Second Trigger + Architecture

- 20s cut-down of **Doomscrolling → Socrates**: clearly different voice and
  tempo, one Socratic counter-question on a live headline, user pacing.
- 25s architecture diagram walkthrough (docs/ARCHITECTURE §1 figure):
  Twilio ConversationRelay → dynamic turn config → `<Failover>` → cached
  RSS news → `gemini-3.5-flash-lite` → dossier engine. One sentence per
  block, no lingering.

### 2:15–2:45 — Judge Access + Close

- Full-screen card: **dial-in number** + **hosted trigger URL**, both large
  mono type: "Judges: call the number, or trigger a call to your own phone."
- Closing line (VO): *"ScreenOut — the break that never mentions the break."*
- Hard cut to black before 2:50.

## Shot & Audio Recipe

- **Screen capture:** 1080p60 minimum, dashboard at 50% width (see
  docs/DESIGN.md §6). Hide bookmarks bar and notifications.
- **Phone camera:** locked-off tripod shot on the phone; speakerphone ON;
  phone screen visible so viewers see the real incoming call UI.
- **Room:** small, soft furnishings (kills echo before ConversationRelay's
  filter has to). No HVAC hum. Test barge-in once before recording — if the
  character self-interrupts, the room is too live.
- **Backup audio:** record the speakerphone with a second recorder close to
  the phone; sync in post if the camera mic clips.
- **Caller voice:** speak at normal volume, don't perform for the mic —
  quiet natural speech demos the STT better.

## Pre-Flight Checklist (recording day)

- [ ] Twilio number funded and answered as expected from the demo phone
- [ ] Fallback news bank seeded AND at least one live RSS item fresher than
      6h in the persona lens (the reveal link must be current)
- [ ] Rate limits temporarily raised for the recording IP (restore after)
- [ ] Fresh browser profile; dashboard history cleared; clock correct
- [ ] One full rehearsal per segment; keep the best single take of Segment 2
      (it cannot be faked in edit)
- [ ] Verify total runtime ≤ 2:50 in the edit before upload
- [ ] YouTube: public, title contains "Twilio Voice AI Hackathon",
      description links the repo and live demo URL

## Compliance Notes

- Only the 4 public-domain personas and our own CC0 stings appear.
- No music bed unless synthesized in-house (CC0).
- Blur the demo phone's real number in every frame; the dashboard only ever
  shows `•••42` anyway.

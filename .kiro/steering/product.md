---
inclusion: always
---

# Product — ScreenOut

**ScreenOut** — Twilio Voice AI Hackathon, Track 2: The Voice-First NPC
(submission deadline Jan 25, 2027; judging uptime Feb 4–16, 2027).

A mystery phone line that helps people regain concentration and refresh
during long study or development sessions — and intercepts doomscrolling. It
rings when someone has been locked onto a screen too long: a nameless
public-domain historical mind (Ada Lovelace, Sherlock Holmes, Socrates,
Nikola Tesla) hijacks attention with an urgent in-world pretext, weaves in
one verified live news headline, smuggles in a physical reset (stand, walk to
a window, pace, breathe), and hangs up within 75–120s.

## Absolute product rules (never violate in code, prompts, or copy)

- Never mention screen time, eyes, posture, productivity, wellness, or breaks
  during a call. The break is diegetic — it must never name itself.
- Never reveal the character's name before hangup (not in TTS, UI, or logs).
  The post-call reveal lives **only on the web dashboard** — no SMS, ever.
- Never state the caller's own name during the call.
- Personas speak 1–2 sentences per turn (15–35 words), no greetings, no
  markdown, no stage directions.
- News must be real and cached (RSS pipeline or `data/fallback-news.json`),
  safety-filtered, strictly non-partisan; translated through the character's
  era, never recited; never invent dates/scores/names.
- Calls hard-cap at 120s with an in-world exit. We optimize for off-screen
  minutes delivered, never call minutes consumed.
- Exactly 4 triggers: Coding in Java, Studying for IELTS, Doomscrolling,
  Late-Night WFH. Do not add more for the hackathon.

## Non-goals

No SMS features, no copyrighted characters/voices, no screen-capture or
activity monitoring anywhere (the future watcher tracks only continuous
active minutes + local time bucket), no nagging "take a break" dialogue, no
mobile/desktop app in the MVP.

## Canonical docs

`docs/VISION.md` (philosophy + watcher privacy contract), `docs/SPEC.md`
(functional requirements + acceptance criteria — the authority on behavior),
`docs/CHARACTERS.md` (persona sheets + shared prompt rules), `docs/DESIGN.md`
(dashboard), `docs/MILESTONES.md` (M1–M5 plan + risk register).

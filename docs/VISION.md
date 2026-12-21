# ScreenOut — Vision

## The Problem

IT workers, remote developers, and students routinely lock into 45–60+ minute
uninterrupted screen sessions. Every tool built to interrupt this — Pomodoro
timers, screen popups, wellness reminders — fails for the same structural
reason: **it lives inside the screen the user is already ignoring.** A
notification is one more pixel in the periphery, dismissed with the same muscle
memory that closed the last hundred.

An AI break agent that says *"put your phone down and rest your eyes"* is
worse. It breaks immersion instantly, feels like a scolding parent, and trains
the user to resent and bypass it.

## The Idea

ScreenOut moves the interruption off the screen entirely, onto the one channel
people still answer with their body: **a ringing telephone.**

A mystery number calls you. A nameless historical mind is on the line —
urgent, mid-scene, needing something from you: eyes at a window, a tie-breaker
on a bet, a second opinion on a startling piece of news. You stand up. You walk.
You look at something twenty meters away instead of forty centimeters. You
speak. Ninety seconds later they hang up on you, and you sit back down reset.

The break is **diegetic**: it happens inside the fiction. Standing, far-field
eye focus, a breath, a burst of spontaneous speech — none of it is ever framed
as a break, so none of it triggers the dismissal reflex.

## Design Principles

1. **Never name the behavior.** No mention of screen time, eyes, posture,
   productivity, wellness, or breaks during the call. Ever.
2. **Never name the caller.** The character's identity stays hidden behind
   accent, vocabulary, ambient audio, and worldview until the post-call reveal.
3. **Hijack, don't remind.** Realistic urgent pretexts produce movement and
   attention shifts as natural side effects of conversation.
4. **Reality is the hook.** One live, verified, safety-filtered news headline
   per call, translated through the character's era — never recited like a
   newsreader, never invented.
5. **End sharply.** 75–120 seconds, an urgent in-world exit, done. An
   anti-addiction agent must refuse to keep you on the line.
6. **The reveal is the reward.** Caller identity, the real headline with its
   outbound link, hidden resets completed, and cumulative off-screen time
   arrive on the web dashboard after hangup — never by SMS.

## Target Audience

- IT workers / remote developers in long coding sessions
- Students preparing for exams and interviews (IELTS speaking practice is a
  deliberate side benefit of the Holmes trigger)
- Anyone stuck in continuous 45–60+ minute screen blocks

## The Production Trigger: Privacy-First Watcher (Post-Hackathon)

The hackathon MVP uses a zero-install web button (**Trigger 1 Hour
Screentime**). The real-world product trigger is a small local watcher — a
desktop daemon or mobile app — that fires the call when a genuine
screen-lock threshold is crossed.

The watcher's privacy contract is the product's credibility:

- It tracks **only two signals**: continuous active minutes and a coarse local
  time bucket (morning / afternoon / late night).
- **Zero** screenshots, screen capture, keystroke logging, app-content
  inspection, browsing history, or camera/mic access.
- All processing is local-first; the only network call is the trigger request
  itself. No activity data ever leaves the device.
- Thresholds are user-configurable; the watcher is trivially pausable and
  uninstallable, with no persistence tricks.

If the watcher ever needs a signal beyond continuous minutes + time bucket,
that is a design bug. File it and remove it.

## Why One Hour

The MVP button reads **Trigger 1 Hour Screentime** because the product's
audience is defined by 45–60+ minute continuous screen sessions: firing at
sixty minutes catches the moment sustained attention curdles into
doomscrolling or tunnel-vision debugging. Two hours would legitimize the
exact pattern ScreenOut exists to break. The production watcher makes the
threshold user-configurable (sane range 45–90 minutes); one hour remains the
default and the demo narrative.

## Non-Goals

These are explicit exclusions. Do not add them.

- **No SMS features** of any kind. Reveals live only on the dashboard.
- **No nagging dialogue.** No "take a break," "rest your eyes," "you've been
  working too long" — in any persona, in any turn.
- **No copyrighted characters or voices.** All four personas are public-domain
  historical/literary figures; all audio is CC0 or synthesized in-house.
- **No screen-capture or activity monitoring** in any component, including the
  future watcher (see its privacy contract above).
- **No engagement maximization.** Session length is capped by design; metrics
  optimize for off-screen minutes delivered, not call minutes consumed.
- **No mobile app or desktop daemon in the hackathon MVP.** Judges need a
  zero-install path.

# Audio Stings

Short atmospheric cues played through ConversationRelay `play` messages
(`{ type: "play", source, loop: 1, preemptible: true }`).

## Rules

- **License:** CC0 / royalty-free only, or synthesized in-house. The demo video
  must not contain copyrighted music or third-party trademarks.
- **Length:** 1.5–2.5 seconds for intros, under 2 seconds for exits.
- **Format:** MP3, mono, 48 kbps is plenty. Loudness normalized, no clipping on
  phone speakers.
- **Hosting:** served from this repo at `/audio/<file>.mp3` behind the same
  Node server so ConversationRelay can fetch them over public HTTPS.

## Required files (M2)

| File | Character | Mood |
|---|---|---|
| `ada-lovelace-intro.mp3` | Ada Lovelace | Clockwork gears, a music-box tick |
| `ada-lovelace-exit.mp3` | Ada Lovelace | Door latch, papers shuffling |
| `sherlock-holmes-intro.mp3` | Sherlock Holmes | Wet London street, distant hansom cab |
| `sherlock-holmes-exit.mp3` | Sherlock Holmes | Footsteps receding, door closing |
| `socrates-intro.mp3` | Socrates | Stone courtyard, distant market murmur |
| `socrates-exit.mp3` | Socrates | Sandals on stone fading |
| `nikola-tesla-intro.mp3` | Nikola Tesla | Coil hum and a soft electrical crackle |
| `nikola-tesla-exit.mp3` | Nikola Tesla | Switch click, hum dying out |

Character sheets in `docs/CHARACTERS.md` describe how each sting is used.

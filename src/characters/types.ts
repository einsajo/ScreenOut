export type TriggerId = 'coding-java' | 'studying-ielts' | 'doomscrolling' | 'late-night-wfh';

export type CharacterId = 'ada-lovelace' | 'sherlock-holmes' | 'socrates' | 'nikola-tesla';

export type NewsCategory = 'tech' | 'sport' | 'world' | 'science';

/**
 * A persona. `displayName` and `oneLineBio` are REVEAL-ONLY — they must never
 * reach the TTS path or the dashboard before hangup (SPEC FR-2, FR-17).
 */
export interface Character {
  id: CharacterId;
  triggerId: TriggerId;
  /** Exact dashboard button label (SPEC §3). */
  triggerLabel: string;
  displayName: string;
  oneLineBio: string;
  voice: {
    /** TTS provider id as configured in Twilio Console. */
    provider: string;
    /** TODO(M1): confirm exact voice id in Twilio Console; see docs/CHARACTERS.md. */
    voiceId: string;
    castingNote: string;
  };
  /** Categories this persona's news items are drawn from. */
  newsLens: NewsCategory[];
  /** The hidden physical reset this call smuggles in. */
  hiddenAction: string;
  sttHints: string[];
  stings: { intro: string; exit: string };
  /** Full system prompt; must include the shared rules from docs/CHARACTERS.md. */
  systemPrompt: string;
  coldOpenLines: string[];
  exitLines: string[];
}

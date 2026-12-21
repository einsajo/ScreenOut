import type { WebSocket } from 'ws';
import type { Character } from '../characters/types.js';
import type { ChatTurn } from '../llm/gemini.js';
import type { NewsItemRow } from '../db/calls.js';
import type { CallerMemoryRow } from '../db/memory.js';
import { PACING_DEFAULTS, PACING_PHYSICAL } from './twiml.js';

// --- ConversationRelay message shapes (ARCHITECTURE §3) ---

interface InboundSetup {
  type: 'setup';
  callSid: string;
  customParameters?: { sessionId?: string; triggerId?: string; newsItemId?: string };
}
interface InboundPrompt {
  type: 'prompt';
  voicePrompt: string;
  /** Present when includeInPrompt="turnState": StartOfTurn | EagerEndOfTurn | EndOfTurn. */
  turnState?: string;
}
interface InboundInterrupt {
  type: 'interrupt';
  /** What the caller had said up to the interruption point. */
  utteranceUntilInterrupt: string;
}
interface InboundDtmf {
  type: 'dtmf';
  digit: string;
}
interface InboundError {
  type: 'error';
  errorCode?: number;
  description?: string;
}

type InboundMessage = InboundSetup | InboundPrompt | InboundInterrupt | InboundDtmf | InboundError;

// --- Exit arc timing (ARCHITECTURE §6) ---
const WRAP_UP_AT_MS = 65_000;
const EXIT_NOW_AT_MS = 105_000;
const FORCE_END_AT_MS = 120_000;
const INITIAL_SILENCE_MS = 7_000;

export interface RelaySessionDeps {
  character: Character;
  newsItem: NewsItemRow | null;
  memory: CallerMemoryRow | null;
  /** Emits dashboard events: status changes, telemetry chips, the reveal. */
  broadcast: (event: Record<string, unknown>) => void;
  /** Persists the finished call + memory; receives the full transcript. */
  onComplete: (outcome: {
    status: 'completed' | 'snoozed' | 'no_response' | 'failed';
    durationSec: number;
    transcript: ChatTurn[];
  }) => void;
  /** TODO(M1): wire src/llm/gemini.streamCharacterTurn. */
  streamTurn: (history: ChatTurn[], userText: string, hiddenCue?: string) => AsyncGenerator<string>;
}

/**
 * Per-call state machine: cold open, dynamic pacing, initial-silence guard,
 * interrupt truncation, snooze, exit arc. See ARCHITECTURE §§3–6.
 *
 * TODO(M1/M2): the turn loop below defines the contract; Gemini streaming,
 * physical-directive detection (for pacing flips), and telemetry detection
 * are implemented against it in M1–M3.
 */
export class RelaySession {
  private history: ChatTurn[] = [];
  private callStartedAt = 0;
  private callerHasSpoken = false;
  private pacing: 'desk' | 'physical' = 'desk';
  private silenceTimer: NodeJS.Timeout | null = null;
  private wrapUpTimer: NodeJS.Timeout | null = null;
  private exitNowTimer: NodeJS.Timeout | null = null;
  private forceEndTimer: NodeJS.Timeout | null = null;
  private ended = false;

  constructor(
    private readonly ws: WebSocket,
    private readonly deps: RelaySessionDeps,
  ) {
    ws.on('message', (raw) => void this.onMessage(raw.toString()));
    ws.on('close', () => this.cleanup());
  }

  private async onMessage(raw: string): Promise<void> {
    let msg: InboundMessage;
    try {
      msg = JSON.parse(raw) as InboundMessage;
    } catch {
      return;
    }

    switch (msg.type) {
      case 'setup':
        await this.startCall(msg);
        break;
      case 'prompt':
        await this.onPrompt(msg);
        break;
      case 'interrupt':
        this.onInterrupt(msg);
        break;
      case 'dtmf':
        await this.onDtmf(msg);
        break;
      case 'error':
        this.onError(msg);
        break;
    }
  }

  // --- lifecycle ---

  private async startCall(msg: InboundSetup): Promise<void> {
    this.callStartedAt = Date.now();
    this.deps.broadcast({ type: 'call.status', status: 'connected', callSid: msg.callSid });

    // Cold open (SPEC FR-5): preemptible intro sting, then mid-scene line.
    this.send({ type: 'play', source: this.deps.character.stings.intro, loop: 1, preemptible: true });
    const coldOpen = this.pickColdOpen();
    await this.speak(coldOpen);
    this.history.push({ role: 'assistant', text: coldOpen });

    // Guards + exit arc clock (ARCHITECTURE §§5–6).
    this.armSilenceGuard();
    this.wrapUpTimer = setTimeout(() => this.injectHiddenCue('WRAP_UP'), WRAP_UP_AT_MS);
    this.exitNowTimer = setTimeout(() => this.injectHiddenCue('EXIT_NOW'), EXIT_NOW_AT_MS);
    this.forceEndTimer = setTimeout(() => void this.endCall('completed'), FORCE_END_AT_MS);
  }

  private async onPrompt(msg: InboundPrompt): Promise<void> {
    if (this.ended) return;
    if (!this.callerHasSpoken) {
      this.callerHasSpoken = true;
      this.clearSilenceGuard();
    }
    this.deps.broadcast({ type: 'call.status', status: 'in_progress' });
    this.history.push({ role: 'user', text: msg.voicePrompt });

    // Dynamic pacing restore: the user responded after a physical directive.
    if (this.pacing === 'physical') this.setPacing('desk');

    // TODO(M2): physical-directive detection — when the assistant's last turn
    // sent the user walking/inspecting, call this.setPacing('physical') BEFORE
    // streaming the directive finishes (ARCHITECTURE §4).

    let reply = '';
    for await (const token of this.deps.streamTurn(this.history, msg.voicePrompt)) {
      reply += token;
      this.send({ type: 'text', token, last: false });
    }
    this.send({ type: 'text', token: '', last: true });
    this.history.push({ role: 'assistant', text: reply });
  }

  private onInterrupt(msg: InboundInterrupt): void {
    // SPEC FR-10: truncate the last assistant message where it was cut off,
    // so the character knows exactly what landed.
    const last = this.history[this.history.length - 1];
    if (last?.role === 'assistant') {
      last.text = `${last.text.slice(0, Math.max(0, last.text.length - 1))} [interrupted by caller after: "${msg.utteranceUntilInterrupt}"]`;
    }
  }

  private async onDtmf(msg: InboundDtmf): Promise<void> {
    if (msg.digit !== '1') return; // SPEC FR-12: DTMF 1 = in-world snooze
    await this.speak("Say no more — wrong moment. I'll try again in fifteen.");
    await this.endCall('snoozed');
  }

  private onError(msg: InboundError): void {
    // ARCHITECTURE §7: 64112 (input_timeout_exceeded) is owned by our silence
    // guard — ignore. 64111/64114 (TTS) → failover path with handoffData.
    if (msg.errorCode === 64112) return;
    if (msg.errorCode === 64111 || msg.errorCode === 64114) {
      // TODO(M1): re-end with handoffData so the voice webhook's failover path
      // re-enters on a backup TTS provider / final <Say> fallback.
    }
  }

  // --- guards ---

  private armSilenceGuard(): void {
    this.silenceTimer = setTimeout(() => {
      if (!this.callerHasSpoken) {
        // TODO(M2): second-fire escalation → final line + status no_response (SPEC matrix).
        void this.speak('Hello? Still on the line?');
      }
    }, INITIAL_SILENCE_MS);
  }

  private clearSilenceGuard(): void {
    if (this.silenceTimer) clearTimeout(this.silenceTimer);
    this.silenceTimer = null;
  }

  private injectHiddenCue(kind: 'WRAP_UP' | 'EXIT_NOW'): void {
    // Hidden system cue appended to the next turn's context (SPEC FR-11).
    const cue =
      kind === 'WRAP_UP'
        ? '[WRAP UP SOON — deliver exit twist within 2 turns]'
        : '[EXIT NOW — one urgent goodbye line, then end]';
    this.history.push({ role: 'user', text: cue });
    if (kind === 'EXIT_NOW') void this.endCall('completed');
  }

  // --- helpers ---

  private setPacing(mode: 'desk' | 'physical'): void {
    const p = mode === 'physical' ? PACING_PHYSICAL : PACING_DEFAULTS;
    this.pacing = mode;
    this.send({ type: 'config', turnMinSilence: p.turnMinSilence, speechTimeout: p.speechTimeout });
  }

  private pickColdOpen(): string {
    const lines = this.deps.character.coldOpenLines;
    return lines[Math.floor(Math.random() * lines.length)] ?? lines[0] ?? '';
  }

  /** Speaks a full line through the token-stream path (used for scripted lines). */
  private async speak(text: string): Promise<void> {
    this.send({ type: 'text', token: text, last: true });
  }

  private send(payload: Record<string, unknown>): void {
    if (this.ws.readyState === this.ws.OPEN) this.ws.send(JSON.stringify(payload));
  }

  private async endCall(status: 'completed' | 'snoozed' | 'no_response' | 'failed'): Promise<void> {
    if (this.ended) return;
    this.ended = true;
    if (status === 'completed') {
      this.send({ type: 'play', source: this.deps.character.stings.exit, loop: 1, preemptible: true });
    }
    this.send({
      type: 'end',
      handoffData: JSON.stringify({ status, durationSec: Math.floor((Date.now() - this.callStartedAt) / 1000) }),
    });
    this.deps.onComplete({
      status,
      durationSec: Math.floor((Date.now() - this.callStartedAt) / 1000),
      transcript: this.history,
    });
    this.cleanup();
  }

  private cleanup(): void {
    this.clearSilenceGuard();
    for (const t of [this.wrapUpTimer, this.exitNowTimer, this.forceEndTimer]) {
      if (t) clearTimeout(t);
    }
  }
}

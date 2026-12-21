import { GoogleGenAI } from '@google/genai';

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface StreamTurnOptions {
  apiKey: string;
  model: string;
  /** Persona system prompt (src/characters/*) + session context (news item, memory). */
  systemPrompt: string;
  /** Prior turns; assistant entries already truncated at interrupts (SPEC FR-10). */
  history: ChatTurn[];
  /** Latest caller utterance. */
  userText: string;
}

/**
 * Streams one character turn, yielding text tokens as they arrive so
 * RelaySession can forward them to ConversationRelay immediately.
 *
 * TODO(M1): set the minimal-thinking flag per the current @google/genai SDK
 * (brief specifies thinkingLevel: "minimal"; verify the exact config field
 * name during M1 — see docs/MILESTONES.md risk register).
 */
export async function* streamCharacterTurn(opts: StreamTurnOptions): AsyncGenerator<string> {
  const ai = new GoogleGenAI({ apiKey: opts.apiKey });

  const contents = [
    ...opts.history.map((t) => ({
      role: t.role === 'assistant' ? ('model' as const) : ('user' as const),
      parts: [{ text: t.text }],
    })),
    { role: 'user' as const, parts: [{ text: opts.userText }] },
  ];

  const stream = await ai.models.generateContentStream({
    model: opts.model,
    contents,
    config: {
      systemInstruction: opts.systemPrompt,
      maxOutputTokens: 120, // personas speak 15–35 words; hard-stop rambling
    },
  });

  for await (const chunk of stream) {
    const text = chunk.text;
    if (text) yield text;
  }
}

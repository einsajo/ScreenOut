import { GoogleGenAI } from '@google/genai';
import type { ChatTurn } from './gemini.js';

export interface DossierExtraction {
  /** 1–2 non-sensitive sentences for cross-call memory (SPEC FR-20). */
  memoryNote: string;
  physicalReset: boolean;
  farField: boolean;
  newsWovenIn: boolean;
  /** One-sentence dashboard summary of the call. */
  summary: string;
}

const EXTRACTION_SCHEMA_HINT = `Return strict JSON only, no markdown fences:
{"memoryNote": string, "physicalReset": boolean, "farField": boolean, "newsWovenIn": boolean, "summary": string}
memoryNote: 1-2 sentences max, NEVER containing the caller's name, number, or any identifying fact —
only what they noticed outside, described, or argued. summary: one sentence for the dashboard.`;

/**
 * Post-call structured extraction (SPEC FR-18). Runs strictly AFTER hangup —
 * never on the live turn path. Any failure must degrade to a partial dossier,
 * never block or retry into the demo window.
 *
 * TODO(M3): switch to config.responseMimeType/responseSchema once the SDK
 * shape is confirmed during M1; validate output with a real schema validator.
 */
export async function extractDossier(opts: {
  apiKey: string;
  model: string;
  transcript: ChatTurn[];
  newsTitle: string;
}): Promise<DossierExtraction> {
  const ai = new GoogleGenAI({ apiKey: opts.apiKey });

  const transcriptText = opts.transcript
    .map((t) => `${t.role === 'assistant' ? 'CALLER (character)' : 'USER'}: ${t.text}`)
    .join('\n');

  const response = await ai.models.generateContent({
    model: opts.model,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `You analyze a completed phone call between a mystery character and a user.
The character was asked to (a) get the user physically moving/away from their desk,
(b) get the user looking at something distant or describing their surroundings, and
(c) weave in this real headline: "${opts.newsTitle}".

Transcript:
${transcriptText}

${EXTRACTION_SCHEMA_HINT}`,
          },
        ],
      },
    ],
    config: { maxOutputTokens: 400 },
  });

  const raw = response.text ?? '';
  try {
    const parsed = JSON.parse(raw) as Partial<DossierExtraction>;
    return {
      memoryNote: String(parsed.memoryNote ?? '').slice(0, 400),
      physicalReset: Boolean(parsed.physicalReset),
      farField: Boolean(parsed.farField),
      newsWovenIn: Boolean(parsed.newsWovenIn),
      summary: String(parsed.summary ?? '').slice(0, 300),
    };
  } catch {
    // Degrade gracefully: dossier still renders, chips stay dim.
    return { memoryNote: '', physicalReset: false, farField: false, newsWovenIn: false, summary: '' };
  }
}

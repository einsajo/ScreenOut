import type { Character } from '../characters/types.js';

export interface RelayTwiMLParams {
  /** wss:// URL of /ws/relay, already carrying the signed handshake token. */
  relayWsUrl: string;
  character: Character;
  sessionId: string;
  triggerId: string | null;
  newsItemId: number | null;
}

/**
 * Pacing defaults (ARCHITECTURE §3–§4). Invariant: speechTimeout stays
 * >= turnMinSilence + 300ms. Re-verify attribute names against the current
 * ConversationRelay schema during M1 before load-bearing use.
 */
export const PACING_DEFAULTS = {
  turnMinSilence: 400,
  speechTimeout: 2000,
  eotThreshold: 0.8,
} as const;

export const PACING_PHYSICAL = {
  turnMinSilence: 1600,
  speechTimeout: 2000,
} as const;

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

/**
 * Builds the <Connect><ConversationRelay> TwiML answer for both inbound and
 * outbound calls. Keeps every ConversationRelay attribute in exactly one
 * place so M1 schema drift is a one-file fix.
 */
export function buildConversationRelayTwiML(p: RelayTwiMLParams): string {
  const hints = escapeXml(p.character.sttHints.join(', '));
  const attrs = [
    `url="${escapeXml(p.relayWsUrl)}"`,
    `language="en-US"`,
    `ttsProvider="${escapeXml(p.character.voice.provider)}"`,
    `voice="${escapeXml(p.character.voice.voiceId)}"`,
    `turnDetection="true"`,
    `turnMinSilence="${PACING_DEFAULTS.turnMinSilence}"`,
    `speechTimeout="${PACING_DEFAULTS.speechTimeout}"`,
    `eotThreshold="${PACING_DEFAULTS.eotThreshold}"`,
    `includeInPrompt="turnState"`,
    `events="config-updated"`,
    `hints="${hints}"`,
  ].join(' ');

  const param = (name: string, value: string | number | null): string =>
    value === null ? '' : `      <Parameter name="${name}" value="${escapeXml(String(value))}" />\n`;

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<Response>\n` +
    `  <Connect>\n` +
    `    <ConversationRelay ${attrs}>\n` +
    param('sessionId', p.sessionId) +
    param('triggerId', p.triggerId) +
    param('newsItemId', p.newsItemId) +
    // Explicit en-US failover avoids error 64101 on unsupported defaults (ARCHITECTURE §7).
    `      <Failover>\n` +
    `        <Language code="en-US" />\n` +
    `      </Failover>\n` +
    `    </ConversationRelay>\n` +
    `  </Connect>\n` +
    `</Response>\n`
  );
}

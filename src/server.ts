import { createHash, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import express, { type Request, type Response } from 'express';
import { WebSocketServer, WebSocket } from 'ws';

import { config, hasLiveCallCredentials } from './config.js';
import { openDatabase } from './db/schema.js';
import { insertCall, pickNewsItem, storeNewsItems, updateCallStatus } from './db/calls.js';
import { characterForTrigger, randomCharacter, type TriggerId } from './characters/index.js';
import { buildConversationRelayTwiML } from './twilio/twiml.js';
import { mintRelayWsToken, twilioSignatureValidator, verifyRelayWsToken } from './twilio/signature.js';
import { createOutboundCall } from './twilio/outbound.js';
import { loadFallbackNews, refreshNews } from './news/rss.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

const db = openDatabase(config.db.path);
const app = express();
app.use(express.urlencoded({ extended: false })); // Twilio posts form-encoded
app.use(express.json());
app.use(express.static(join(ROOT, 'public')));
app.use('/audio', express.static(join(ROOT, 'audio')));

// --- privacy helpers (SPEC FR-29): raw numbers never stored or logged ---
const hashPhone = (e164: string): string =>
  createHash('sha256').update(config.security.phoneHashSalt + e164).digest('hex');
const phoneTail = (e164: string): string => e164.slice(-2);
const E164_RE = /^\+[1-9]\d{6,14}$/;

// --- in-memory rate limiting (SPEC FR-27) ---
const hits = new Map<string, number[]>();
function rateLimited(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) return true;
  recent.push(now);
  hits.set(key, recent);
  return false;
}

// --- dashboard broadcast (SPEC FR-14..16) ---
const dashboardClients = new Set<WebSocket>();
function broadcast(event: Record<string, unknown>): void {
  const payload = JSON.stringify(event);
  for (const client of dashboardClients) {
    if (client.readyState === WebSocket.OPEN) client.send(payload);
  }
}

// --- pending countdown sessions (outbound) ---
interface PendingSession {
  sessionId: string;
  phone: string;
  triggerId: TriggerId;
  timer: NodeJS.Timeout;
}
const pendingSessions = new Map<string, PendingSession>();
const COUNTDOWN_MS = 15_000;

// --- routes ---

app.get('/health', (_req: Request, res: Response) => {
  res.json({ ok: true, liveCallsConfigured: hasLiveCallCredentials() });
});

const VALID_TRIGGERS: readonly TriggerId[] = ['coding-java', 'studying-ielts', 'doomscrolling', 'late-night-wfh'];

app.post('/api/trigger', (req: Request, res: Response) => {
  if (!hasLiveCallCredentials()) {
    res.status(501).json({ error: 'Live calls not configured. Fill in .env (see .env.example) and restart.' });
    return;
  }

  const phone = String(req.body?.phone ?? '').replace(/[\s()-]/g, '');
  const triggerId = String(req.body?.triggerId ?? '') as TriggerId;

  if (!E164_RE.test(phone)) {
    res.status(400).json({ error: 'Enter a full international number in E.164 format, e.g. +14155552671.' });
    return;
  }
  if (!VALID_TRIGGERS.includes(triggerId)) {
    res.status(400).json({ error: 'Unknown trigger. Pick one of the four.' });
    return;
  }
  if (
    config.rateLimits.allowedCountryCodes.length > 0 &&
    !config.rateLimits.allowedCountryCodes.some((cc) => phone.startsWith(cc))
  ) {
    res.status(400).json({ error: 'This line is not routing to that country code right now.' });
    return;
  }
  if (rateLimited(`num:${hashPhone(phone)}`, config.rateLimits.callsPerNumberPerHour, 3_600_000)) {
    res.status(429).json({ error: 'This number has had its calls for the hour. The line rests.' });
    return;
  }
  if (rateLimited(`ip:${req.ip}`, config.rateLimits.callsPerIpPerHour, 3_600_000)) {
    res.status(429).json({ error: 'Too many triggers from this address. Try again later.' });
    return;
  }
  // TODO(M4): global daily cap check against GLOBAL_DAILY_CALL_CAP; active-session-per-number lock.

  const sessionId = randomUUID();
  const timer = setTimeout(() => void fireOutboundCall(sessionId), COUNTDOWN_MS);
  pendingSessions.set(sessionId, { sessionId, phone, triggerId, timer });

  broadcast({ type: 'call.status', status: 'countdown', sessionId, endsAt: Date.now() + COUNTDOWN_MS, tail: phoneTail(phone) });
  res.json({ sessionId, countdownSeconds: COUNTDOWN_MS / 1000, tail: phoneTail(phone) });
});

async function fireOutboundCall(sessionId: string): Promise<void> {
  const session = pendingSessions.get(sessionId);
  if (!session) return;
  pendingSessions.delete(sessionId);

  const character = characterForTrigger(session.triggerId);
  const newsItem = pickNewsItem(db, character.newsLens);
  insertCall(db, {
    sessionId,
    phoneHash: hashPhone(session.phone),
    phoneTail: phoneTail(session.phone),
    direction: 'outbound',
    triggerId: session.triggerId,
    characterId: character.id,
    newsItemId: newsItem?.id ?? null,
    status: 'ringing',
  });

  // TODO(M1): session registry so /twilio/voice can resolve sessionId →
  // character/news/memory for TwiML, keyed by a single-use token instead of
  // passing the raw session id on the webhook URL.
  const voiceWebhookUrl = `${config.publicBaseUrl}/twilio/voice?session=${sessionId}`;
  try {
    const { callSid } = await createOutboundCall({
      accountSid: config.twilio.accountSid,
      authToken: config.twilio.authToken,
      from: config.twilio.phoneNumber,
      to: session.phone,
      voiceWebhookUrl,
      statusCallbackUrl: `${config.publicBaseUrl}/twilio/status`,
    });
    updateCallStatus(db, sessionId, 'ringing', { callSid });
    broadcast({ type: 'call.status', status: 'ringing', sessionId });
  } catch {
    updateCallStatus(db, sessionId, 'failed');
    broadcast({ type: 'call.status', status: 'failed', sessionId });
  }
}

// Twilio voice webhook — answers both outbound (session token) and inbound calls.
// TODO(M1): enforce twilioSignatureValidator once PUBLIC_BASE_URL is live;
// middleware is ready: twilioSignatureValidator(config.twilio.authToken, config.publicBaseUrl)
app.post('/twilio/voice', (req: Request, res: Response) => {
  // TODO(M1): resolve the outbound session; fall back to inbound easter egg
  // (SPEC FR-22) with randomCharacter() + pickNewsItem + caller memory.
  const character = randomCharacter();
  const newsItem = pickNewsItem(db, character.newsLens);
  const sessionId = randomUUID();

  const wsToken = mintRelayWsToken(sessionId, config.security.phoneHashSalt || 'dev-only-secret');
  const relayWsUrl = `wss://${req.get('host') ?? 'localhost'}/ws/relay?auth=${wsToken}`;

  res.type('text/xml').send(
    buildConversationRelayTwiML({
      relayWsUrl,
      character,
      sessionId,
      triggerId: null,
      newsItemId: newsItem?.id ?? null,
    }),
  );
});

app.post('/twilio/status', (req: Request, res: Response) => {
  // TODO(M1): map CallStatus values (initiated/ringing/answered/completed) to
  // dashboard events and db updates via updateCallStatus/completeCall.
  broadcast({ type: 'call.twilioStatus', status: String(req.body?.CallStatus ?? 'unknown') });
  res.sendStatus(204);
});

// --- WebSocket upgrade routing ---
const server = createServer(app);
const relayWss = new WebSocketServer({ noServer: true });
const dashboardWss = new WebSocketServer({ noServer: true });

relayWss.on('connection', (ws, sessionId) => {
  // TODO(M1): rehydrate session (character, news item, caller memory) and
  // construct RelaySession with streamTurn wired to src/llm/gemini.ts.
  void sessionId;
  ws.close(1011, 'relay session wiring lands in M1 — see src/twilio/relaySession.ts');
});

dashboardWss.on('connection', (ws) => {
  dashboardClients.add(ws);
  ws.on('close', () => dashboardClients.delete(ws));
});

server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.pathname === '/ws/relay') {
    // ConversationRelay handshakes carry no signature header — verify the
    // single-use token minted by /twilio/voice (ARCHITECTURE §10).
    const sessionId = verifyRelayWsToken(url.searchParams.get('auth') ?? '', config.security.phoneHashSalt || 'dev-only-secret');
    if (!sessionId) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }
    relayWss.handleUpgrade(req, socket, head, (ws) => relayWss.emit('connection', ws, sessionId));
    return;
  }
  if (url.pathname === '/ws/dashboard') {
    dashboardWss.handleUpgrade(req, socket, head, (ws) => dashboardWss.emit('connection', ws));
    return;
  }
  socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
  socket.destroy();
});

// --- news poller (ARCHITECTURE §8) ---
async function pollNews(): Promise<void> {
  try {
    const { fetched, totalOutage } = await refreshNews();
    if (totalOutage) {
      // SPEC FR-25: fallback bank keeps calls alive during a full feed outage.
      storeNewsItems(db, await loadFallbackNews(join(ROOT, 'data', 'fallback-news.json')));
      return;
    }
    storeNewsItems(db, fetched);
  } catch {
    // News is best-effort; a failed poll must never take the service down.
  }
}
void pollNews();
setInterval(() => void pollNews(), config.news.refreshMinutes * 60_000).unref();

server.listen(config.port, () => {
  // eslint-disable-next-line no-console
  console.log(`screenout listening on :${config.port} (live calls: ${hasLiveCallCredentials() ? 'configured' : 'NOT configured'})`);
});

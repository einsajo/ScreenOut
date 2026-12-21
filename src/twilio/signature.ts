import type { NextFunction, Request, Response } from 'express';
import { createHmac, timingSafeEqual } from 'node:crypto';
import twilio from 'twilio';

/**
 * X-Twilio-Signature middleware for HTTP webhooks (ARCHITECTURE §10).
 * The URL must be the exact external URL Twilio requested — built from
 * PUBLIC_BASE_URL, never from the Host header (proxies rewrite it).
 */
export function twilioSignatureValidator(authToken: string, publicBaseUrl: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const signature = req.header('X-Twilio-Signature') ?? '';
    const url = `${publicBaseUrl}${req.originalUrl}`;
    const valid = twilio.validateRequest(authToken, signature, url, req.body ?? {});
    if (!valid) {
      res.status(403).send('Invalid Twilio signature');
      return;
    }
    next();
  };
}

/**
 * ConversationRelay's WS handshake carries no signature header, so the TwiML
 * `url` embeds a single-use HMAC token minted here (ARCHITECTURE §10).
 * Token payload: `${sessionId}.${expiresAtMs}.${hmac}`.
 */
export function mintRelayWsToken(sessionId: string, secret: string, ttlMs = 60_000): string {
  const expires = Date.now() + ttlMs;
  const body = `${sessionId}.${expires}`;
  const mac = createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${mac}`;
}

export function verifyRelayWsToken(token: string, secret: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [sessionId, expiresRaw, mac] = parts;
  const expires = Number.parseInt(expiresRaw ?? '', 10);
  if (!sessionId || Number.isNaN(expires) || Date.now() > expires) return null;
  const expected = createHmac('sha256', secret).update(`${sessionId}.${expiresRaw}`).digest('base64url');
  const a = Buffer.from(mac ?? '');
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return sessionId;
}

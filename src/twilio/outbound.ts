import twilio from 'twilio';

export interface OutboundCallOptions {
  accountSid: string;
  authToken: string;
  from: string;
  to: string;
  /** https URL of /twilio/voice, carrying the single-use session token. */
  voiceWebhookUrl: string;
  /** https URL Twilio posts lifecycle events to (ringing → completed). */
  statusCallbackUrl: string;
}

export interface OutboundCallResult {
  callSid: string;
}

/**
 * Places the outbound call after the 15-second countdown (SPEC FR-3).
 * The caller never sees a raw number on our side beyond this function —
 * everything downstream keys off the returned callSid and salted hash.
 */
export async function createOutboundCall(opts: OutboundCallOptions): Promise<OutboundCallResult> {
  const client = twilio(opts.accountSid, opts.authToken);
  const call = await client.calls.create({
    to: opts.to,
    from: opts.from,
    url: opts.voiceWebhookUrl,
    method: 'POST',
    statusCallback: opts.statusCallbackUrl,
    statusCallbackMethod: 'POST',
    statusCallbackEvent: ['initiated', 'ringing', 'answered', 'completed'],
  });
  return { callSid: call.sid };
}

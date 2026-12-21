import 'dotenv/config';

function optional(name: string, fallback = ''): string {
  return process.env[name] ?? fallback;
}

function optionalInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed)) throw new Error(`Env ${name} must be an integer, got "${raw}"`);
  return parsed;
}

export const config = {
  port: optionalInt('PORT', 3000),
  /** External https base URL (no trailing slash). Required for webhooks + signature checks. */
  publicBaseUrl: optional('PUBLIC_BASE_URL').replace(/\/$/, ''),

  twilio: {
    accountSid: optional('TWILIO_ACCOUNT_SID'),
    authToken: optional('TWILIO_AUTH_TOKEN'),
    /** E.164; doubles as the public dial-in number. */
    phoneNumber: optional('TWILIO_PHONE_NUMBER'),
  },

  gemini: {
    apiKey: optional('GEMINI_API_KEY'),
    /** Confirm id against Gemini docs during M1 (see docs/MILESTONES.md). */
    model: optional('GEMINI_MODEL', 'gemini-3.5-flash-lite'),
  },

  security: {
    /** Salt for SHA-256 phone hashing. Raw numbers are never stored or logged. */
    phoneHashSalt: optional('PHONE_HASH_SALT'),
  },

  rateLimits: {
    callsPerNumberPerHour: optionalInt('RATE_LIMIT_CALLS_PER_NUMBER_PER_HOUR', 3),
    callsPerIpPerHour: optionalInt('RATE_LIMIT_CALLS_PER_IP_PER_HOUR', 5),
    globalDailyCallCap: optionalInt('GLOBAL_DAILY_CALL_CAP', 100),
    /** Comma-separated E.164 country prefixes; empty = allow all. */
    allowedCountryCodes: optional('ALLOWED_COUNTRY_CODES')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  },

  news: {
    refreshMinutes: optionalInt('NEWS_REFRESH_MINUTES', 30),
  },

  db: {
    path: optional('DATABASE_PATH', './data/screenout.db'),
  },
} as const;

/** True when the minimum secrets for live calls exist. Lets the scaffold boot for docs/UI work. */
export function hasLiveCallCredentials(): boolean {
  return Boolean(
    config.twilio.accountSid &&
      config.twilio.authToken &&
      config.twilio.phoneNumber &&
      config.gemini.apiKey &&
      config.publicBaseUrl &&
      config.security.phoneHashSalt,
  );
}

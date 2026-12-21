import type { NewsCategory } from '../characters/types.js';

export interface RawNewsItem {
  category: NewsCategory;
  title: string;
  summary: string;
  sourceName: string;
  url: string;
  publishedAt: string; // ISO
}

/**
 * Editorial safety filter (SPEC FR-24, ARCHITECTURE §8). Drop-biased: when in
 * doubt, drop. A missing story costs one call's news beat; a bad story costs
 * the demo.
 */
const DENY_PATTERNS: readonly RegExp[] = [
  // graphic violence & death detail
  /\b(massacre|mass shooting|gunman|behead|torture|war crime|airstrike kills|death toll|bodies found)\b/i,
  // suicide / self-harm
  /\b(suicide|self-harm|overdose)\b/i,
  // explicit content
  /\b(explicit|pornograph|sex tape|incest)\b/i,
  // hyper-partisan endorsement language
  /\b(endorse[sd]? (trump|biden|harris)|vote for|rigged election|stolen election)\b/i,
];

export function isSafeItem(item: Pick<RawNewsItem, 'title' | 'summary'>): boolean {
  const text = `${item.title}\n${item.summary}`;
  return !DENY_PATTERNS.some((re) => re.test(text));
}

/** Strip markup/scripts from RSS description fields and cap length. */
export function sanitizeText(input: string, maxLen = 500): string {
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

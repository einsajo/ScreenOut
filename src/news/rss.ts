import { readFile } from 'node:fs/promises';
import { XMLParser } from 'fast-xml-parser';
import type { NewsCategory } from '../characters/types.js';
import { isSafeItem, sanitizeText, type RawNewsItem } from './filter.js';

/** Feeds per ARCHITECTURE §8. Key maps to the stored category. */
export const FEEDS: ReadonlyArray<{ category: NewsCategory; url: string; sourceName: string }> = [
  { category: 'world', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', sourceName: 'BBC News - World' },
  { category: 'science', url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml', sourceName: 'BBC News - Science & Environment' },
  { category: 'sport', url: 'https://feeds.bbci.co.uk/sport/rss.xml', sourceName: 'BBC Sport' },
  { category: 'tech', url: 'https://feeds.arstechnica.com/arstechnica/index', sourceName: 'Ars Technica' },
  { category: 'science', url: 'https://www.nasa.gov/news-release/feed/', sourceName: 'NASA' },
  { category: 'world', url: 'https://feeds.npr.org/1001/rss.xml', sourceName: 'NPR' },
];

const FETCH_TIMEOUT_MS = 5_000;

interface RssItem {
  title?: string;
  link?: string;
  description?: string;
  pubDate?: string;
}

function asArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

/** Parses an RSS 2.0 document into raw items. Atom support: TODO(M3). */
export function parseRss(xml: string, category: NewsCategory, sourceName: string): RawNewsItem[] {
  const parser = new XMLParser({ ignoreAttributes: true, parseTagValue: false });
  const doc = parser.parse(xml) as { rss?: { channel?: { item?: RssItem | RssItem[] } } };
  const items = asArray(doc.rss?.channel?.item);

  const out: RawNewsItem[] = [];
  for (const item of items) {
    const title = sanitizeText(String(item.title ?? ''), 200);
    const url = String(item.link ?? '').trim();
    if (!title || !url.startsWith('http')) continue;
    const published = Date.parse(String(item.pubDate ?? ''));
    out.push({
      category,
      title,
      summary: sanitizeText(String(item.description ?? '')),
      sourceName,
      url,
      publishedAt: Number.isNaN(published) ? new Date().toISOString() : new Date(published).toISOString(),
    });
  }
  return out;
}

/** Fetches one feed; returns null on any failure (caller treats as outage). */
export async function fetchFeed(feed: { category: NewsCategory; url: string; sourceName: string }): Promise<RawNewsItem[] | null> {
  try {
    const res = await fetch(feed.url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { 'user-agent': 'screenout-news-poller/0.1 (+https://github.com/einsajo/ScreenOut)' },
    });
    if (!res.ok) return null;
    return parseRss(await res.text(), feed.category, feed.sourceName);
  } catch {
    return null;
  }
}

export interface RefreshResult {
  fetched: RawNewsItem[];
  /** True when every feed failed and the fallback bank should be used (SPEC FR-25). */
  totalOutage: boolean;
}

/** Polls all feeds in parallel and applies the editorial safety filter. */
export async function refreshNews(): Promise<RefreshResult> {
  const results = await Promise.all(FEEDS.map(fetchFeed));
  const fetched = results.flat().filter((i): i is RawNewsItem => i !== null);
  const totalOutage = results.every((r) => r === null);
  return { fetched: fetched.filter(isSafeItem), totalOutage };
}

export interface FallbackNewsFile {
  items: Array<RawNewsItem & { is_safe: boolean }>;
}

/** Loads the bundled fallback bank (SPEC FR-25). Items are pre-verified safe. */
export async function loadFallbackNews(path: string): Promise<RawNewsItem[]> {
  const parsed = JSON.parse(await readFile(path, 'utf8')) as FallbackNewsFile;
  return parsed.items
    .filter((i) => i.is_safe)
    .map(({ is_safe: _ignored, ...item }) => item);
}

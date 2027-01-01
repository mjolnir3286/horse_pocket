import * as chrono from 'chrono-node';
import { XMLParser } from 'fast-xml-parser';
import type { UpcomingReleaseLead } from '../types/dailyLists';
import type { PlatformId } from '../types/streaming';
import {
  computeAvailabilityStatus,
  extractQuotedTitles,
  leadId,
  polishTitle,
  stripHtml,
} from '../../daily-lists/titleUtils';

/*
 * Turns the raw text of an RSS or Atom feed into Upcoming leads. It does no network work: the caller
 * fetches the text (for user-added feeds, through the relay, #170). It was the daily list script's feed parser
 * until the central feeds were removed (#169), and is kept unchanged for the user-configured feeds.
 * Leads that come from here are not matched to TVmaze yet.
 */

const PLATFORM_MATCHERS: Array<{ id: PlatformId; name: string; patterns: RegExp[] }> = [
  { id: 'netflix', name: 'Netflix', patterns: [/\bnetflix\b/i] },
  { id: 'disney-plus', name: 'Disney+', patterns: [/\bdisney\+/i, /\bdisney plus\b/i] },
  { id: 'hulu', name: 'Hulu', patterns: [/\bhulu\b/i] },
  {
    id: 'prime-video',
    name: 'Amazon Prime Video',
    patterns: [/\bprime video\b/i, /\bamazon prime\b/i],
  },
  {
    id: 'max',
    name: 'HBO Max (Max)',
    patterns: [/\bhbo max\b/i, /\bstreaming on max\b/i, /\bcoming to max\b/i, /\bon max\b/i, /\bmax's\b/i],
  },
  { id: 'apple-tv-plus', name: 'Apple TV+', patterns: [/\bapple tv\+?\b/i] },
  { id: 'peacock', name: 'Peacock', patterns: [/\bpeacock\b/i] },
  { id: 'paramount-plus', name: 'Paramount+', patterns: [/\bparamount\+/i, /\bparamount plus\b/i] },
];

const KEYWORD_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'season premiere', regex: /\bseason\s+\d*\s*premiere\b|\bseason premiere\b/i },
  { label: 'series premiere', regex: /\bseries premiere\b/i },
  { label: 'premieres', regex: /\bpremieres?\b/i },
  { label: 'new season', regex: /\bnew season\b|\bseason\s+\d+\b/i },
  { label: 'release date', regex: /\brelease date\b|\bpremiere date\b/i },
  { label: 'coming to platform', regex: /\bcoming to (netflix|hulu|disney|prime|max|hbo|apple|peacock|paramount)/i },
  { label: 'returns', regex: /\breturns\b/i },
];

const VAGUE_DATE_REGEX =
  /\b(this\s+(?:spring|summer|fall|autumn|winter|week|month)|early\s+202\d|late\s+202\d|mid-?202\d|coming\s+soon|next\s+(?:year|month|season|week)|spring\s+202\d|summer\s+202\d|fall\s+202\d|winter\s+202\d)\b/i;

const EXPLICIT_MONTH_REGEX =
  /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i;

export function cleanHeadline(raw: string): string {
  // Strip a trailing " - Publisher Name"
  return raw.replace(/\s+-\s+[^-]{2,45}$/, '').trim();
}

export function detectPlatform(text: string): { id: PlatformId | 'unknown'; name: string } {
  for (const p of PLATFORM_MATCHERS) {
    if (p.patterns.some((re) => re.test(text))) {
      return { id: p.id, name: p.name };
    }
  }
  return { id: 'unknown', name: 'Multi / Unspecified' };
}

export function extractShowTitle(headline: string): string {
  const cleaned = cleanHeadline(headline);
  let extracted = cleaned;

  // 1. Quoted title: ‘Title’, 'Title', “Title”, "Title"
  const quoteMatch = cleaned.match(/[‘'“"]([^’'"”]{2,55})[’'"”]/);
  if (quoteMatch && quoteMatch[1]) {
    const candidate = quoteMatch[1].trim();
    if (!/^(season|premiere|release date|new season)$/i.test(candidate)) {
      extracted = candidate;
    }
  } else {
    // 2. "<Title> Season <N>" or "<Title> Premieres" or "<Title> Sets ... Date"
    const beforeSeason = cleaned.match(
      /^(.{2,55}?)\s+(?:Season\s+\d+|Series\s+Premiere|Season\s+Premiere|Premieres|Sets\s+.*?(?:Premiere|Release)|Release\s+Date|Returns\s+(?:With|For|To))/i
    );
    if (beforeSeason && beforeSeason[1]) {
      extracted = beforeSeason[1].replace(/^[:\-–—\s]+|[:\-–—\s]+$/g, '').trim();
    } else {
      // 3. Before colon / dash if concise
      const colonSplit = cleaned.split(/[:|–—]/)[0]?.trim();
      if (colonSplit && colonSplit.length >= 3 && colonSplit.length <= 45) {
        extracted = colonSplit;
      } else {
        extracted = cleaned.slice(0, 52);
      }
    }
  }

  return polishTitle(extracted);
}

export function extractDateInfo(
  cleanedText: string,
  refDate: Date
): {
  extractedDateText: string | null;
  parsedDateIso: string | null;
  datePrecision: 'exact' | 'vague' | 'none';
} {
  const results = chrono.parse(cleanedText, refDate, { forwardDate: true });

  for (const res of results) {
    const hasMonth = res.start.isCertain('month');
    const hasDay = res.start.isCertain('day');
    // Only treat as exact calendar date if an explicit month name or numeric date is present
    const hasCalendarMonthOrSlash =
      EXPLICIT_MONTH_REGEX.test(res.text) || /\b\d{1,2}\/\d{1,2}/.test(res.text);
    if (hasMonth && hasDay && hasCalendarMonthOrSlash) {
      const d = res.start.date();
      return {
        extractedDateText: res.text,
        parsedDateIso: d.toISOString().slice(0, 10),
        datePrecision: 'exact',
      };
    }
  }

  const vagueMatch = cleanedText.match(VAGUE_DATE_REGEX);
  if (vagueMatch) {
    return {
      extractedDateText: vagueMatch[0],
      parsedDateIso: null,
      datePrecision: 'vague',
    };
  }

  for (const res of results) {
    if (EXPLICIT_MONTH_REGEX.test(res.text) || /\b202\d\b/.test(res.text)) {
      return {
        extractedDateText: res.text,
        parsedDateIso: null,
        datePrecision: 'vague',
      };
    }
  }

  return {
    extractedDateText: null,
    parsedDateIso: null,
    datePrecision: 'none',
  };
}

/** Raw items (RSS `item` or Atom `entry`) from the feed text. Throws if the text is not XML. */
export function parseFeedItems(xml: string): Array<Record<string, unknown>> {
  const parser = new XMLParser({ ignoreAttributes: false });
  const parsed = parser.parse(xml) as {
    rss?: { channel?: { item?: unknown } };
    feed?: { entry?: unknown };
  };

  const rawItems = parsed.rss?.channel?.item ?? parsed.feed?.entry ?? [];
  const list = Array.isArray(rawItems) ? rawItems : [rawItems];
  return list as Array<Record<string, unknown>>;
}

function asString(val: unknown): string {
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && '#text' in val) {
    return String((val as Record<string, unknown>)['#text'] ?? '');
  }
  return '';
}

/** Leads for one feed's items. A headline that quotes several titles gives one lead per title. */
export function itemsToLeads(
  items: Array<Record<string, unknown>>,
  sourceName: string,
  now = new Date()
): UpcomingReleaseLead[] {
  const leads: UpcomingReleaseLead[] = [];

  for (const raw of items) {
    const rawTitle = stripHtml(asString(raw.title));
    const cleanedHeadline = cleanHeadline(rawTitle);
    const rawDesc = stripHtml(asString(raw.description ?? raw.summary));
    const cleanDesc = cleanHeadline(rawDesc);
    const link =
      asString(raw.link) ||
      (raw.link && typeof raw.link === 'object' && '@_href' in raw.link
        ? String((raw.link as Record<string, unknown>)['@_href'])
        : '');
    const pubDateStr = asString(raw.pubDate ?? raw.published ?? raw.updated);
    const pubDate = pubDateStr ? new Date(pubDateStr) : now;
    const refDate = Number.isNaN(pubDate.getTime()) ? now : pubDate;

    const combinedText = `${cleanedHeadline}. ${cleanDesc}`;
    const matchedKeywords = KEYWORD_PATTERNS.filter((k) => k.regex.test(combinedText)).map((k) => k.label);
    const platform = detectPlatform(combinedText);

    if (matchedKeywords.length === 0) continue;
    if (platform.id === 'unknown' && matchedKeywords.length < 2) continue;

    const quoted = extractQuotedTitles(cleanedHeadline);
    const titles = quoted.length >= 2 ? quoted : [extractShowTitle(rawTitle)];
    const dateInfo = extractDateInfo(combinedText, refDate);

    for (const showTitle of titles) {
      let score = 0.2;
      score += Math.min(0.25, matchedKeywords.length * 0.12);
      if (platform.id !== 'unknown') score += 0.25;
      if (showTitle.length >= 3 && showTitle.length <= 45) score += 0.12;
      if (dateInfo.datePrecision === 'exact') score += 0.2;
      else if (dateInfo.datePrecision === 'vague') score += 0.06;

      const nowIso = refDate.toISOString();
      const id = leadId(showTitle, platform.id) || `lead-${leads.length}`;
      leads.push({
        id,
        showTitle,
        platformId: platform.id,
        platformName: platform.name,
        rawHeadline: rawTitle,
        sourceName,
        sourceUrl: link,
        publishedAt: nowIso,
        firstSeenAt: nowIso,
        lastSeenAt: nowIso,
        extractedDateText: dateInfo.extractedDateText,
        parsedDateIso: dateInfo.parsedDateIso,
        datePrecision: dateInfo.datePrecision,
        confirmationStatus: 'unconfirmed',
        availabilityStatus: computeAvailabilityStatus(dateInfo.parsedDateIso, now),
        confidenceScore: Number(Math.min(0.95, score).toFixed(2)),
        matchedKeywords,
      });
    }
  }

  return leads;
}

/** Feed text to leads in one step. */
export function parseFeed(xml: string, sourceName: string, now = new Date()): UpcomingReleaseLead[] {
  return itemsToLeads(parseFeedItems(xml), sourceName, now);
}

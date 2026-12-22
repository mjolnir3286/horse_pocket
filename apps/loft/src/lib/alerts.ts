/**
 * Loft's followed-author alerts (#331). On app open, or on Refresh in the shared Alerts sheet, works by
 * followed authors whose Open Library `last_modified_i` falls in the backward alerts range become
 * candidates, and the shared `mergeAlerts` folds them into the alert list: deleted alerts stay out,
 * listed alerts keep their read state, and new ones are unread.
 *
 * All alert state (alert items, the range, deleted alert IDs) is device-local in `localStorage` under
 * the `loft_` prefix, so Reset app data clears it. None of it is in backups.
 * Pure TypeScript apart from the shared helpers (imported from the pinned snapshot, like Couch), so
 * `node --test` can run it.
 */
import { isInAlertsWindow, normalizeAlertsRange, type AlertsRange } from '../../../../packages/shared/published/0.29.2/src/core/alertsRange.ts';
import { sanitizeDeletedAlertIds } from '../../../../packages/shared/published/0.29.2/src/core/alertsMerge.ts';
import { WORK_KEY_RE, cleanBook, type Book, type FollowedAuthor } from './books.ts';

/** An alert in Loft's Alerts sheet. The id is the work key, so a work is listed once. */
export interface LoftAlert {
  id: string;
  /** The book snapshot, for the row and for opening its detail sheet. */
  book: Book;
  /** `last_modified_i` in ms. */
  modifiedAt: number;
  read: boolean;
}

export const ALERTS_KEY = 'loft_alerts_v1';
/** localStorage key for the alerts range (#331). */
export const ALERTS_RANGE_KEY = 'loft_alerts_range_v1';
/** localStorage key for deleted alert IDs (#331). */
export const DELETED_ALERTS_KEY = 'loft_deleted_alerts_v1';

const MAX_ALERTS = 500;

/**
 * Alert candidates: works by a followed author whose `last_modified_i` is inside the range's backward
 * window, newest change first. Empty when the range is Off or nobody is followed.
 */
export function authorAlertCandidates(
  works: readonly Book[],
  follows: readonly FollowedAuthor[],
  range: AlertsRange,
  now: Date,
): LoftAlert[] {
  if (range === 'off' || follows.length === 0) return [];
  const followed = new Set(follows.map((f) => f.key));
  const seen = new Set<string>();
  const out: LoftAlert[] = [];
  for (const work of works) {
    if (!WORK_KEY_RE.test(work.key) || seen.has(work.key)) continue;
    if (!work.authors.some((a) => a.key !== null && followed.has(a.key))) continue;
    const modifiedAt = typeof work.lastModified === 'number' ? work.lastModified * 1000 : NaN;
    if (!isInAlertsWindow(modifiedAt, range, now, 'backward')) continue;
    const book = cleanBook(work);
    if (!book) continue;
    seen.add(work.key);
    out.push({ id: work.key, book, modifiedAt, read: false });
  }
  return out.sort((a, b) => b.modifiedAt - a.modifiedAt || (a.id < b.id ? -1 : 1));
}

/** Rebuilds saved alerts from known fields, dropping malformed ones and duplicates. */
export function cleanAlerts(raw: unknown): LoftAlert[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: LoftAlert[] = [];
  for (const item of raw.slice(0, MAX_ALERTS * 2)) {
    if (typeof item !== 'object' || item === null) continue;
    const a = item as Record<string, unknown>;
    const book = cleanBook(a.book);
    if (!book || typeof a.id !== 'string' || a.id !== book.key || seen.has(a.id)) continue;
    seen.add(a.id);
    out.push({ id: a.id, book, modifiedAt: typeof a.modifiedAt === 'number' && Number.isFinite(a.modifiedAt) ? a.modifiedAt : 0, read: a.read === true });
    if (out.length >= MAX_ALERTS) break;
  }
  return out;
}

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? undefined : (JSON.parse(raw) as unknown);
  } catch {
    return undefined;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: alerts are optional.
  }
}

export const readAlerts = (): LoftAlert[] => cleanAlerts(readJson(ALERTS_KEY));
export const writeAlerts = (alerts: readonly LoftAlert[]): void => writeJson(ALERTS_KEY, alerts.slice(0, MAX_ALERTS));

export const readAlertsRange = (): AlertsRange => normalizeAlertsRange(readJson(ALERTS_RANGE_KEY) ?? null);
export const writeAlertsRange = (range: AlertsRange): void => writeJson(ALERTS_RANGE_KEY, range);

export const readDeletedAlertIds = (): string[] => sanitizeDeletedAlertIds(readJson(DELETED_ALERTS_KEY));
export const writeDeletedAlertIds = (ids: readonly string[]): void => writeJson(DELETED_ALERTS_KEY, ids);

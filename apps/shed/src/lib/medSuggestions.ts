/**
 * Title suggestions for a tracked journal type (#194, #530).
 * Built from the journal entries already saved on the device: no new storage, no network.
 * Pure TypeScript so `node --test` can run it.
 */
import { fieldValue, medKey, type JournalEntry, type JournalType } from './journal.ts';

/** At most this many suggestions are shown. */
export const MED_SUGGESTION_LIMIT = 6;

export interface TitleSuggestion {
  /** The shared `medKey` of the title (trimmed, lowercased). Unique in the list. */
  key: string;
  /** The title as last saved. Picking the suggestion fills this in. */
  name: string;
  /** The most recent field values for this title. */
  values: Record<string, string>;
  /** Times logged, all days. */
  count: number;
  /** ISO time of the most recent entry. */
  lastAt: string;
}

/**
 * One suggestion per title logged for this type, grouped by `medKey`, most-logged first.
 * Ties go to the one logged most recently, then by name.
 */
export function buildTitleSuggestions(entries: readonly JournalEntry[], type: JournalType): TitleSuggestion[] {
  const byKey = new Map<string, TitleSuggestion>();
  for (const e of entries) {
    if (e.typeId !== type.id) continue;
    const key = medKey(e.title);
    if (!key) continue;
    let s = byKey.get(key);
    if (!s) {
      s = { key, name: e.title.trim(), values: {}, count: 0, lastAt: e.at };
      byKey.set(key, s);
    }
    s.count += 1;
    if (e.at >= s.lastAt) {
      s.lastAt = e.at;
      s.name = e.title.trim();
      const values: Record<string, string> = {};
      for (const field of type.fields) {
        const v = fieldValue(e, field.id).trim();
        if (v) values[field.id] = v;
      }
      s.values = values;
    }
  }
  return [...byKey.values()].sort(
    (a, b) => b.count - a.count || (a.lastAt < b.lastAt ? 1 : a.lastAt > b.lastAt ? -1 : 0) || a.name.localeCompare(b.name)
  );
}

/** Kept for older tests that still talk about medications. */
export const buildMedSuggestions = (entries: readonly JournalEntry[], type: JournalType) => buildTitleSuggestions(entries, type);

/**
 * Suggestions whose saved title starts with what was typed (ignoring case and outer spaces, by `medKey`),
 * from the first typed letter. Blank input gives none. Nothing is offered once the typed text is exactly a
 * saved title, since the title is already filled in.
 */
export function matchMedSuggestions(
  all: readonly TitleSuggestion[],
  typed: string,
  limit: number = MED_SUGGESTION_LIMIT
): TitleSuggestion[] {
  const q = medKey(typed);
  if (!q) return [];
  if (all.some((s) => s.key === q)) return [];
  return all.filter((s) => s.key.startsWith(q)).slice(0, Math.max(0, limit));
}

export const matchTitleSuggestions = matchMedSuggestions;

/** What the name field says to screen readers about the list. */
export function medSuggestionCountText(count: number): string {
  if (count <= 0) return '';
  return `${count} title ${count === 1 ? 'suggestion' : 'suggestions'}. Use the arrow keys to choose.`;
}

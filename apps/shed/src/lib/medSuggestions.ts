/**
 * Medication name suggestions for Add > Journal > Medication (#194).
 * Built from the journal entries already saved on the device: no new storage, no network.
 * Pure TypeScript so `node --test` can run it.
 */
import { medKey, type JournalEntry } from './journal.ts';

/** At most this many suggestions are shown. */
export const MED_SUGGESTION_LIMIT = 6;

export interface MedSuggestion {
  /** The shared `medKey` of the name (trimmed, lowercased), the same key At a glance and the colors use. Unique in the list. */
  key: string;
  /** The name as last saved. Picking the suggestion fills this in. */
  name: string;
  /** The most recent non-empty dose for this medication. Empty only if none of its entries has a dose. */
  dose: string;
  /** Times logged, all days. */
  count: number;
  /** ISO time of the most recent entry. */
  lastAt: string;
}

interface Built extends MedSuggestion {
  /** ISO time of the entry that `dose` came from, or empty. */
  doseAt: string;
}

/**
 * One suggestion per medication logged in the journal, grouped by the shared `medKey`, most-logged first.
 * Ties go to the one logged most recently, then by name.
 */
export function buildMedSuggestions(entries: readonly JournalEntry[]): MedSuggestion[] {
  const byKey = new Map<string, Built>();
  for (const e of entries) {
    if (e.kind !== 'medication') continue;
    const key = medKey(e.title);
    if (!key) continue;
    let s = byKey.get(key);
    if (!s) {
      s = { key, name: e.title.trim(), dose: '', doseAt: '', count: 0, lastAt: e.at };
      byKey.set(key, s);
    }
    s.count += 1;
    if (e.at > s.lastAt) {
      s.lastAt = e.at;
      s.name = e.title.trim();
    }
    const dose = e.dose.trim();
    if (dose && (!s.doseAt || e.at > s.doseAt)) {
      s.dose = dose;
      s.doseAt = e.at;
    }
  }
  return [...byKey.values()]
    .map((s): MedSuggestion => ({ key: s.key, name: s.name, dose: s.dose, count: s.count, lastAt: s.lastAt }))
    .sort(
      (a, b) => b.count - a.count || (a.lastAt < b.lastAt ? 1 : a.lastAt > b.lastAt ? -1 : 0) || a.name.localeCompare(b.name)
    );
}

/**
 * Suggestions whose saved name starts with what was typed (ignoring case and outer spaces, by `medKey`),
 * from the first typed letter. Blank input gives none. Nothing is offered once the typed text is exactly a
 * saved medication, since the name is already filled in.
 */
export function matchMedSuggestions(
  all: readonly MedSuggestion[],
  typed: string,
  limit: number = MED_SUGGESTION_LIMIT
): MedSuggestion[] {
  const q = medKey(typed);
  if (!q) return [];
  if (all.some((s) => s.key === q)) return [];
  return all.filter((s) => s.key.startsWith(q)).slice(0, Math.max(0, limit));
}

/** What the name field says to screen readers about the list. */
export function medSuggestionCountText(count: number): string {
  if (count <= 0) return '';
  return `${count} medication ${count === 1 ? 'suggestion' : 'suggestions'}. Use the arrow keys to choose.`;
}

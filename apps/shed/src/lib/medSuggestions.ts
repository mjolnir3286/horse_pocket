/**
 * Medication name suggestions for Add > Journal > Medication (#194).
 * Built from the journal entries already saved on the device: no new storage, no network.
 * Pure TypeScript so `node --test` can run it.
 */
import { medKey, type JournalEntry } from './journal.ts';

/** At most this many suggestions are shown. */
export const MED_SUGGESTION_LIMIT = 6;

export interface MedSuggestion {
  /** Folded name (lowercase, no spaces). Unique in the list. */
  key: string;
  /** The name as last saved. Picking the suggestion fills this in. */
  name: string;
  /** The dose on the most recent entry for this medication (may be empty). */
  dose: string;
  /** Times logged, all days. */
  count: number;
  /** ISO time of the most recent entry. */
  lastAt: string;
}

/**
 * The matching key: the shared `medKey` (trimmed, lowercased) with every space removed,
 * so "Vitamin D", "vitamin d" and "VitaminD" are the same medication for suggestions.
 */
export const medMatchKey = (name: string): string => medKey(name).replace(/\s+/g, '');

/**
 * One suggestion per medication logged in the journal, most-logged first.
 * Ties go to the one logged most recently, then by name.
 */
export function buildMedSuggestions(entries: readonly JournalEntry[]): MedSuggestion[] {
  const byKey = new Map<string, MedSuggestion>();
  for (const e of entries) {
    if (e.kind !== 'medication') continue;
    const key = medMatchKey(e.title);
    if (!key) continue;
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, { key, name: e.title.trim(), dose: e.dose, count: 1, lastAt: e.at });
    } else {
      prev.count += 1;
      if (e.at > prev.lastAt) {
        prev.lastAt = e.at;
        prev.name = e.title.trim();
        prev.dose = e.dose;
      }
    }
  }
  return [...byKey.values()].sort(
    (a, b) => b.count - a.count || (a.lastAt < b.lastAt ? 1 : a.lastAt > b.lastAt ? -1 : 0) || a.name.localeCompare(b.name)
  );
}

/**
 * Suggestions whose saved name starts with what was typed (ignoring case and spaces), from the
 * first typed letter. Blank input gives none. Nothing is offered once the typed text is exactly a saved
 * medication, since the name is already filled in.
 */
export function matchMedSuggestions(
  all: readonly MedSuggestion[],
  typed: string,
  limit: number = MED_SUGGESTION_LIMIT
): MedSuggestion[] {
  const q = medMatchKey(typed);
  if (!q) return [];
  if (all.some((s) => s.key === q)) return [];
  return all.filter((s) => s.key.startsWith(q)).slice(0, Math.max(0, limit));
}

/** What the name field says to screen readers about the list. */
export function medSuggestionCountText(count: number): string {
  if (count <= 0) return '';
  return `${count} medication ${count === 1 ? 'suggestion' : 'suggestions'}. Use the arrow keys to choose.`;
}

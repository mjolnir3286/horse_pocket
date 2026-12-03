/** Log again: turn a logged food or journal entry back into a filled-in form, dated today. Pure TypeScript so `node --test` can run it. */
import { NUTRIENT_KEYS, emptyNutrients, type Nutrients } from './nutrition.ts';
import { formFromJournalEntry, toLocalInput, type JournalEntry, type JournalForm } from './journal.ts';
import type { FoodItem, LogEntry } from './storage.ts';

/**
 * The saved food a logged entry came from, matched by id and then by name. If it was deleted, a food is rebuilt
 * from the entry: the log keeps totals, so per-serving values are the totals divided by the servings eaten.
 */
export function foodForEntry(entry: LogEntry, foods: readonly FoodItem[]): FoodItem {
  const saved =
    foods.find((f) => f.id === entry.foodId) ?? foods.find((f) => f.name.toLowerCase() === entry.name.toLowerCase());
  if (saved) return saved;
  const per: Nutrients = emptyNutrients();
  const divisor = entry.servings > 0 ? entry.servings : 1;
  for (const key of NUTRIENT_KEYS) {
    const v = entry.nutrients[key];
    per[key] = v == null ? null : Math.round((v / divisor) * 100) / 100;
  }
  return {
    id: entry.foodId ?? entry.id,
    name: entry.name,
    servingSize: '',
    servingGrams: null,
    servingsPerContainer: null,
    per,
    createdAt: entry.createdAt,
    lastUsedAt: entry.createdAt,
  };
}

/**
 * Saved foods plus the foods that were logged but are no longer saved (deleted), rebuilt from their newest entry,
 * one per name. History search uses it so every food saved or logged can be found.
 */
export function foodsWithLogged(foods: readonly FoodItem[], log: readonly LogEntry[]): FoodItem[] {
  const known = new Set(foods.map((f) => f.name.trim().toLowerCase()));
  const ids = new Set(foods.map((f) => f.id));
  const extra = new Map<string, LogEntry>();
  for (const e of log) {
    const key = e.name.trim().toLowerCase();
    if (known.has(key) || (e.foodId && ids.has(e.foodId))) continue;
    const prev = extra.get(key);
    if (!prev || e.createdAt > prev.createdAt) extra.set(key, e);
  }
  return [...foods, ...[...extra.values()].map((e) => foodForEntry(e, []))];
}

/** A journal entry's fields with the date and time set to now. Both stay editable. */
export const journalFormAgain = (entry: JournalEntry, now: Date = new Date()): JournalForm => ({
  ...formFromJournalEntry(entry),
  when: toLocalInput(now),
});

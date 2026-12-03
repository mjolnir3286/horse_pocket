/**
 * Local header-search helpers for Shed's History, Plan, and saved-food lists.
 * Only type imports from `@hp/shared`, so `node --test` can run this file.
 */
import type { ListQuery } from '@hp/shared';
import type { FoodItem, LogEntry } from './storage.ts';

/** Match a food, log entry, or plan item by its name. */
export function foodNameText(item: { name: string }): readonly (string | null | undefined)[] {
  return [item.name];
}

/** Filter a day's logged or planned foods by name. Keeps the list's existing order. */
export function byNameQuery<T extends { name: string }>(query: string): ListQuery<T> {
  return { query, textOf: foodNameText };
}

/** Every food ever added, saved or logged: filter by name, then most recently used first. History search lists these. */
export function savedFoodsQuery(query: string): ListQuery<FoodItem> {
  return {
    query,
    textOf: foodNameText,
    compare: (a, b) => (a.lastUsedAt < b.lastUsedAt ? 1 : a.lastUsedAt > b.lastUsedAt ? -1 : 0),
  };
}

/** Typing this many letters in the Name field starts the suggestions. */
export const SUGGEST_MIN_LETTERS = 3;
export const SUGGEST_MAX = 5;

const fold = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * Saved foods for the Name field once there are 3 letters: up to 5 whose name contains the text,
 * the most logged first, then the most recent. Counts come from the log, by food id.
 */
export function suggestFoods(foods: readonly FoodItem[], log: readonly LogEntry[], text: string): FoodItem[] {
  const needle = fold(text.trim());
  if (needle.length < SUGGEST_MIN_LETTERS) return [];
  const counts = new Map<string, number>();
  for (const e of log) if (e.foodId) counts.set(e.foodId, (counts.get(e.foodId) ?? 0) + 1);
  return foods
    .filter((f) => fold(f.name).includes(needle))
    .sort(
      (a, b) =>
        (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) ||
        (a.lastUsedAt < b.lastUsedAt ? 1 : a.lastUsedAt > b.lastUsedAt ? -1 : 0)
    )
    .slice(0, SUGGEST_MAX);
}

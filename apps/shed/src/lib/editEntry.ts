/**
 * Editing a logged food. The log keeps the totals eaten, so the form edits those totals directly.
 * Pure TypeScript so `node --test` can run it.
 */
import { dayKey, parseDayKey } from './dates.ts';
import { emptyNutrients, NUTRIENT_KEYS, scaleNutrients, type NutrientKey } from './nutrition.ts';
import type { FoodItem, LogEntry, Meal } from './storage.ts';
import type { StoredTags } from './tags.ts';

export interface EditForm {
  name: string;
  amountText: string;
  nutrients: Record<NutrientKey, string>;
  meal: Meal;
  date: string;
}

export type EditResult = { ok: true; entry: LogEntry } | { ok: false; error: string; field: 'name' | 'calories' | 'nutrients' | 'date' };

export function formFromEntry(entry: LogEntry): EditForm {
  const nutrients = {} as Record<NutrientKey, string>;
  for (const key of NUTRIENT_KEYS) nutrients[key] = entry.nutrients[key] == null ? '' : String(entry.nutrients[key]);
  return { name: entry.name, amountText: entry.amountText, nutrients, meal: entry.meal, date: entry.date };
}

/** Blank is unknown (null). Anything else must be a number of zero or more. */
function parseValue(text: string): number | null | undefined {
  const t = text.trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

const isRealDay = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) && dayKey(parseDayKey(date)) === date;

/** Check the form and return the updated entry. Id, food link, servings, and created time are kept. */
export function applyEdit(entry: LogEntry, form: EditForm, today: string): EditResult {
  const name = form.name.trim();
  if (!name) return { ok: false, error: 'Give the food a name.', field: 'name' };
  if (!isRealDay(form.date) || form.date > today) {
    return { ok: false, error: 'Pick a day that is today or earlier.', field: 'date' };
  }
  const nutrients = emptyNutrients();
  for (const key of NUTRIENT_KEYS) {
    const value = parseValue(form.nutrients[key]);
    if (value === undefined) return { ok: false, error: 'Use numbers of zero or more for the values.', field: 'nutrients' };
    nutrients[key] = value;
  }
  if (nutrients.calories == null) return { ok: false, error: 'Enter the calories.', field: 'calories' };
  return {
    ok: true,
    entry: { ...entry, name, amountText: form.amountText.trim(), nutrients, meal: form.meal, date: form.date },
  };
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const sameNutrients = (a: LogEntry['nutrients'], b: LogEntry['nutrients']) => NUTRIENT_KEYS.every((k) => a[k] === b[k]);

/**
 * Saving an edit to a logged food also updates the saved food, and every other day it was logged picks up the change.
 * The name, nutrients (as per serving: the edited totals divided by the servings eaten) and tags go to the saved food.
 * Servings, amount, meal, and day stay per entry. Entries with no food link are matched by name. If the saved food
 * is gone, only the edited entry changes.
 */
export function propagateFoodEdit(
  before: LogEntry,
  after: LogEntry,
  foods: readonly FoodItem[],
  log: readonly LogEntry[],
  tags?: StoredTags
): { foods: FoodItem[]; log: LogEntry[] } {
  const food = foods.find((f) => f.id === before.foodId) ?? foods.find((f) => sameName(f.name, before.name));
  if (!food) return { foods: [...foods], log: log.map((e) => (e.id === after.id ? after : e)) };

  const totalsChanged = !sameNutrients(before.nutrients, after.nutrients);
  const per = totalsChanged ? scaleNutrients(after.nutrients, 1 / (after.servings > 0 ? after.servings : 1)) : food.per;
  const next: FoodItem = { ...food, name: after.name, per, ...(tags ? { tags } : {}) };

  const nextLog = log.map((e) => {
    if (e.id === after.id) return { ...after, foodId: food.id };
    const linked = e.foodId === food.id || (e.foodId == null && sameName(e.name, before.name));
    if (!linked) return e;
    return {
      ...e,
      foodId: food.id,
      name: after.name,
      nutrients: totalsChanged ? scaleNutrients(per, e.servings) : e.nutrients,
    };
  });
  return { foods: foods.map((f) => (f.id === food.id ? next : f)), log: nextLog };
}

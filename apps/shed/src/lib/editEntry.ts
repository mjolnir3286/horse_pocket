/**
 * Editing a logged food. The log keeps the totals eaten, so the form edits those totals directly.
 * Pure TypeScript so `node --test` can run it.
 */
import { dayKey, parseDayKey } from './dates.ts';
import { emptyNutrients, NUTRIENT_KEYS, type NutrientKey } from './nutrition.ts';
import type { LogEntry, Meal } from './storage.ts';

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

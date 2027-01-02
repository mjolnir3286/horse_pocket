/**
 * Food tags: one meal type per saved food. Pure TypeScript so `node --test` can run it.
 *
 * Tags live on the saved food, not on the log, so one edit updates the food everywhere. A food saved
 * before tags existed has none stored; they are worked out when it is read, with no migration.
 * Stored food-type values are ignored.
 */
import type { FoodItem, LogEntry, Meal } from './storage.ts';

const MEAL_KEYS: readonly Meal[] = ['breakfast', 'lunch', 'dinner', 'snacks'];

/** Meal tag, always set once resolved. `meal` uses the log's meal names, so "snack" is `snacks`. */
export interface FoodTags {
  meal: Meal;
}

/** What is stored on a food. Meal can be missing on an older food. Stored `type` is ignored. */
export type StoredTags = Partial<FoodTags>;

export const isMealTag = (v: unknown): v is Meal => MEAL_KEYS.includes(v as Meal);

/** Rebuilds the stored tags from known values only. Anything unknown is dropped. */
export function cleanTags(v: unknown): StoredTags | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  const o = v as Record<string, unknown>;
  const out: StoredTags = {};
  if (isMealTag(o.meal)) out.meal = o.meal;
  return out.meal ? out : undefined;
}

/** The meal each food was first logged under, so an older food gets the meal it started with. */
export function firstMealByFood(log: readonly LogEntry[]): Map<string, Meal> {
  const first = new Map<string, LogEntry>();
  for (const e of log) {
    if (!e.foodId) continue;
    const prev = first.get(e.foodId);
    if (!prev || e.createdAt < prev.createdAt) first.set(e.foodId, e);
  }
  return new Map([...first].map(([id, e]) => [id, e.meal]));
}

/** A food's meal tag with any missing part filled in (a stored tag always wins). */
export function resolveTags(food: Pick<FoodItem, 'id' | 'tags'>, firstMeals: ReadonlyMap<string, Meal>): FoodTags {
  return {
    meal: food.tags?.meal ?? firstMeals.get(food.id) ?? 'snacks',
  };
}

export const mealTagLabel = (meal: Meal): string => (meal === 'snacks' ? 'Snack' : meal.charAt(0).toUpperCase() + meal.slice(1));

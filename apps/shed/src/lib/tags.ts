/**
 * Food tags: one meal type and one food type per saved food. Pure TypeScript so `node --test` can run it.
 *
 * Tags live on the saved food, not on the log, so one edit updates the food everywhere. A food saved
 * before tags existed has none stored; they are worked out when it is read, with no migration.
 */
import type { Nutrients } from './nutrition.ts';
import type { FoodItem, LogEntry, Meal } from './storage.ts';

export type FoodType = 'protein' | 'veggie' | 'grain' | 'side';

export const FOOD_TYPES: { key: FoodType; label: string }[] = [
  { key: 'protein', label: 'Protein' },
  { key: 'veggie', label: 'Veggie' },
  { key: 'grain', label: 'Grain' },
  { key: 'side', label: 'Side' },
];

const MEAL_KEYS: readonly Meal[] = ['breakfast', 'lunch', 'dinner', 'snacks'];

/** Both tags, always set once resolved. `meal` uses the log's meal names, so "snack" is `snacks`. */
export interface FoodTags {
  meal: Meal;
  type: FoodType;
}

/** What is stored on a food. Either part can be missing on an older food. */
export type StoredTags = Partial<FoodTags>;

export const isFoodType = (v: unknown): v is FoodType => FOOD_TYPES.some((t) => t.key === v);
export const isMealTag = (v: unknown): v is Meal => MEAL_KEYS.includes(v as Meal);

/** Rebuilds the stored tags from known values only. Anything unknown is dropped. */
export function cleanTags(v: unknown): StoredTags | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  const o = v as Record<string, unknown>;
  const out: StoredTags = {};
  if (isMealTag(o.meal)) out.meal = o.meal;
  if (isFoodType(o.type)) out.type = o.type;
  return out.meal || out.type ? out : undefined;
}

/**
 * A guess from the label, per serving. Protein: much of the energy is protein. Veggie: light, fibrous,
 * and low in fat and protein. Grain: mostly starchy carbs with little sugar. Anything else, or any doubt, is a side.
 */
export function guessFoodType(per: Nutrients): FoodType {
  const calories = per.calories ?? 0;
  const protein = per.protein ?? 0;
  const carbs = per.carbs ?? 0;
  const fat = per.fat ?? 0;
  const fiber = per.fiber ?? 0;
  const sugar = per.sugar ?? 0;
  const energy = protein * 4 + carbs * 4 + fat * 9;
  if (calories <= 0 || energy <= 0) return 'side';
  if (protein >= 10 && (protein * 4) / energy >= 0.3) return 'protein';
  if (calories <= 80 && fiber >= 2 && fat <= 3 && protein < 6) return 'veggie';
  if (carbs >= 15 && (carbs * 4) / energy >= 0.65 && sugar <= carbs * 0.25 && fat <= 8) return 'grain';
  return 'side';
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

/** A food's tags with any missing part filled in (a stored tag always wins). */
export function resolveTags(food: Pick<FoodItem, 'id' | 'per' | 'tags'>, firstMeals: ReadonlyMap<string, Meal>): FoodTags {
  return {
    meal: food.tags?.meal ?? firstMeals.get(food.id) ?? 'snacks',
    type: food.tags?.type ?? guessFoodType(food.per),
  };
}

export const mealTagLabel = (meal: Meal): string => (meal === 'snacks' ? 'Snack' : meal.charAt(0).toUpperCase() + meal.slice(1));
export const foodTypeLabel = (type: FoodType): string => FOOD_TYPES.find((t) => t.key === type)?.label ?? 'Side';

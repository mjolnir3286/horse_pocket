/**
 * Shed's meals (#444): a meal is a shared `NamedList` in one of the four meal slots (`category`), holding
 * saved food ids and each food's servings (`quantities`, 1 when missing). Pure TypeScript with no React,
 * so `node --test` can run it. Meals point at saved foods and never delete them: taking a food out of a
 * meal, or deleting a meal, leaves Saved foods as it is.
 */
import {
  addItemsToLists,
  buildListFile,
  createList,
  findListByName,
  mergeImportedItems,
  removeItemsFromList,
  sanitizeLists,
  setListItemQuantity,
  type NamedList,
  type SharedList,
} from '@hp/shared/lists';
import { newId } from '@hp/shared/ids';
import { formatAmount, scaleNutrients, sumNutrients } from './nutrition.ts';
import { MEALS, cleanFood, mealForNow, type FoodItem, type LogEntry, type Meal, type PlanEntry } from './storage.ts';

/** What a meal file is for; only a Shed meal file imports as a meal. */
export const MEAL_LIST_TYPE = 'meal';
/** What a saved foods file is for. */
export const SAVED_FOODS_LIST_TYPE = 'saved-foods';

export const MEAL_SLOTS: readonly Meal[] = MEALS.map((m) => m.key);

export const isMealSlot = (v: unknown): v is Meal => MEAL_SLOTS.includes(v as Meal);

export const mealSlotLabel = (slot: Meal): string => MEALS.find((m) => m.key === slot)?.label ?? slot;

export const slotOf = (meal: NamedList): Meal => (isMealSlot(meal.category) ? meal.category : 'snacks');

/** Servings of one food in a meal: its saved amount, or 1. */
export const servingsIn = (meal: NamedList, foodId: string): number => {
  const q = meal.quantities?.[foodId];
  return typeof q === 'number' && Number.isFinite(q) && q > 0 ? q : 1;
};

/** Meals rebuilt from storage or a backup. Older backups have none. Meals without a slot go to Snacks. */
export function cleanMeals(raw: unknown, foodIds: Iterable<string>): NamedList[] {
  return sanitizeLists(raw, { itemIds: foodIds }).map((meal) => (isMealSlot(meal.category) ? meal : { ...meal, category: 'snacks' }));
}

export const mealsInSlot = (meals: readonly NamedList[], slot: Meal): NamedList[] => meals.filter((m) => slotOf(m) === slot);

/** The foods in a meal, in the meal's order, skipping any that are no longer saved. */
export function foodsInMeal(meal: NamedList, foods: readonly FoodItem[]): FoodItem[] {
  const byId = new Map(foods.map((f) => [f.id, f]));
  return meal.itemIds.flatMap((id) => (byId.has(id) ? [byId.get(id) as FoodItem] : []));
}

export const addFoodsToMeals = (meals: readonly NamedList[], mealIds: readonly string[], foodIds: readonly string[]): NamedList[] =>
  addItemsToLists(meals, mealIds, foodIds);

/** Takes foods out of one meal. The saved foods stay saved. */
export const removeFoodsFromMeal = (meals: readonly NamedList[], mealId: string, foodIds: readonly string[]): NamedList[] =>
  removeItemsFromList(meals, mealId, foodIds).lists;

export const setMealServings = (meals: readonly NamedList[], mealId: string, foodId: string, servings: number): NamedList[] =>
  setListItemQuantity(meals, mealId, foodId, servings);

/** Log entries for every food in a meal, for `date` under the meal's slot. */
export function logEntriesForMeal(meal: NamedList, foods: readonly FoodItem[], date: string, now: Date = new Date()): LogEntry[] {
  return foodsInMeal(meal, foods).map((food, i) => {
    const servings = servingsIn(meal, food.id);
    return {
      id: newId(),
      date,
      meal: slotOf(meal),
      foodId: food.id,
      name: food.name,
      servings,
      amountText: formatAmount(servings, 'servings'),
      nutrients: scaleNutrients(food.per, servings),
      createdAt: new Date(now.getTime() + i).toISOString(),
    };
  });
}

/** Plan entries for every food in a saved meal, for `date` under `slot`, each with its servings in the meal. Foods no longer saved are skipped. */
export function planItemsForMeal(meal: NamedList, foods: readonly FoodItem[], date: string, slot: Meal): Omit<PlanEntry, 'id' | 'createdAt'>[] {
  return foodsInMeal(meal, foods).map((food) => {
    const servings = servingsIn(meal, food.id);
    return {
      date,
      meal: slot,
      foodId: food.id,
      name: food.name,
      servings,
      amountText: formatAmount(servings, 'servings'),
      nutrients: scaleNutrients(food.per, servings),
    };
  });
}

/** A saved meal's totals, using each food's servings in the meal. */
export function mealTotals(meal: NamedList, foods: readonly FoodItem[]) {
  const items = foodsInMeal(meal, foods);
  return { count: items.length, nutrients: sumNutrients(items.map((f) => scaleNutrients(f.per, servingsIn(meal, f.id)))) };
}

const foldName = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * Saved meals for Plan's Meals list: those in `slot` first, then the rest, each group by name.
 * `query` keeps meals whose name contains it.
 */
export function planMealChoices(meals: readonly NamedList[], slot: Meal, query: string): { inSlot: NamedList[]; other: NamedList[] } {
  const needle = foldName(query.trim());
  const byName = (a: NamedList, b: NamedList) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  const matching = meals.filter((m) => !needle || foldName(m.name).includes(needle));
  return {
    inSlot: matching.filter((m) => slotOf(m) === slot).sort(byName),
    other: matching.filter((m) => slotOf(m) !== slot).sort(byName),
  };
}

/** Saved foods a meal doesn't have yet, most recently used first, optionally filtered by name. */
export function foodsNotInMeal(meal: NamedList, foods: readonly FoodItem[], query: string): FoodItem[] {
  const inMeal = new Set(meal.itemIds);
  const needle = foldName(query.trim());
  return foods
    .filter((f) => !inMeal.has(f.id) && (!needle || foldName(f.name).includes(needle)))
    .sort((a, b) => (a.lastUsedAt < b.lastUsedAt ? 1 : a.lastUsedAt > b.lastUsedAt ? -1 : 0));
}

/** A food as a share file carries it: its label values, with nothing about when it was used. */
export type SharedFood = Pick<FoodItem, 'id' | 'name' | 'servingSize' | 'servingGrams' | 'servingsPerContainer' | 'per'> &
  Pick<FoodItem, 'tags' | 'barcode'>;

export function toSharedFood(f: FoodItem): SharedFood {
  return {
    id: f.id,
    name: f.name,
    servingSize: f.servingSize,
    servingGrams: f.servingGrams,
    servingsPerContainer: f.servingsPerContainer,
    per: f.per,
    ...(f.tags ? { tags: f.tags } : {}),
    ...(f.barcode ? { barcode: f.barcode } : {}),
  };
}

/** A food in a meal file: the food plus its servings in that meal. */
export type SharedMealFood = SharedFood & { servings: number };

export function parseSharedFood(raw: unknown): SharedFood | null {
  const food = cleanFood(raw);
  return food ? toSharedFood(food) : null;
}

export function parseSharedMealFood(raw: unknown): SharedMealFood | null {
  const food = parseSharedFood(raw);
  if (!food) return null;
  const s = (raw as { servings?: unknown }).servings;
  return { ...food, servings: typeof s === 'number' && Number.isFinite(s) && s > 0 ? s : 1 };
}

export function mealFile(meal: NamedList, foods: readonly FoodItem[], app: string) {
  return buildListFile<SharedMealFood>({
    app,
    listType: MEAL_LIST_TYPE,
    name: meal.name,
    category: slotOf(meal),
    items: foodsInMeal(meal, foods).map((f) => ({ ...toSharedFood(f), servings: servingsIn(meal, f.id) })),
  });
}

/** What makes two foods the same when merging: the barcode, else the name (ignoring case). */
export const foodKey = (f: Pick<FoodItem, 'name' | 'barcode'>): string =>
  f.barcode ? `b:${f.barcode}` : `n:${f.name.trim().toLowerCase()}`;

/**
 * Merges foods from a share file into Saved foods: foods already saved (same barcode, or same name) are
 * reused as they are, and missing ones are added. Returns the saved id for each imported entry, in order.
 */
export function mergeFoods(foods: readonly FoodItem[], imported: readonly SharedFood[], now: Date = new Date()) {
  const merged = mergeImportedItems<FoodItem, SharedFood>({
    items: foods,
    imported,
    getId: (f) => f.id,
    getKey: foodKey,
    getImportKey: foodKey,
    createItem: (food: SharedFood & { servings?: number }, id) => {
      const entry = { ...food };
      delete entry.servings;
      return { ...entry, id, createdAt: now.toISOString(), lastUsedAt: now.toISOString() };
    },
  });
  // New foods go on top, newest first, like a food added by hand.
  const idByKey = new Map(merged.items.map((f) => [foodKey(f), f.id]));
  const ids = imported.map((entry) => idByKey.get(foodKey(entry)) as string);
  return { foods: [...merged.added].reverse().concat(foods), added: merged.added, ids };
}

/**
 * Merges one shared meal: missing foods are added to Saved foods, and the meal is made in its slot (or
 * the file's slot is missing: `fallbackSlot`), or the same-named meal in that slot gets the missing foods.
 * Nothing already saved is changed or removed.
 */
export function mergeImportedMeal(
  foods: readonly FoodItem[],
  meals: readonly NamedList[],
  shared: SharedList<SharedMealFood>,
  fallbackSlot: Meal = mealForNow(),
  now: Date = new Date()
): { foods: FoodItem[]; addedFoods: FoodItem[]; meals: NamedList[]; mealId: string | null } {
  const slot: Meal = isMealSlot(shared.category) ? shared.category : fallbackSlot;
  const merged = mergeFoods(foods, shared.items, now);
  const servingsById = new Map<string, number>();
  shared.items.forEach((entry, i) => {
    const id = merged.ids[i];
    if (id && !servingsById.has(id)) servingsById.set(id, entry.servings);
  });
  const withServings = (meal: NamedList): NamedList => {
    const quantities = { ...meal.quantities };
    for (const [id, s] of servingsById) if (meal.itemIds.includes(id) && quantities[id] === undefined && s !== 1) quantities[id] = s;
    return Object.keys(quantities).length ? { ...meal, quantities } : meal;
  };
  const existing = findListByName(meals, shared.name, slot);
  if (existing) {
    const next = addItemsToLists(meals, [existing.id], merged.ids).map((m) => (m.id === existing.id ? withServings(m) : m));
    return { foods: merged.foods, addedFoods: merged.added, meals: next, mealId: existing.id };
  }
  const made = createList(meals, shared.name, { category: slot, itemIds: merged.ids });
  if (!made) return { foods: [...foods], addedFoods: [], meals: [...meals], mealId: null };
  return { foods: merged.foods, addedFoods: merged.added, meals: made.lists.map((m) => (m.id === made.list.id ? withServings(m) : m)), mealId: made.list.id };
}

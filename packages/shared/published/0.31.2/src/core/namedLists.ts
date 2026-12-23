/**
 * Named custom lists (watchlists, readlists, note collections, meals) as plain data (0.30.0, #444).
 * A list only holds item ids, so an item's own state stays in one place. Every function returns new
 * data and leaves its input alone, so an app can keep the old arrays for Undo.
 */
import { newId } from './ids.ts';
import { isPlainRecord } from './backup/safety.ts';

export interface NamedList {
  id: string;
  name: string;
  /** Ids of the items on this list, in the order they were added. No duplicates. */
  itemIds: string[];
  /** Optional group, such as a meal's `'breakfast'`. Names only have to be unique within a category. */
  category?: string;
  /** Optional amount per item id, such as a food's servings in a meal. */
  quantities?: Record<string, number>;
}

/** The filter value for "All". Never a list id. */
export const ALL_LISTS = 'all';
export const MAX_LIST_NAME = 60;

/** Trims a name, collapses inner spaces, and limits its length. An empty result is not a valid name. */
export function cleanListName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, MAX_LIST_NAME).trim();
}

const unique = (ids: Iterable<string>) => [...new Set(ids)];

/** The list with this name in this category, ignoring case and extra spaces. */
export function findListByName(lists: readonly NamedList[], name: string, category?: string): NamedList | undefined {
  const key = cleanListName(name).toLowerCase();
  if (!key) return undefined;
  return lists.find((list) => list.category === category && cleanListName(list.name).toLowerCase() === key);
}

export interface CreateListOptions {
  id?: string;
  category?: string;
  itemIds?: readonly string[];
}

/** Adds a list at the end. `null` when the name is blank or already used in that category, or the id is taken. */
export function createList(
  lists: readonly NamedList[],
  name: string,
  options: CreateListOptions = {}
): { lists: NamedList[]; list: NamedList } | null {
  const clean = cleanListName(name);
  const id = options.id ?? newId();
  if (!clean || id === ALL_LISTS || findListByName(lists, clean, options.category)) return null;
  if (lists.some((list) => list.id === id)) return null;
  const list: NamedList = { id, name: clean, itemIds: unique(options.itemIds ?? []) };
  if (options.category !== undefined) list.category = options.category;
  return { lists: [...lists, list], list };
}

/** Renames a list. A blank or already-used name, or an unknown id, changes nothing. */
export function renameList(lists: readonly NamedList[], listId: string, name: string): NamedList[] {
  const clean = cleanListName(name);
  const target = lists.find((list) => list.id === listId);
  if (!target || !clean) return [...lists];
  const clash = findListByName(lists, clean, target.category);
  if (clash && clash.id !== listId) return [...lists];
  return lists.map((list) => (list.id === listId ? { ...list, name: clean } : list));
}

/** Deletes a list only. Its items stay in the app, under "All". */
export function deleteList(lists: readonly NamedList[], listId: string): NamedList[] {
  return lists.filter((list) => list.id !== listId);
}

/** Adds items to each chosen list. Items already on a list are not added twice. */
export function addItemsToLists(lists: readonly NamedList[], listIds: readonly string[], itemIds: readonly string[]): NamedList[] {
  const targets = new Set(listIds);
  return lists.map((list) => (targets.has(list.id) ? { ...list, itemIds: unique([...list.itemIds, ...itemIds]) } : list));
}

function withoutItems(list: NamedList, gone: ReadonlySet<string>): NamedList {
  if (!list.itemIds.some((id) => gone.has(id))) return list;
  const next: NamedList = { ...list, itemIds: list.itemIds.filter((id) => !gone.has(id)) };
  if (list.quantities) next.quantities = Object.fromEntries(Object.entries(list.quantities).filter(([id]) => !gone.has(id)));
  return next;
}

/**
 * Takes items off one list. `orphanedItemIds` are the ones that were on that list and are now on no
 * list at all: a watchlist, readlist, or note app deletes those from "All" too, with Undo. An item
 * still on another list stays. Meals ignore `orphanedItemIds`, so a saved food is never deleted.
 */
export function removeItemsFromList(
  lists: readonly NamedList[],
  listId: string,
  itemIds: readonly string[]
): { lists: NamedList[]; orphanedItemIds: string[] } {
  const gone = new Set(itemIds);
  const removed = unique(lists.find((list) => list.id === listId)?.itemIds.filter((id) => gone.has(id)) ?? []);
  const next = lists.map((list) => (list.id === listId ? withoutItems(list, gone) : list));
  const kept = new Set(next.flatMap((list) => list.itemIds));
  return { lists: next, orphanedItemIds: removed.filter((id) => !kept.has(id)) };
}

/** Takes items off every list, for when an app deletes them from "All". */
export function removeItemsFromAllLists(lists: readonly NamedList[], itemIds: readonly string[]): NamedList[] {
  const gone = new Set(itemIds);
  return lists.map((list) => withoutItems(list, gone));
}

/** Sets an item's amount on a list. Anything but a positive number clears it. */
export function setListItemQuantity(lists: readonly NamedList[], listId: string, itemId: string, quantity: number): NamedList[] {
  return lists.map((list) => {
    if (list.id !== listId || !list.itemIds.includes(itemId)) return list;
    const quantities = { ...list.quantities };
    if (Number.isFinite(quantity) && quantity > 0) quantities[itemId] = quantity;
    else delete quantities[itemId];
    return { ...list, quantities };
  });
}

/**
 * The items to show: every item once for `'all'` (or a list that no longer exists), or one list's
 * items in the list's order. Ids with no item are skipped.
 */
export function visibleItemsForList<T>(
  allItems: readonly T[],
  lists: readonly NamedList[],
  activeListId: string,
  getId: (item: T) => string = (item) => (item as { id: string }).id
): T[] {
  const byId = new Map<string, T>();
  for (const item of allItems) if (!byId.has(getId(item))) byId.set(getId(item), item);
  const list = activeListId === ALL_LISTS ? undefined : lists.find((entry) => entry.id === activeListId);
  if (!list) return [...byId.values()];
  return unique(list.itemIds).flatMap((id) => (byId.has(id) ? [byId.get(id) as T] : []));
}

/**
 * Rebuilds saved or imported lists from known fields, for storage loads and full backup imports.
 * Drops entries with no id or name, repeated ids, and (when `itemIds` is given) ids with no item.
 */
export function sanitizeLists(value: unknown, options: { itemIds?: Iterable<string>; categories?: readonly string[] } = {}): NamedList[] {
  if (!Array.isArray(value)) return [];
  const known = options.itemIds ? new Set(options.itemIds) : null;
  const seen = new Set<string>();
  const lists: NamedList[] = [];
  for (const raw of value) {
    if (!isPlainRecord(raw) || typeof raw.id !== 'string' || typeof raw.name !== 'string') continue;
    const name = cleanListName(raw.name);
    if (!name || !raw.id || raw.id === ALL_LISTS || seen.has(raw.id)) continue;
    const category = typeof raw.category === 'string' ? raw.category : undefined;
    if (options.categories && (category === undefined || !options.categories.includes(category))) continue;
    const itemIds = unique(
      (Array.isArray(raw.itemIds) ? raw.itemIds : []).filter((id): id is string => typeof id === 'string' && !!id && (!known || known.has(id)))
    );
    const list: NamedList = { id: raw.id, name, itemIds };
    if (category !== undefined) list.category = category;
    if (isPlainRecord(raw.quantities)) {
      const entries = Object.entries(raw.quantities).filter(
        ([id, amount]) => itemIds.includes(id) && typeof amount === 'number' && Number.isFinite(amount) && amount > 0
      );
      if (entries.length) list.quantities = Object.fromEntries(entries) as Record<string, number>;
    }
    seen.add(list.id);
    lists.push(list);
  }
  return lists;
}

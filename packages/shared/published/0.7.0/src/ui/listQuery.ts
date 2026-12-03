/**
 * Local list search, filter, and sort.
 *
 * Search matches text the app already loaded. It never calls the network.
 * The query is not saved, and it clears when the tab changes.
 * Each app supplies its own fields, chip values, and sort order.
 */

export type HeaderSearchMode = 'local' | 'online';

/** Placeholder on Watchlist, Readlist, History, and the other list tabs. */
export const LIST_SEARCH_PLACEHOLDER = 'Search this list';

/** Placeholder on Discover, where search runs online when submitted. */
export const DISCOVER_SEARCH_PLACEHOLDER = 'Discover something new';

export interface ChipOption<V extends string | number = string> {
  value: V;
  label: string;
}

export interface SortOption<K extends string = string> {
  value: K;
  label: string;
  /** Shown when the row is narrow. Falls back to `label`. */
  shortLabel?: string;
}

export interface ListQuery<T> {
  /** Local search text. Empty or whitespace keeps every item that passed the filters. */
  query?: string;
  /**
   * Text to match, such as title, plus author or name when the list has them.
   * Without this, a query does not remove items.
   */
  textOf?: (item: T) => readonly (string | null | undefined)[];
  /** Active filters. An item must pass every one. */
  filters?: readonly ((item: T) => boolean)[];
  /** Active sort. Omit it to keep the filtered order. */
  compare?: (a: T, b: T) => number;
}

/** Placeholder for a header search mode. */
export function searchPlaceholder(mode: HeaderSearchMode): string {
  return mode === 'online' ? DISCOVER_SEARCH_PLACEHOLDER : LIST_SEARCH_PLACEHOLDER;
}

/** Empty list copy, for example "No matches in your Watchlist". */
export function noMatchesMessage(listName: string): string {
  const name = listName.trim();
  return name ? `No matches in your ${name}` : 'No matches';
}

/**
 * Search text is not kept per tab.
 * A different tab clears it. The same tab keeps what was typed.
 */
export function searchQueryForTab(activeTab: string, nextTab: string, query: string): string {
  return activeTab === nextTab ? query : '';
}

/**
 * Case- and accent-insensitive form of a string.
 * "Café" and "cafe" fold the same way. Whitespace runs collapse to one space.
 */
export function foldSearchText(value: string): string {
  return value.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** True when `query` is empty, or any field contains it after folding case and accents. */
export function itemMatchesQuery(query: string, fields: readonly (string | null | undefined)[]): boolean {
  const needle = foldSearchText(query);
  if (!needle) return true;
  return fields.some((field) => typeof field === 'string' && foldSearchText(field).includes(needle));
}

/**
 * Keep a known chip or sort value. Anything else, including a string that only
 * looks like a number chip, falls back so a saved setting cannot select a
 * control that is not on screen.
 */
export function pickOption<V extends string | number>(
  options: readonly { readonly value: V }[],
  value: unknown,
  fallback: V,
): V {
  for (const option of options) {
    if (option.value === value) return option.value;
  }
  return fallback;
}

/**
 * English letter order, ignoring case and accents.
 * The original spelling breaks a tie, so the result does not depend on the device language.
 */
export function compareFoldedText(a: string, b: string): number {
  const base = a.localeCompare(b, 'en', { sensitivity: 'base' });
  if (base !== 0) return base;
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/** Numeric order. Missing or non-finite values sort last in either direction. */
export function compareNumbers(a: number | null, b: number | null, direction: 'asc' | 'desc' = 'asc'): number {
  const left = a !== null && Number.isFinite(a) ? a : null;
  const right = b !== null && Number.isFinite(b) ? b : null;
  if (left === null && right === null) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  if (left === right) return 0;
  const delta = left < right ? -1 : 1;
  return direction === 'desc' ? -delta : delta;
}

/**
 * Apply the active filters, then the local search, then the active sort.
 * Does not mutate `items` and does not read or write storage.
 */
export function applyListQuery<T>(items: readonly T[], view: ListQuery<T> = {}): T[] {
  const filters = view.filters ?? [];
  let result = items.filter((item) => filters.every((keep) => keep(item)));
  const textOf = view.textOf;
  if (textOf && foldSearchText(view.query ?? '')) {
    result = result.filter((item) => itemMatchesQuery(view.query ?? '', textOf(item)));
  }
  if (view.compare) result.sort(view.compare);
  return result;
}

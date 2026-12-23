/**
 * Single-list share files (0.30.0, #444): one list, or one whole catalog such as Shed's saved foods.
 * These are not backups: they carry only what the app puts in `items`, and importing one only adds.
 */
import { newId, localDayKey } from './ids.ts';
import { hasUnsafeKeys, isPlainRecord, MAX_IMPORT_BYTES } from './backup/safety.ts';
import { addItemsToLists, cleanListName, createList, findListByName, type NamedList } from './namedLists.ts';

export const LIST_FILE_KIND = 'hp-list';
export const CATALOG_FILE_KIND = 'hp-catalog';
export const LIST_FILE_VERSION = 1;
export const MAX_SHARED_ITEMS = 20000;
export const LIST_FILE_UNREADABLE = 'File couldn’t be read.';

export interface SharedListFile<T> {
  kind: typeof LIST_FILE_KIND;
  version: number;
  app: string;
  listType: string;
  list: { name: string; category?: string; items: T[] };
  exportedAt: string;
}

export interface SharedCatalogFile<T> {
  kind: typeof CATALOG_FILE_KIND;
  version: number;
  app: string;
  listType: string;
  items: T[];
  exportedAt: string;
}

export function buildListFile<T>(input: {
  app: string;
  listType: string;
  name: string;
  category?: string;
  items: readonly T[];
  now?: Date;
}): SharedListFile<T> {
  const list: SharedListFile<T>['list'] = { name: cleanListName(input.name), items: [...input.items] };
  if (input.category !== undefined) list.category = input.category;
  return {
    kind: LIST_FILE_KIND,
    version: LIST_FILE_VERSION,
    app: input.app,
    listType: input.listType,
    list,
    exportedAt: (input.now ?? new Date()).toISOString(),
  };
}

export function buildCatalogFile<T>(input: { app: string; listType: string; items: readonly T[]; now?: Date }): SharedCatalogFile<T> {
  return {
    kind: CATALOG_FILE_KIND,
    version: LIST_FILE_VERSION,
    app: input.app,
    listType: input.listType,
    items: [...input.items],
    exportedAt: (input.now ?? new Date()).toISOString(),
  };
}

/** A name as a short file name part: lower case letters and numbers joined by hyphens. */
export function listSlug(name: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .slice(0, 40)
    .replace(/^-+|-+$/g, '');
  return slug || 'list';
}

/** `hp-<app>-list-<name>-YYYY-MM-DD.json`, using the device's local date like backups. */
export function listFilename(app: string, name: string, now: Date = new Date()): string {
  return `hp-${app}-list-${listSlug(name)}-${localDayKey(now)}.json`;
}

/** `hp-<app>-<listType>-YYYY-MM-DD.json`, such as `hp-shed-saved-foods-2026-12-23.json`. */
export function catalogFilename(app: string, listType: string, now: Date = new Date()): string {
  return `hp-${app}-${listSlug(listType)}-${localDayKey(now)}.json`;
}

export interface ParseSharedOptions<T> {
  app: string;
  appName: string;
  listType: string;
  /** Rebuilds one item from known fields only. `null` skips it. Run links through `safeHttpUrl`. */
  parseItem: (raw: unknown) => T | null;
}

export type ParseResult<R> = ({ ok: true } & R) | { ok: false; error: string };

function readEnvelope(
  text: string,
  kind: string,
  wrongFile: string,
  options: { app: string; listType: string }
): ParseResult<{ file: Record<string, unknown> }> {
  const unreadable = { ok: false as const, error: LIST_FILE_UNREADABLE };
  if (text.length > MAX_IMPORT_BYTES) return unreadable;
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return unreadable;
  }
  if (!isPlainRecord(file) || hasUnsafeKeys(file)) return unreadable;
  // A full backup has no `kind`, so it stops here.
  if (file.kind !== kind || file.app !== options.app || file.listType !== options.listType) return { ok: false, error: wrongFile };
  if (file.version !== LIST_FILE_VERSION) return unreadable;
  return { ok: true, file };
}

function readItems<T>(value: unknown, parseItem: (raw: unknown) => T | null): T[] | null {
  if (!Array.isArray(value) || value.length > MAX_SHARED_ITEMS) return null;
  const items = value.flatMap((raw) => {
    try {
      const item = parseItem(raw);
      return item === null ? [] : [item];
    } catch {
      return [];
    }
  });
  return value.length > 0 && items.length === 0 ? null : items;
}

export interface SharedList<T> {
  name: string;
  category?: string;
  items: T[];
}

/** Checks a chosen list file. `categories`, when given, requires the list to be in one of them. */
export function parseSharedListImport<T>(
  text: string,
  options: ParseSharedOptions<T> & { categories?: readonly string[] }
): ParseResult<{ list: SharedList<T> }> {
  const read = readEnvelope(text, LIST_FILE_KIND, `This file isn’t a list for ${options.appName}.`, options);
  if (!read.ok) return read;
  const raw = read.file.list;
  const unreadable = { ok: false as const, error: LIST_FILE_UNREADABLE };
  if (!isPlainRecord(raw) || typeof raw.name !== 'string') return unreadable;
  const name = cleanListName(raw.name);
  const items = readItems(raw.items, options.parseItem);
  if (!name || !items) return unreadable;
  const category = typeof raw.category === 'string' ? raw.category : undefined;
  if (options.categories && (category === undefined || !options.categories.includes(category))) return unreadable;
  return { ok: true, list: category === undefined ? { name, items } : { name, category, items } };
}

/** Checks a chosen catalog file, such as a saved foods export. */
export function parseSharedCatalogImport<T>(text: string, options: ParseSharedOptions<T>): ParseResult<{ items: T[] }> {
  const read = readEnvelope(text, CATALOG_FILE_KIND, `This file isn’t for ${options.appName}.`, options);
  if (!read.ok) return read;
  const items = readItems(read.file.items, options.parseItem);
  return items ? { ok: true, items } : { ok: false, error: LIST_FILE_UNREADABLE };
}

export interface MergeItemsInput<T, I> {
  /** The app's current items. None of them is changed or removed. */
  items: readonly T[];
  imported: readonly I[];
  getId: (item: T) => string;
  /** What makes two entries the same thing, such as a TMDB id, an ISBN, or a barcode. */
  getKey: (item: T) => string;
  getImportKey: (entry: I) => string;
  /** Builds a new app item. Use `id` unless the app derives its own. */
  createItem: (entry: I, id: string) => T;
}

/** Adds the items the app doesn't have, and returns the id of every imported entry. */
export function mergeImportedItems<T, I>(input: MergeItemsInput<T, I>): { items: T[]; added: T[]; itemIds: string[] } {
  const idByKey = new Map<string, string>();
  for (const item of input.items) idByKey.set(input.getKey(item), input.getId(item));
  const added: T[] = [];
  const itemIds: string[] = [];
  for (const entry of input.imported) {
    const key = input.getImportKey(entry);
    let id = idByKey.get(key);
    if (id === undefined) {
      const item = input.createItem(entry, newId());
      added.push(item);
      id = input.getId(item);
      idByKey.set(key, id);
    }
    if (!itemIds.includes(id)) itemIds.push(id);
  }
  return { items: [...input.items, ...added], added, itemIds };
}

/**
 * Builds the one imported list. A list with the same name (and category) gets the missing items;
 * otherwise a new list is made. Other lists are not touched and nothing is removed.
 */
export function mergeImportedList<T, I>(
  input: MergeItemsInput<T, I> & { lists: readonly NamedList[]; name: string; category?: string }
): { items: T[]; added: T[]; lists: NamedList[]; listId: string | null } {
  const merged = mergeImportedItems(input);
  const base = { items: merged.items, added: merged.added };
  const existing = findListByName(input.lists, input.name, input.category);
  if (existing) return { ...base, lists: addItemsToLists(input.lists, [existing.id], merged.itemIds), listId: existing.id };
  const made = createList(input.lists, input.name, { category: input.category, itemIds: merged.itemIds });
  // Only a blank name can fail here: then nothing is added.
  if (!made) return { items: [...input.items], added: [], lists: [...input.lists], listId: null };
  return { ...base, lists: made.lists, listId: made.list.id };
}

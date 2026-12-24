/**
 * Turn's saved data: the list on the wheel, saved lists, recent entries for suggestions,
 * settings (vibration, on by default), the d20 critical counters (#250), and the d100 Slot stats.
 * Pure TypeScript with no React or `@hp/shared` imports, so `node --test` can run it.
 *
 * Dice results are never saved: the last result is kept in memory while the app is open.
 * The d20 critical counters (#250) and the d100 Slot stats are the exceptions.
 */
import { MAX_ENTRIES } from './spinner.ts';
import {
  EMPTY_D20_CRITS,
  EMPTY_SLOT_STATS,
  sanitizeD20Crits,
  sanitizeSlotStats,
  type D20Crits,
  type SlotStats,
} from './stats.ts';

/**
 * The data lives in the app's own IndexedDB database (`turn_data`, named from `APP_ID`), as one
 * document in this store. Reset app data deletes the whole database.
 */
export const DATA_STORE = 'data';

/** Turn's data version, written into backups. Bump it when the shape changes. */
export const DATA_VERSION = 1;

export const ENTRY_MAX_LENGTH = 40;
export const NAME_MAX_LENGTH = 40;
export const MAX_LISTS = 50;
export const MAX_RECENT = 60;
export const MAX_SUGGESTIONS = 5;

export interface SavedList {
  id: string;
  name: string;
  entries: string[];
}

export interface AppSettings {
  /** Vibrate briefly when a roll or spin lands, where the device can vibrate. On by default. */
  vibrate: boolean;
}

export interface AppData {
  /** The entries on the wheel now. */
  wheel: string[];
  lists: SavedList[];
  /** Entries used before, newest first, for suggestions while typing. */
  recent: string[];
  settings: AppSettings;
  /** Critical successes (20) and failures (1) rolled on the d20 roll card (#250). */
  d20Crits: D20Crits;
  /** Pulls and jackpots (100s) on the d100 Slot machine. */
  slotStats: SlotStats;
}

export const DEFAULT_SETTINGS: AppSettings = { vibrate: true };
export const EMPTY_DATA: AppData = { wheel: [], lists: [], recent: [], settings: DEFAULT_SETTINGS, d20Crits: EMPTY_D20_CRITS, slotStats: EMPTY_SLOT_STATS };

/**
 * Starter saved lists for a first visit, before anything is saved (#246). They are ordinary saved
 * lists: the user can load, rename or delete them. Once anything is saved, stored data is used as is.
 */
export const STARTER_LISTS: readonly SavedList[] = [
  { id: 'starter-foods', name: 'Foods', entries: ['Pizza', 'Burgers', 'Pasta', 'Wings', 'Tacos', 'Sushi'] },
  { id: 'starter-odds-evens', name: 'Odds/Evens', entries: ['Odd', 'Even'] },
];

/**
 * Data for a start with nothing saved yet: the Foods list on the wheel and both starter lists.
 * Only for a missing stored document, so saved wheels and lists are never replaced.
 */
export function starterData(): AppData {
  return {
    wheel: [...STARTER_LISTS[0].entries],
    lists: STARTER_LISTS.map((list) => ({ ...list, entries: [...list.entries] })),
    recent: [],
    settings: { ...DEFAULT_SETTINGS },
    d20Crits: { ...EMPTY_D20_CRITS },
    slotStats: { ...EMPTY_SLOT_STATS },
  };
}
/** Keeps only known settings; vibration is on unless stored as a real `false`. */
/** Keeps only known settings; anything but `true` means off. */
export function sanitizeSettings(raw: unknown): AppSettings {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return { ...DEFAULT_SETTINGS };
  // On unless stored or imported as a real false.
  return { vibrate: (raw as { vibrate?: unknown }).vibrate !== false };
}

const key = (text: string) => text.toLocaleLowerCase();

/** Trims, shortens, and drops blanks and repeats (ignoring case), keeping the first `max`. */
export function cleanEntries(raw: readonly unknown[], max = MAX_ENTRIES): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const text = item.trim().replace(/\s+/g, ' ').slice(0, ENTRY_MAX_LENGTH).trim();
    if (!text || seen.has(key(text))) continue;
    seen.add(key(text));
    out.push(text);
    if (out.length >= max) break;
  }
  return out;
}

export function cleanName(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ').slice(0, NAME_MAX_LENGTH).trim() : '';
}

const ID_PATTERN = /^[a-z0-9-]{1,40}$/i;

function sanitizeList(raw: unknown): SavedList | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const { id, name, entries } = raw as { id?: unknown; name?: unknown; entries?: unknown };
  const cleanId = typeof id === 'string' && ID_PATTERN.test(id) ? id : null;
  const cleanedName = cleanName(name);
  const cleaned = Array.isArray(entries) ? cleanEntries(entries) : [];
  if (!cleanId || !cleanedName || cleaned.length === 0) return null;
  return { id: cleanId, name: cleanedName, entries: cleaned };
}

/**
 * Rebuilds data from known fields only, from anything untrusted (storage or an imported backup).
 * Never copies unknown fields. Returns null if the input isn't usable.
 */
export function sanitizeData(raw: unknown): AppData | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const { wheel, lists, recent, settings, d20Crits, slotStats } = raw as {
    wheel?: unknown;
    lists?: unknown;
    recent?: unknown;
    settings?: unknown;
    d20Crits?: unknown;
    slotStats?: unknown;
  };
  const ids = new Set<string>();
  const cleanLists: SavedList[] = [];
  for (const item of Array.isArray(lists) ? lists : []) {
    const list = sanitizeList(item);
    if (!list || ids.has(list.id)) continue;
    ids.add(list.id);
    cleanLists.push(list);
    if (cleanLists.length >= MAX_LISTS) break;
  }
  return {
    wheel: Array.isArray(wheel) ? cleanEntries(wheel) : [],
    lists: cleanLists,
    recent: Array.isArray(recent) ? cleanEntries(recent, MAX_RECENT) : [],
    settings: sanitizeSettings(settings),
    // Saved before #250: no counters yet, so both start at 0. Everything else is kept as before.
    d20Crits: sanitizeD20Crits(d20Crits),
    // Saved before the d100 Slot mode: no Slot stats yet, so both start at 0.
    slotStats: sanitizeSlotStats(slotStats),
  };
}

/** Puts `entries` at the front of the recent list, newest first, without repeats. */
export function rememberEntries(recent: readonly string[], entries: readonly string[]): string[] {
  return cleanEntries([...entries, ...recent], MAX_RECENT);
}

/**
 * Up to MAX_SUGGESTIONS earlier entries that contain what is typed (starting matches first),
 * leaving out entries already on the list. Nothing until something is typed.
 */
export function suggestEntries(typed: string, data: Pick<AppData, 'recent' | 'lists'>, current: readonly string[]): string[] {
  const query = key(typed.trim());
  if (!query) return [];
  const taken = new Set(current.map(key));
  const pool = cleanEntries([...data.recent, ...data.lists.flatMap((list) => list.entries)], Infinity);
  const matches = pool.filter((entry) => !taken.has(key(entry)) && key(entry).includes(query) && key(entry) !== query);
  const starts = matches.filter((entry) => key(entry).startsWith(query));
  const rest = matches.filter((entry) => !key(entry).startsWith(query));
  return [...starts, ...rest].slice(0, MAX_SUGGESTIONS);
}

/**
 * Saves the wheel as a list. A list with the same name (ignoring case) is replaced in place;
 * otherwise the new list goes first. Returns null when there is nothing to save or no room.
 */
export function saveList(lists: readonly SavedList[], name: string, entries: readonly string[], newId: string): SavedList[] | null {
  const cleanedName = cleanName(name);
  const cleaned = cleanEntries(entries);
  if (!cleanedName || cleaned.length === 0) return null;
  const existing = lists.findIndex((list) => key(list.name) === key(cleanedName));
  if (existing >= 0) {
    return lists.map((list, i) => (i === existing ? { ...list, name: cleanedName, entries: cleaned } : list));
  }
  if (lists.length >= MAX_LISTS) return null;
  return [{ id: newId, name: cleanedName, entries: cleaned }, ...lists];
}

/** Renames a list. Returns null for an empty name or one another list already uses. */
export function renameList(lists: readonly SavedList[], id: string, name: string): SavedList[] | null {
  const cleanedName = cleanName(name);
  if (!cleanedName) return null;
  if (lists.some((list) => list.id !== id && key(list.name) === key(cleanedName))) return null;
  return lists.map((list) => (list.id === id ? { ...list, name: cleanedName } : list));
}

export function deleteList(lists: readonly SavedList[], id: string): SavedList[] {
  return lists.filter((list) => list.id !== id);
}

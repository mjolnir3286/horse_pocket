/**
 * How Shed's data sits in its IndexedDB database (`shed_data`), and the one-time move from the
 * `localStorage` keys older versions used. Pure TypeScript with no React or `@hp/shared` runtime
 * imports, so `node --test` can run it. The database comes in as a small interface.
 *
 * Stores: `profile`, `water_settings` and `journal_filter` hold one document each. `foods`, `log`,
 * `plan`, `water_days` (keyed by date) and `journal` hold one record per item. A collection comes
 * back in id order, so every list is sorted again on load.
 */
import type { Profile } from './energy.ts';
import { cleanJournal, type JournalData, type JournalEntry } from './journal.ts';
import { cleanWater, type WaterData, type WaterDay } from './water.ts';
import {
  cleanEntry,
  cleanFood,
  cleanList,
  cleanPlanEntry,
  cleanProfile,
  LEGACY_KEYS,
  type FoodItem,
  type LogEntry,
  type PlanEntry,
} from './storage.ts';
import type { ShedData } from './backup.ts';
import { ACHIEVEMENTS_STORE_NAME } from './achievements.ts';

export const STORES = {
  profile: 'profile',
  foods: 'foods',
  log: 'log',
  plan: 'plan',
  waterDays: 'water_days',
  waterSettings: 'water_settings',
  journal: 'journal',
  journalFilter: 'journal_filter',
} as const;

/**
 * The database version. 2 adds the `achievements` store (#128). The shared `openAppDatabase` only creates
 * stores that are missing and never deletes any, so moving from 1 to 2 keeps every saved record.
 * Raise it again only when a store is added.
 */
export const DB_VERSION = 2;

/** Every store Shed's database holds. The achievements store is not part of `STORES`: it is never loaded into app data or backed up. */
export const STORE_NAMES: readonly string[] = [...Object.values(STORES), ACHIEVEMENTS_STORE_NAME];

/** What Shed needs from the database. `AppDatabase` provides all of it. */
export interface ShedDatabase {
  loadDoc<T>(store: string): Promise<T | undefined>;
  loadCollection<T>(store: string): Promise<T[]>;
  saveDoc(store: string, value: unknown): Promise<boolean>;
  saveCollection<T>(store: string, items: readonly T[], getId: (item: T) => string): Promise<boolean>;
}

const byCreatedAt = (a: { createdAt: string; id: string }, b: { createdAt: string; id: string }) =>
  a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

/** Saved foods list the newest first, the way a new food is added to the top. */
const sortFoods = (foods: FoodItem[]): FoodItem[] =>
  foods.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
const sortOldestFirst = <T extends { createdAt: string; id: string }>(items: T[]): T[] => items.sort(byCreatedAt);

const id = (item: { id: string }) => item.id;
const dateKey = (day: WaterDay) => day.date;

export async function loadShedData(db: ShedDatabase): Promise<ShedData> {
  const [profile, foods, log, plan, waterDays, waterSettings, journalEntries, journalFilter] = await Promise.all([
    db.loadDoc<unknown>(STORES.profile),
    db.loadCollection<unknown>(STORES.foods),
    db.loadCollection<unknown>(STORES.log),
    db.loadCollection<unknown>(STORES.plan),
    db.loadCollection<unknown>(STORES.waterDays),
    db.loadDoc<unknown>(STORES.waterSettings),
    db.loadCollection<unknown>(STORES.journal),
    db.loadDoc<{ filter?: unknown }>(STORES.journalFilter),
  ]);
  return {
    profile: cleanProfile(profile),
    foods: sortFoods(cleanList(foods, cleanFood)),
    log: sortOldestFirst(cleanList(log, cleanEntry)),
    plan: sortOldestFirst(cleanList(plan, cleanPlanEntry)),
    water: cleanWater({ settings: waterSettings, days: waterDays }),
    journal: cleanJournal({ filter: journalFilter?.filter, entries: journalEntries }),
  };
}

export const saveProfile = (db: ShedDatabase, profile: Profile) => db.saveDoc(STORES.profile, profile);
export const saveFoods = (db: ShedDatabase, foods: readonly FoodItem[]) => db.saveCollection(STORES.foods, foods, id);
export const saveLog = (db: ShedDatabase, log: readonly LogEntry[]) => db.saveCollection(STORES.log, log, id);
export const savePlan = (db: ShedDatabase, plan: readonly PlanEntry[]) => db.saveCollection(STORES.plan, plan, id);

export async function saveWater(db: ShedDatabase, water: WaterData): Promise<boolean> {
  const results = await Promise.all([
    db.saveCollection<WaterDay>(STORES.waterDays, water.days, dateKey),
    db.saveDoc(STORES.waterSettings, water.settings),
  ]);
  return results.every(Boolean);
}

export async function saveJournal(db: ShedDatabase, journal: JournalData): Promise<boolean> {
  const results = await Promise.all([
    db.saveCollection<JournalEntry>(STORES.journal, journal.entries, id),
    db.saveDoc(STORES.journalFilter, { filter: journal.filter }),
  ]);
  return results.every(Boolean);
}

/** Records a store will hold once these items are saved: a later item with the same id replaces an earlier one. */
const uniqueCount = <T,>(items: readonly T[], getId: (item: T) => string): number => new Set(items.map(getId)).size;

/** The localStorage keys the one-time move reads and then removes. */
export const LEGACY_KEY_LIST: readonly string[] = Object.values(LEGACY_KEYS);

function parse(raw: string | undefined): unknown {
  if (raw === undefined) return undefined;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * Writes what older versions saved in localStorage into the database, rebuilt from known fields.
 * Returns how many records each store should hold, for the move's check. Throws if a write fails.
 * A key that is missing or unreadable moves nothing: the old version would have ignored it too.
 */
export async function copyLegacyData(db: ShedDatabase, old: Readonly<Record<string, string>>): Promise<Record<string, number>> {
  const expected: Record<string, number> = {};
  const check = (ok: boolean) => {
    if (!ok) throw new Error('Could not save the moved data');
  };
  const profile = parse(old[LEGACY_KEYS.profile]);
  if (profile !== undefined) {
    check(await saveProfile(db, cleanProfile(profile)));
    expected[STORES.profile] = 1;
  }
  const collections = [
    { key: LEGACY_KEYS.foods, store: STORES.foods, clean: cleanFood },
    { key: LEGACY_KEYS.log, store: STORES.log, clean: cleanEntry },
    { key: LEGACY_KEYS.plan, store: STORES.plan, clean: cleanPlanEntry },
  ];
  for (const { key, store, clean } of collections) {
    const raw = parse(old[key]);
    if (raw === undefined) continue;
    const items = cleanList<{ id: string }>(raw, clean);
    check(await db.saveCollection(store, items, id));
    expected[store] = uniqueCount(items, id);
  }
  const water = parse(old[LEGACY_KEYS.water]);
  if (water !== undefined) {
    const clean = cleanWater(water);
    check(await saveWater(db, clean));
    expected[STORES.waterDays] = clean.days.length;
    expected[STORES.waterSettings] = 1;
  }
  const journal = parse(old[LEGACY_KEYS.journal]);
  if (journal !== undefined) {
    const clean = cleanJournal(journal);
    check(await saveJournal(db, clean));
    expected[STORES.journal] = clean.entries.length;
    expected[STORES.journalFilter] = 1;
  }
  return expected;
}

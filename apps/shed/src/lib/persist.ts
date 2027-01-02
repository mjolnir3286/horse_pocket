/**
 * How Shed's data sits in its IndexedDB database (`shed_data`), and the one-time move from the
 * `localStorage` keys older versions used. Pure TypeScript with no React or `@hp/shared` runtime
 * imports, so `node --test` can run it. The database comes in as a small interface.
 *
 * Stores: `profile`, `water_settings` and `journal_filter` hold field records, one record per value
 * (#152), so two tabs changing different values keep both. `foods`, `log`,
 * `water_days` (keyed by date), `journal`, `journal_types`, `title_colors` and `profile_history`
 * hold one record per item. The old `plan` store is emptied on upgrade. A collection comes
 * back in id order, so every list is sorted again on load.
 */
import type { Profile } from './energy.ts';
import { cleanJournal, type JournalData, type JournalEntry, type JournalType, type TitleColor } from './journal.ts';
import { cleanWater, type WaterData, type WaterDay } from './water.ts';
import {
  cleanEntry,
  cleanFood,
  cleanList,
  cleanProfile,
  LEGACY_KEYS,
  type FoodItem,
  type LogEntry,
} from './storage.ts';
import type { ShedData } from './backup.ts';
import { ACHIEVEMENTS_STORE_NAME } from './achievements.ts';
import { cleanMeals } from './meals.ts';
import type { NamedList } from '@hp/shared/lists';
import { cleanProfileHistory, type ProfilePoint } from './profileHistory.ts';

export const STORES = {
  profile: 'profile',
  foods: 'foods',
  log: 'log',
  plan: 'plan',
  waterDays: 'water_days',
  waterSettings: 'water_settings',
  journal: 'journal',
  journalFilter: 'journal_filter',
  meals: 'meals',
  journalTypes: 'journal_types',
  titleColors: 'title_colors',
  profileHistory: 'profile_history',
} as const;

/**
 * The database version. 2 adds the `achievements` store (#128). 3 adds the `meals` store (#444).
 * 4 adds journal types, title colors and profile history (#530). The shared `openAppDatabase` only creates
 * stores that are missing and never deletes any, so moving from 3 to 4 keeps every saved record.
 */
export const DB_VERSION = 4;

/** Every store Shed's database holds. The achievements store is not part of `STORES`: it is never loaded into app data or backed up. */
export const STORE_NAMES: readonly string[] = [...Object.values(STORES), ACHIEVEMENTS_STORE_NAME];

/** What Shed needs from the database. `AppDatabase` provides all of it. */
export interface ShedDatabase {
  loadDoc<T>(store: string): Promise<T | undefined>;
  loadCollection<T>(store: string): Promise<T[]>;
  saveDoc(store: string, value: unknown): Promise<boolean>;
  loadFields(store: string): Promise<Record<string, unknown>>;
  saveFields(store: string, fields: Readonly<Record<string, unknown>>): Promise<boolean>;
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
  const [profile, foods, log, plan, waterDays, waterSettings, journalEntries, journalFilter, meals, journalTypes, titleColors, profileHistory] =
    await Promise.all([
      db.loadFields(STORES.profile),
      db.loadCollection<unknown>(STORES.foods),
      db.loadCollection<unknown>(STORES.log),
      db.loadCollection<unknown>(STORES.plan),
      db.loadCollection<unknown>(STORES.waterDays),
      db.loadFields(STORES.waterSettings),
      db.loadCollection<unknown>(STORES.journal),
      db.loadFields(STORES.journalFilter),
      db.loadFields(STORES.meals),
      db.loadCollection<unknown>(STORES.journalTypes),
      db.loadCollection<unknown>(STORES.titleColors),
      db.loadCollection<unknown>(STORES.profileHistory),
    ]);
  const cleanFoods = sortFoods(cleanList(foods, cleanFood));
  const journal = cleanJournal({
    ...(journalFilter.typesReady === true || journalTypes.length > 0 ? { types: journalTypes } : {}),
    titleColors,
    filter: journalFilterOf(journalFilter),
    entries: journalEntries,
  });
  const data: ShedData = {
    profile: cleanProfile(oldDocOrFields(profile)),
    foods: cleanFoods,
    meals: cleanMeals(meals.meals, cleanFoods.map((f) => f.id)),
    log: sortOldestFirst(cleanList(log, cleanEntry)),
    water: cleanWater({ settings: oldDocOrFields(waterSettings), days: waterDays }),
    journal,
    profileHistory: cleanProfileHistory(profileHistory),
  };
  // Plan data is deleted silently so nothing orphaned stays in storage (#530).
  if (plan.length > 0) await db.saveCollection(STORES.plan, [], id);
  // Persist migrated journal types and title colors, and rewritten entries, once.
  if (needsJournalRewrite(journalEntries, journalTypes, journal) || journalFilter.typesReady !== true || journal.types.some((t, i) => t.order !== i)) {
    await saveJournal(db, journal);
  }
  return data;
}

function needsJournalRewrite(rawEntries: unknown[], rawTypes: unknown[], journal: JournalData): boolean {
  if (rawEntries.some((e) => e && typeof e === 'object' && 'kind' in (e as object) && !('typeId' in (e as object)))) return true;
  if (rawTypes.length === 0 && journal.types.length > 0 && rawEntries.length > 0) return true;
  return false;
}

/**
 * The key a document store keeps its one record under (`DOC_KEY` in `@hp/shared`). Before the one-time
 * move (#152), `profile`, `water_settings` and `journal_filter` were documents; that layout is still read.
 */
export const OLD_DOC_KEY = 'doc';

/** Meta key marking the one-time move of the three documents into field records (#152). */
export const FIELDS_SPLIT_MARK = 'split_fields_v1';

/** The stores that held one document each and now hold field records. */
export const FIELD_STORES = [STORES.profile, STORES.waterSettings, STORES.journalFilter] as const;

const isOldDoc = (fields: Record<string, unknown>) => Object.hasOwn(fields, OLD_DOC_KEY);

/** A settings object read as field records, or from the old document if the move hasn't run. */
function oldDocOrFields(fields: Record<string, unknown>): unknown {
  return isOldDoc(fields) ? fields[OLD_DOC_KEY] : fields;
}

function journalFilterOf(fields: Record<string, unknown>): unknown {
  if (Object.hasOwn(fields, 'filter')) return fields.filter;
  return (fields[OLD_DOC_KEY] as { filter?: unknown } | undefined)?.filter;
}

/** Profile values as field records, one record per value. */
export const profileFields = (profile: Profile): Record<string, unknown> => ({ ...profile });
/** Water settings as field records, one record per value. */
export const waterSettingsFields = (settings: WaterData['settings']): Record<string, unknown> => ({ ...settings });
/** The journal filter as one field record. `typesReady` is set only after types have been saved. */
export const journalFilterFields = (filter: JournalData['filter']): Record<string, unknown> => ({ filter: [...filter] });

export const saveProfile = (db: ShedDatabase, profile: Profile) => db.saveFields(STORES.profile, profileFields(profile));
export const saveFoods = (db: ShedDatabase, foods: readonly FoodItem[]) => db.saveCollection(STORES.foods, foods, id);
export const saveMeals = (db: ShedDatabase, meals: readonly NamedList[]) => db.saveFields(STORES.meals, { meals: [...meals] });
export const saveLog = (db: ShedDatabase, log: readonly LogEntry[]) => db.saveCollection(STORES.log, log, id);
export const savePlan = (db: ShedDatabase, plan: readonly { id: string }[]) => db.saveCollection(STORES.plan, plan, id);
export const saveProfileHistory = (db: ShedDatabase, points: readonly ProfilePoint[]) =>
  db.saveCollection(STORES.profileHistory, points, id);

export async function saveWater(db: ShedDatabase, water: WaterData): Promise<boolean> {
  const results = await Promise.all([
    db.saveCollection<WaterDay>(STORES.waterDays, water.days, dateKey),
    db.saveFields(STORES.waterSettings, waterSettingsFields(water.settings)),
  ]);
  return results.every(Boolean);
}

export async function saveJournal(db: ShedDatabase, journal: JournalData): Promise<boolean> {
  const results = await Promise.all([
    db.saveCollection<JournalEntry>(STORES.journal, journal.entries, id),
    db.saveCollection<JournalType>(STORES.journalTypes, journal.types.map((t, i) => ({ ...t, order: i })), id),
    db.saveCollection<TitleColor>(STORES.titleColors, journal.titleColors, id),
    db.saveFields(STORES.journalFilter, { ...journalFilterFields(journal.filter), typesReady: true }),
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
 * Plan data is not copied: it is dropped on upgrade.
 */
export async function copyLegacyData(db: ShedDatabase, old: Readonly<Record<string, string>>): Promise<Record<string, number>> {
  const expected: Record<string, number> = {};
  const check = (ok: boolean) => {
    if (!ok) throw new Error('Could not save the moved data');
  };
  const profile = parse(old[LEGACY_KEYS.profile]);
  if (profile !== undefined) {
    check(await db.saveDoc(STORES.profile, cleanProfile(profile)));
    expected[STORES.profile] = 1;
  }
  const collections = [
    { key: LEGACY_KEYS.foods, store: STORES.foods, clean: cleanFood },
    { key: LEGACY_KEYS.log, store: STORES.log, clean: cleanEntry },
  ];
  for (const { key, store, clean } of collections) {
    const raw = parse(old[key]);
    if (raw === undefined) continue;
    const items = cleanList<{ id: string }>(raw, clean);
    check(await db.saveCollection(store, items, id));
    expected[store] = uniqueCount(items, id);
  }
  // Older versions stored plans. They are not moved.
  if (old[LEGACY_KEYS.plan] !== undefined) {
    check(await db.saveCollection(STORES.plan, [], id));
    expected[STORES.plan] = 0;
  }
  const water = parse(old[LEGACY_KEYS.water]);
  if (water !== undefined) {
    const clean = cleanWater(water);
    check(await db.saveCollection<WaterDay>(STORES.waterDays, clean.days, dateKey));
    check(await db.saveDoc(STORES.waterSettings, clean.settings));
    expected[STORES.waterDays] = clean.days.length;
    expected[STORES.waterSettings] = 1;
  }
  const journal = parse(old[LEGACY_KEYS.journal]);
  if (journal !== undefined) {
    const clean = cleanJournal(journal);
    check(await db.saveCollection<JournalEntry>(STORES.journal, clean.entries, id));
    check(await db.saveCollection<JournalType>(STORES.journalTypes, clean.types, id));
    check(await db.saveCollection<TitleColor>(STORES.titleColors, clean.titleColors, id));
    check(await db.saveDoc(STORES.journalFilter, { filter: clean.filter }));
    expected[STORES.journal] = clean.entries.length;
    expected[STORES.journalTypes] = clean.types.length;
    expected[STORES.titleColors] = clean.titleColors.length;
    expected[STORES.journalFilter] = 1;
  }
  return expected;
}

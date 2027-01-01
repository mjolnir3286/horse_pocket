/**
 * Shed's saved data as it goes into a backup, and the checks on the way back in. Pure TypeScript
 * with no React, so `node --test` can run it. The shared code
 * handles the file format, the size cap, and unsafe keys; this rebuilds everything from known fields.
 */
import { cleanEntry, cleanFood, cleanProfile, type FoodItem, type LogEntry } from './storage.ts';
import type { Profile } from './energy.ts';
import { cleanJournal, type JournalData } from './journal.ts';
import { cleanWater, type WaterData } from './water.ts';
import { cleanMeals } from './meals.ts';
import type { NamedList } from '@hp/shared/lists';
import { cleanProfileHistory, type ProfilePoint } from './profileHistory.ts';

/**
 * Shed's own data version, written into backups. Version 2 stores journal types and field values (#530).
 * Older backups still import: journal kinds become presets, and plan data is ignored.
 */
export const DATA_VERSION = 2;

export interface ShedData {
  profile: Profile;
  foods: FoodItem[];
  log: LogEntry[];
  water: WaterData;
  journal: JournalData;
  /** Meals (#444). Older backups have none. */
  meals: NamedList[];
  /** Profile history points (#530). Older backups have none. */
  profileHistory: ProfilePoint[];
}

const cleanList = <T>(raw: unknown, clean: (item: unknown) => T | null): T[] =>
  Array.isArray(raw) ? raw.map(clean).filter((item): item is T => item !== null) : [];

/** Rebuilds backup data from known fields only. Returns null when it isn't an object. Plan data is ignored. */
export function readShedData(raw: unknown): ShedData | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  return {
    profile: cleanProfile(o.profile),
    foods: cleanList(o.foods, cleanFood),
    log: cleanList(o.log, cleanEntry),
    water: cleanWater(o.water),
    journal: cleanJournal(o.journal),
    meals: cleanMeals(o.meals, cleanList(o.foods, cleanFood).map((f) => f.id)),
    profileHistory: cleanProfileHistory(o.profileHistory),
  };
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What an import will replace, in plain words. */
export function importSummary(data: ShedData, exportedAt: string): string {
  const days = new Set(data.log.map((e) => e.date)).size;
  const waterPart = data.water.days.length > 0 ? `, water on ${count(data.water.days.length, 'day', 'days')}` : '';
  const journalPart =
    data.journal.entries.length > 0 ? `, ${count(data.journal.entries.length, 'journal entry', 'journal entries')}` : '';
  const parsed = exportedAt ? new Date(exportedAt) : null;
  const when = parsed && !Number.isNaN(parsed.getTime()) ? ` from ${parsed.toLocaleDateString()}` : '';
  return `Backup${when}: ${count(data.log.length, 'log entry', 'log entries')} over ${count(days, 'day', 'days')}${waterPart}${journalPart}, ${count(data.foods.length, 'saved food', 'saved foods')}, and your profile. This replaces what's on this device.`;
}

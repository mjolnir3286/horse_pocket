/**
 * Shed's saved data as it goes into a backup, and the checks on the way back in. Pure TypeScript
 * with no React, so `node --test` can run it. The shared code
 * handles the file format, the size cap, and unsafe keys; this rebuilds everything from known fields.
 */
import { cleanEntry, cleanFood, cleanPlanEntry, cleanProfile, type FoodItem, type LogEntry, type PlanEntry } from './storage.ts';
import type { Profile } from './energy.ts';
import { cleanJournal, type JournalData } from './journal.ts';
import { cleanWater, type WaterData } from './water.ts';
import { cleanMeals } from './meals.ts';
import type { NamedList } from '@hp/shared/lists';

/** Shed's own data version, written into backups. Bump it when the shape changes. Water, the Journal, and a saved food's `barcode` were added as optional fields, so they did not need a bump.
 * Meals (#444) are an optional field, so the version stays 1 and backups from before meals still import.
 */
export const DATA_VERSION = 1;

export interface ShedData {
  profile: Profile;
  foods: FoodItem[];
  log: LogEntry[];
  plan: PlanEntry[];
  water: WaterData;
  journal: JournalData;
  /** Meals (#444). Older backups have none. */
  meals: NamedList[];
}

const cleanList = <T>(raw: unknown, clean: (item: unknown) => T | null): T[] =>
  Array.isArray(raw) ? raw.map(clean).filter((item): item is T => item !== null) : [];

/** Rebuilds backup data from known fields only. Returns null when it isn't an object. */
export function readShedData(raw: unknown): ShedData | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  return {
    profile: cleanProfile(o.profile),
    foods: cleanList(o.foods, cleanFood),
    log: cleanList(o.log, cleanEntry),
    plan: cleanList(o.plan, cleanPlanEntry),
    water: cleanWater(o.water),
    journal: cleanJournal(o.journal),
    // Older backups have no meals. Ids with no saved food are dropped.
    meals: cleanMeals(o.meals, cleanList(o.foods, cleanFood).map((f) => f.id)),
  };
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What an import will replace, in plain words. */
export function importSummary(data: ShedData, exportedAt: string): string {
  const days = new Set(data.log.map((e) => e.date)).size;
  const planDays = new Set(data.plan.map((e) => e.date)).size;
  const planPart =
    data.plan.length > 0 ? `, ${count(data.plan.length, 'planned item', 'planned items')} over ${count(planDays, 'day', 'days')}` : '';
  const waterPart = data.water.days.length > 0 ? `, water on ${count(data.water.days.length, 'day', 'days')}` : '';
  const journalPart =
    data.journal.entries.length > 0 ? `, ${count(data.journal.entries.length, 'journal entry', 'journal entries')}` : '';
  const parsed = exportedAt ? new Date(exportedAt) : null;
  const when = parsed && !Number.isNaN(parsed.getTime()) ? ` from ${parsed.toLocaleDateString()}` : '';
  return `Backup${when}: ${count(data.log.length, 'log entry', 'log entries')} over ${count(days, 'day', 'days')}${planPart}${waterPart}${journalPart}, ${count(data.foods.length, 'saved food', 'saved foods')}, and your profile. This replaces what’s on this device, including any existing meal plans.`;
}

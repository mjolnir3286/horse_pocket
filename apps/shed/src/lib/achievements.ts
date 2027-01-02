/**
 * Shed's achievements (#128): the approved list and the rules for when each one is earned.
 * Pure TypeScript with no React or `@hp/shared` runtime, so the node tests can import it.
 * The engine, toast and screens come from `@hp/shared` (see `App.tsx`).
 *
 * Achievements are local and not in backups. They live in their own `achievements` store, and Shed stays
 * neutral about food: nothing here rewards eating more or less, or hitting a calorie goal.
 */
import { PRESET_MEDICATION, PRESET_THOUGHTS } from './journal.ts';

/** The shared module's store name (`ACHIEVEMENTS_STORE`). A test checks the two match. */
export const ACHIEVEMENTS_STORE_NAME = 'achievements';

export interface ShedAchievement {
  id: string;
  name: string;
  hint: string;
}

export const ACH = {
  firstBite: 'first-bite',
  dearDiary: 'dear-diary',
  foodFinder: 'food-finder',
  medsLogged: 'meds-logged',
  hydrated: 'hydrated',
  labelReader: 'label-reader',
  beep: 'beep',
  planner: 'planner',
  planFollowed: 'plan-followed',
  loggedIn: 'logged-in',
} as const;

/** How many logged foods earn "Logged In". */
export const LOGGED_IN_COUNT = 30;

export const SHED_ACHIEVEMENTS: readonly ShedAchievement[] = [
  { id: ACH.firstBite, name: 'First Bite', hint: 'Logged your first food.' },
  { id: ACH.dearDiary, name: 'Dear Diary', hint: 'Wrote your first thought in the Journal.' },
  { id: ACH.foodFinder, name: 'Food Finder', hint: 'Searched for a food.' },
  { id: ACH.medsLogged, name: 'Meds Logged', hint: 'Added your first medication to the Journal.' },
  { id: ACH.hydrated, name: 'Hydrated', hint: 'Added water for the first time.' },
  { id: ACH.labelReader, name: 'Label Reader', hint: 'Scanned a nutrition label.' },
  { id: ACH.beep, name: 'Beep!', hint: 'Found a food by its barcode.' },
  { id: ACH.planner, name: 'Planner', hint: 'Planned your first meal.' },
  { id: ACH.planFollowed, name: 'Plan Followed', hint: 'Ate a meal you had planned.' },
  { id: ACH.loggedIn, name: 'Logged In', hint: `Logged ${LOGGED_IN_COUNT} foods.` },
];

/**
 * A journal entry earns Dear Diary (the Thoughts preset) or Meds Logged (the Medication preset).
 * If the user deletes that preset, the achievement just stops progressing.
 */
export function journalAchievement(typeId: string): string | null {
  if (typeId === PRESET_THOUGHTS) return ACH.dearDiary;
  if (typeId === PRESET_MEDICATION) return ACH.medsLogged;
  return null;
}

/** Only adding water counts. Taking some away does not. */
export function waterAchievement(deltaFlOz: number): string | null {
  return deltaFlOz > 0 ? ACH.hydrated : null;
}

/**
 * The achievements a person earns by logging foods: First Bite for the first, and Logged In when the
 * log holds `LOGGED_IN_COUNT` or more after the food is logged. So someone whose log was already at or
 * past 30 (an existing user) earns it on their next logged food, like Loft's Bookworm and Couch's
 * Screen Legend. `added` must be above zero, so an existing log is never rewarded just for being
 * loaded and a backup import is not a trigger. Earning it again is ignored by the engine.
 */
export function loggedFoodAchievements(before: number, added: number): string[] {
  if (added <= 0) return [];
  const after = before + added;
  const ids: string[] = [ACH.firstBite];
  if (after >= LOGGED_IN_COUNT) ids.push(ACH.loggedIn);
  return ids;
}

/** A label scan earns Label Reader only when the reader found at least one of the main fields. */
export function labelScanAchievement(found: number): string | null {
  return found > 0 ? ACH.labelReader : null;
}

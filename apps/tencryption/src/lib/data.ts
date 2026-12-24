/**
 * Tencryption's saved data: its shape and sanitizer. Pure TypeScript with no React or @hp/shared
 * imports, so node --test can run it.
 *
 * One field store (saveFields): the run seed, the files cracked in this run, the files ever
 * cracked (the Field Notebook), the bonus files solved, the daily dates solved, whether the intro
 * was seen, sound effects (kept under the old `sound` name) and music. Saves and backups from 0.1.x (no bonusDone) load as they are.
 * All of it goes in backups. Reset app data deletes the whole tencryption_data database.
 */
import { BONUS_FILES, FINAL_LEVEL, LEVELS, type BonusId } from './puzzles.ts';
import { SEED_ALPHABET, SEED_LENGTH, isDateKey } from './random.ts';

export const DATA_STORE = 'fields';

/** The app's own data version, written into backups. Bump it when the shape changes. */
export const DATA_VERSION = 2;

/** Keeps the daily list from growing without end (about 10 years). */
export const MAX_DAILY_DATES = 3660;

export interface AppData {
  /** The run seed (8 seed characters). Empty until the first start picks one. */
  seed: string;
  /** Campaign files cracked in this run (1–10). A new seed clears it. */
  solved: number[];
  /** Files ever cracked, for the Field Notebook. A new seed keeps it. */
  notebook: number[];
  /** Bonus files ever solved. A new seed keeps them. */
  bonusDone: BonusId[];
  /** Daily puzzles solved, as local dates (YYYY-MM-DD), oldest first. */
  dailyDone: string[];
  introSeen: boolean;
  /** Sound effects (ticks, clacks, chimes). Named `sound` since 0.1.0, so older saves keep their choice. */
  sound: boolean;
  /** Title music. On unless turned off. */
  music: boolean;
}

export const EMPTY_DATA: AppData = { seed: '', solved: [], notebook: [], bonusDone: [], dailyDone: [], introSeen: false, sound: true, music: true };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function isSeed(value: unknown): value is string {
  return typeof value === 'string' && value.length === SEED_LENGTH && [...value].every((c) => SEED_ALPHABET.includes(c));
}

function levelList(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const known = new Set(LEVELS.map((l) => l.level));
  return [...new Set(raw.filter((n): n is number => typeof n === 'number' && known.has(n)))].sort((a, b) => a - b);
}

function bonusList(raw: unknown): BonusId[] {
  if (!Array.isArray(raw)) return [];
  return BONUS_FILES.map((b) => b.id).filter((id) => raw.includes(id));
}

function dateList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const ok = raw.filter((d): d is string => typeof d === 'string' && isDateKey(d) && !Number.isNaN(Date.parse(d)));
  return [...new Set(ok)].sort().slice(-MAX_DAILY_DATES);
}

/**
 * Rebuilds data from known fields only, from anything untrusted (storage or an imported backup).
 * Never copy unknown fields across. Returns null if the input isn't usable.
 */
export function sanitizeData(raw: unknown): AppData | null {
  if (!isObj(raw)) return null;
  const solved = levelList(raw.solved);
  return {
    seed: isSeed(raw.seed) ? raw.seed : '',
    solved,
    notebook: levelList([...levelList(raw.notebook), ...solved]),
    bonusDone: bonusList(raw.bonusDone),
    dailyDone: dateList(raw.dailyDone),
    introSeen: raw.introSeen === true,
    sound: raw.sound !== false,
    music: raw.music !== false,
  };
}

/** A file is open once the one before it is cracked in this run. File 1 is always open. */
export function isLevelOpen(data: Pick<AppData, 'solved'>, level: number): boolean {
  return level <= 1 || data.solved.includes(level - 1);
}

/** Marks a campaign file cracked in this run and in the notebook. */
export function markSolved(data: AppData, level: number): AppData {
  return { ...data, solved: levelList([...data.solved, level]), notebook: levelList([...data.notebook, level]) };
}

export function markBonusDone(data: AppData, id: BonusId): AppData {
  return { ...data, bonusDone: bonusList([...data.bonusDone, id]) };
}

/** The title reveal can be replayed once the last file has ever been cracked. Before that it stays hidden. */
export function isRevealUnlocked(data: Pick<AppData, 'notebook'>): boolean {
  return data.notebook.includes(FINAL_LEVEL);
}

export function markDailyDone(data: AppData, dateKey: string): AppData {
  return { ...data, dailyDone: dateList([...data.dailyDone, dateKey]) };
}

/**
 * Continue on the start screen: the next file to crack in this run. Null until a file is cracked
 * in this run, and once every file is cracked.
 */
export function continueLevel(data: Pick<AppData, 'solved'>): number | null {
  if (data.solved.length === 0) return null;
  const next = LEVELS.find((l) => !data.solved.includes(l.level) && isLevelOpen(data, l.level));
  return next ? next.level : null;
}

/** Starts a new run on another seed. The notebook and dailies stay. */
export function startRun(data: AppData, seed: string): AppData {
  return { ...data, seed, solved: [] };
}

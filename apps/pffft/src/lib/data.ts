/**
 * Pffft!'s saved data: its shape and sanitizers. Pure TypeScript with no React or @hp/shared imports,
 * so node --test can run it.
 *
 * - Field store fields (saveFields): mode, current level, Challenge progress, the Creative workspace
 *   and the pump color, plus the Music and Sound effects settings.
 * - List store creations (saveList): saved Creative creations, one record each.
 * Both go in backups. Reset app data deletes the whole pffft_data database.
 */
import { COLORS, isColor, sanitizeScene, type ColorId, type SavedScene } from './balloon.ts';
import { LEVELS } from './levels.ts';

export const DATA_STORE = 'fields';
export const CREATIONS_STORE = 'creations';
export const DATA_VERSION = 1;
export const MAX_CREATIONS = 100;
export const NAME_MAX_LENGTH = 40;

export type Mode = 'creative' | 'challenge';

export interface LevelProgress {
  best: number;
  stars: 0 | 1 | 2 | 3;
}

export interface AppData {
  mode: Mode;
  levelId: string;
  progress: Record<string, LevelProgress>;
  workspace: SavedScene;
  color: ColorId;
  /** Title music. On unless turned off. */
  music: boolean;
  /** Sound effects (pump puffs, squeaks, pops, the star fanfare). On unless turned off. */
  sound: boolean;
}

export interface Creation {
  id: string;
  name: string;
  savedAt: string;
  scene: SavedScene;
}

export const EMPTY_DATA: AppData = {
  mode: 'creative',
  levelId: LEVELS[0].id,
  progress: {},
  workspace: { balloons: [], joins: [] },
  color: COLORS[0],
  music: true,
  sound: true,
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function sanitizeProgress(raw: unknown): Record<string, LevelProgress> {
  const out: Record<string, LevelProgress> = {};
  if (!isObj(raw)) return out;
  // Only known level ids become keys, so nothing unsafe can.
  for (const level of LEVELS) {
    const item = Object.prototype.hasOwnProperty.call(raw, level.id) ? raw[level.id] : undefined;
    if (!isObj(item)) continue;
    const best = typeof item.best === 'number' && Number.isFinite(item.best) ? Math.min(Math.max(Math.round(item.best), 0), 2000) : 0;
    const stars = item.stars === 1 || item.stars === 2 || item.stars === 3 ? item.stars : 0;
    out[level.id] = { best, stars };
  }
  return out;
}

/** Rebuilds data from known fields only. Returns null if the input isn't usable. */
export function sanitizeData(raw: unknown): AppData | null {
  if (!isObj(raw)) return null;
  const levelId = typeof raw.levelId === 'string' && LEVELS.some((l) => l.id === raw.levelId) ? raw.levelId : EMPTY_DATA.levelId;
  return {
    mode: raw.mode === 'challenge' ? 'challenge' : 'creative',
    levelId,
    progress: sanitizeProgress(raw.progress),
    workspace: sanitizeScene(raw.workspace),
    color: isColor(raw.color) ? raw.color : EMPTY_DATA.color,
    music: raw.music !== false,
    sound: raw.sound !== false,
  };
}

export function sanitizeCreations(raw: unknown): Creation[] {
  if (!Array.isArray(raw)) return [];
  const out: Creation[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (out.length >= MAX_CREATIONS) break;
    if (!isObj(item) || typeof item.id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(item.id) || seen.has(item.id)) continue;
    const name = typeof item.name === 'string' ? item.name.trim().slice(0, NAME_MAX_LENGTH) : '';
    const savedAt = typeof item.savedAt === 'string' && !Number.isNaN(Date.parse(item.savedAt)) ? new Date(item.savedAt).toISOString() : '';
    const scene = sanitizeScene(item.scene);
    if (!name || !savedAt || scene.balloons.length === 0) continue;
    seen.add(item.id);
    out.push({ id: item.id, name, savedAt, scene });
  }
  return out;
}

export interface BackupData {
  data: AppData;
  creations: Creation[];
}

/** The backup's data section: the fields plus the creations list. */
export function toBackup(data: AppData, creations: readonly Creation[]): Record<string, unknown> {
  return { ...data, creations: [...creations] };
}

export function sanitizeBackup(raw: unknown): BackupData | null {
  const data = sanitizeData(raw);
  if (!data || !isObj(raw)) return null;
  return { data, creations: sanitizeCreations(raw.creations) };
}

/** A level is open once the one before it has at least one star. The first is always open. */
export function isUnlocked(progress: Readonly<Record<string, LevelProgress>>, index: number): boolean {
  if (index <= 0) return true;
  const before = LEVELS[index - 1];
  return Boolean(before && (progress[before.id]?.stars ?? 0) >= 1);
}

/** Keeps the best score and the most stars for a level. */
export function recordResult(
  progress: Readonly<Record<string, LevelProgress>>,
  levelId: string,
  score: number,
  stars: 0 | 1 | 2 | 3
): { progress: Record<string, LevelProgress>; newBest: boolean } {
  const old = progress[levelId];
  const newBest = !old || score > old.best;
  const next: LevelProgress = { best: Math.max(old?.best ?? 0, score), stars: Math.max(old?.stars ?? 0, stars) as 0 | 1 | 2 | 3 };
  return { progress: { ...progress, [levelId]: next }, newBest };
}

export function nextLevelId(levelId: string): string | null {
  const i = LEVELS.findIndex((l) => l.id === levelId);
  return i >= 0 && i < LEVELS.length - 1 ? LEVELS[i + 1].id : null;
}

export function defaultCreationName(creations: readonly Creation[]): string {
  return 'Creation ' + (creations.length + 1);
}

export type ContinueTo = 'creative' | 'challenge';

/**
 * Continue on the start screen goes back to the last mode in play when it has balloons on it:
 * the saved Creative workspace, or the Challenge level in play this session. When only the other
 * mode has balloons, Continue opens that one. Null when there are no balloons anywhere.
 */
export function continueTarget(mode: Mode, creativeBalloons: number, challengeBalloons: number): ContinueTo | null {
  if (mode === 'challenge' && challengeBalloons > 0) return 'challenge';
  if (creativeBalloons > 0) return 'creative';
  if (challengeBalloons > 0) return 'challenge';
  return null;
}

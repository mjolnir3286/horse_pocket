import type { AppDatabase } from './appDatabase.ts';

/**
 * Local, just-for-fun achievements (#49).
 *
 * - Each app passes its own list (id, name, short hint) and calls `earn(id)` when a person first uses
 *   a feature. Repeat calls and unknown ids are ignored.
 * - Records (`{ id, earnedAt }`) live in their own IndexedDB object store, `ACHIEVEMENTS_STORE`, inside
 *   the app's own database. Add `ACHIEVEMENTS_STORE` to the app's `stores` and raise its database `version`.
 * - Achievements are NOT part of a backup. Never read this store in `exportData` or write it in an
 *   import. Reset deletes the whole `<appId>_data` database, so it clears them too.
 * - Existing users start fresh (nothing is awarded retroactively). Records whose id is no longer in the
 *   app's list are removed on load.
 * - Nothing is sent anywhere.
 */
export const ACHIEVEMENTS_STORE = 'achievements';
/** Kept in the database's meta store (not user data, not in backups). `false` means toasts are off. */
export const ACHIEVEMENT_TOASTS_KEY = 'achievement_toasts';

export interface AchievementDef {
  /** Stable id, for example `add-food`. Never reuse an id for a different feature. */
  id: string;
  name: string;
  /** Short hint, shown once the achievement is earned. */
  hint: string;
}

export interface AchievementRecord {
  id: string;
  /** ISO date and time it was earned. */
  earnedAt: string;
}

export interface AchievementsState {
  /** True once saved records have loaded. */
  ready: boolean;
  /** Earned achievements, id to earned date. */
  earned: Readonly<Record<string, string>>;
  /** Whether a small toast shows when one is earned. */
  toasts: boolean;
  /** The achievement to show in the toast right now, if any. */
  toast: AchievementDef | null;
}

/** The parts of `AppDatabase` the engine uses. */
export type AchievementsDatabase = Pick<AppDatabase, 'loadCollection' | 'readMeta' | 'writeMeta'> & {
  /** Saves are made with `{ quiet: true }`, so a failure never shows the app's "save failed" banner. */
  saveCollection<T>(store: string, items: readonly T[], getId: (item: T) => string, options?: { quiet?: boolean }): Promise<boolean>;
};

export interface AchievementsOptions {
  database: AchievementsDatabase;
  /** The app's whole list. */
  list: readonly AchievementDef[];
  /** For tests. */
  now?: () => Date;
}

export interface Achievements {
  readonly list: readonly AchievementDef[];
  /** Reads saved records. Safe to call more than once. Never throws. */
  load: () => Promise<void>;
  /** Marks a feature as used for the first time. Ignores repeats and unknown ids. Never throws. */
  earn: (id: string) => void;
  setToasts: (on: boolean) => void;
  dismissToast: () => void;
  getState: () => AchievementsState;
  subscribe: (listener: () => void) => () => void;
}

function isRecord(value: unknown): value is AchievementRecord {
  if (typeof value !== 'object' || value === null) return false;
  const r = value as Record<string, unknown>;
  return typeof r.id === 'string' && typeof r.earnedAt === 'string';
}

export function createAchievements(options: AchievementsOptions): Achievements {
  const { database, list } = options;
  const now = options.now ?? (() => new Date());
  const defs = new Map(list.map((d) => [d.id, d]));
  const records = new Map<string, AchievementRecord>();
  const queued: string[] = [];
  const listeners = new Set<() => void>();
  let loading: Promise<void> | null = null;
  // After a failed load, earn() retries the load once. `loadFailed` stops earn() from starting a load that was never asked for.
  let loadFailed = false;
  let retried = false;
  const retryLoadOnce = () => {
    if (loadFailed && loading === null && !retried) {
      retried = true;
      void load();
    }
  };
  let state: AchievementsState = { ready: false, earned: {}, toasts: true, toast: null };

  const set = (patch: Partial<AchievementsState>) => {
    state = { ...state, ...patch };
    for (const l of listeners) l();
  };
  const earnedMap = () => Object.fromEntries([...records.values()].map((r) => [r.id, r.earnedAt]));
  const save = () => void database.saveCollection(ACHIEVEMENTS_STORE, [...records.values()], (r) => r.id, { quiet: true });

  const award = (id: string) => {
    const def = defs.get(id);
    if (!def || records.has(id)) return;
    records.set(id, { id, earnedAt: now().toISOString() });
    save();
    set({ earned: earnedMap(), toast: state.toasts ? def : state.toast });
  };

  const load = () => {
    loading ??= (async () => {
      try {
        const saved = (await database.loadCollection<unknown>(ACHIEVEMENTS_STORE)).filter(isRecord);
        for (const r of saved) if (defs.has(r.id)) records.set(r.id, { id: r.id, earnedAt: r.earnedAt });
        const toasts = (await database.readMeta(ACHIEVEMENT_TOASTS_KEY)) !== false;
        // A retired id is simply removed.
        if (records.size !== saved.length) save();
        loadFailed = false;
        set({ ready: true, earned: earnedMap(), toasts });
        while (queued.length) award(queued.shift() as string);
      } catch {
        // Storage trouble: achievements are optional, so stay quiet and keep the app working.
        loadFailed = true;
        loading = null;
        // An earn arrived while this load was running: give it the one retry.
        if (queued.length) retryLoadOnce();
      }
    })();
    return loading;
  };

  return {
    list,
    load,
    earn: (id) => {
      if (!defs.has(id)) return;
      if (state.ready) award(id);
      else {
        if (!queued.includes(id)) queued.push(id);
        // The load failed earlier: try it once more. A load still running is left alone.
        retryLoadOnce();
      }
    },
    setToasts: (on) => {
      set({ toasts: on, toast: on ? state.toast : null });
      void database.writeMeta(ACHIEVEMENT_TOASTS_KEY, on);
    },
    dismissToast: () => {
      if (state.toast) set({ toast: null });
    },
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

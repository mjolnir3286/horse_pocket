/**
 * Portal customization state (#333): custom tile order (keyed by app id) and
 * Normal / Compact tile size, persisted locally in localStorage.
 */

export type TileSize = 'normal' | 'compact';

export interface PortalPreferences {
  order: string[] | null;
  size: TileSize;
}

export const PORTAL_PREFS_KEY = 'portal_layout_v1';

export const DEFAULT_PREFERENCES: PortalPreferences = {
  order: null,
  size: 'normal',
};

export interface OrderableApp {
  id: string;
  name: string;
}

function compareAlphabetical(a: OrderableApp, b: OrderableApp): number {
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.id.localeCompare(b.id);
}

/** Default alphabetical order of app ids by app name. */
export function defaultOrder(apps: readonly OrderableApp[]): string[] {
  return [...apps].sort(compareAlphabetical).map((a) => a.id);
}

/**
 * Resolve the displayed app list from the repo's apps and an optional saved order:
 * - Unknown/removed app ids are dropped.
 * - Duplicate saved ids are ignored after the first occurrence.
 * - Newly added apps not in the saved order are appended at the end in alphabetical order.
 */
export function resolveAppOrder<T extends OrderableApp>(
  apps: readonly T[],
  savedOrder: readonly string[] | null | undefined
): T[] {
  const sorted = [...apps].sort(compareAlphabetical);
  if (!savedOrder || savedOrder.length === 0) return sorted;

  const byId = new Map(sorted.map((app) => [app.id, app]));
  const result: T[] = [];
  const seen = new Set<string>();

  for (const id of savedOrder) {
    if (seen.has(id)) continue;
    const app = byId.get(id);
    if (!app) continue;
    seen.add(id);
    result.push(app);
  }

  for (const app of sorted) {
    if (!seen.has(app.id)) result.push(app);
  }

  return result;
}

/** Move `fromId` to the slot currently occupied by `toId`, shifting tiles in between. */
export function moveAppId(order: readonly string[], fromId: string, toId: string): string[] {
  if (fromId === toId) return [...order];
  const fromIdx = order.indexOf(fromId);
  const toIdx = order.indexOf(toId);
  if (fromIdx === -1 || toIdx === -1) return [...order];
  const next = [...order];
  next.splice(fromIdx, 1);
  next.splice(toIdx, 0, fromId);
  return next;
}

/** Move `id` one slot earlier (-1) or later (+1). */
export function stepAppId(order: readonly string[], id: string, delta: -1 | 1): string[] {
  const idx = order.indexOf(id);
  if (idx === -1) return [...order];
  const target = idx + delta;
  if (target < 0 || target >= order.length) return [...order];
  const next = [...order];
  next.splice(idx, 1);
  next.splice(target, 0, id);
  return next;
}

/** True when tile size or resolved tile order differs from the alphabetical Normal default. */
export function isCustomized(apps: readonly OrderableApp[], prefs: PortalPreferences): boolean {
  if (prefs.size !== 'normal') return true;
  if (!prefs.order) return false;
  const resolved = resolveAppOrder(apps, prefs.order).map((a) => a.id);
  const defaults = defaultOrder(apps);
  if (resolved.length !== defaults.length) return true;
  return resolved.some((id, i) => id !== defaults[i]);
}

function defaultStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

export function loadPreferences(storage: Storage | undefined = defaultStorage()): PortalPreferences {
  if (!storage) return { ...DEFAULT_PREFERENCES };
  try {
    const raw = storage.getItem(PORTAL_PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return { ...DEFAULT_PREFERENCES };
    const record = parsed as { order?: unknown; size?: unknown };
    const size: TileSize = record.size === 'compact' ? 'compact' : 'normal';
    const order =
      Array.isArray(record.order) && record.order.every((item) => typeof item === 'string' && item.length > 0)
        ? [...record.order]
        : null;
    return { order, size };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(
  prefs: PortalPreferences,
  storage: Storage | undefined = defaultStorage()
): void {
  if (!storage) return;
  try {
    if (prefs.size === 'normal' && (!prefs.order || prefs.order.length === 0)) {
      storage.removeItem(PORTAL_PREFS_KEY);
    } else {
      storage.setItem(PORTAL_PREFS_KEY, JSON.stringify({ order: prefs.order, size: prefs.size }));
    }
  } catch {
    // Private mode or blocked storage: customization stays active for this session only.
  }
}

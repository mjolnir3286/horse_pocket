/**
 * Handkerchief's saved data: shapes, patterns, props, rooms, and their sanitizers.
 * Pure TypeScript with no React, DOM or @hp/shared imports, so node --test can run it.
 */
export const DATA_VERSION = 1;
export const DB_VERSION = 1;
export const FIELDS_STORE = 'fields';
export const ROOMS_STORE = 'rooms';
export const CREATIONS_STORE = 'creations';
export const GRID = 8;
export const NAME_MAX = 40;
const MAX_SHAPES = 600;
const MAX_POINTS = 1200;
const MAX_ITEMS = 300;
const MAX_LIST = 1000;

/** Drawing coordinates run 0 to 100 on both axes. */
export type ShapeType = 'line' | 'rect' | 'roundRect' | 'ellipse' | 'triangle' | 'path';

export interface Shape {
  t: ShapeType;
  /** x,y pairs. Boxes (rect, roundRect, ellipse, triangle) use two corners; line two ends; path many points. */
  pts: number[];
  fill: string | null;
  stroke: string | null;
  w: number;
}

export type PatternType = 'wallpaper' | 'flooring' | 'rug';

export interface Pattern {
  id: string;
  kind: 'pattern';
  type: PatternType;
  name: string;
  bg: string;
  shapes: Shape[];
  /** Rugs only. */
  rugShape?: 'rect' | 'oval';
  /** Rugs only: footprint in floor tiles. */
  w?: number;
  d?: number;
  /** Wallpaper only: the drawing covers the whole wall height instead of repeating. */
  tall?: boolean;
}

export type PropCategory = 'furniture' | 'window' | 'lighting' | 'wallart' | 'decor';
export type Placement = 'floor' | 'wall' | 'tabletop';

export interface Prop {
  id: string;
  kind: 'prop';
  name: string;
  category: PropCategory;
  placement: Placement;
  /** Footprint width in tiles (wall items: width along the wall). */
  w: number;
  /** Height in units (one unit is a tile). */
  h: number;
  front: Shape[];
  back: Shape[] | null;
}

export type Creation = Pattern | Prop;

export interface Item {
  id: string;
  /** A catalog id (`c:...`) or a creation id. */
  ref: string;
  /** Floor and tabletop: the footprint's low corner. Wall items: unused on the fixed axis. */
  x: number;
  y: number;
  /** Wall items: which wall, and the height of the bottom edge. */
  wall?: 'left' | 'right';
  z: number;
  /** 0 front-left, 1 front-right, 2 back-right, 3 back-left. */
  rot: number;
  scale: number;
  layer: number;
}

export interface Room {
  id: string;
  name: string;
  /** GRID strings of GRID characters, '1' for a floor tile. Row index is y, character index is x. */
  tiles: string[];
  wallL: string;
  wallR: string;
  floor: string;
  items: Item[];
  /** Custom pieces that belong only to this room (from an imported room file). */
  custom: Creation[];
  updatedAt: string;
}

export interface Settings {
  lastRoomId: string;
  music: boolean;
  sfx: boolean;
  /** Where the Add button was dragged to, or null for its usual corner. */
  fab: { x: number; y: number } | null;
}
export const DEFAULT_SETTINGS: Settings = { lastRoomId: '', music: true, sfx: true, fab: null };

export interface AppData {
  settings: Settings;
  rooms: Room[];
  creations: Creation[];
}
export const EMPTY_DATA: AppData = { settings: DEFAULT_SETTINGS, rooms: [], creations: [] };

export function makeId(prefix: string): string {
  return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

const record = (v: unknown): Record<string, unknown> | null =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const num = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
const text = (v: unknown, max: number, fallback: string): string => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : fallback);
const oneOf = <T extends string>(v: unknown, options: readonly T[], fallback: T): T => (options.includes(v as T) ? (v as T) : fallback);
const ID_RE = /^[A-Za-z0-9:_-]{1,80}$/;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const color = (v: unknown): string | null => (typeof v === 'string' && COLOR_RE.test(v) ? v : null);

export function sanitizeShapes(value: unknown): Shape[] {
  const out: Shape[] = [];
  for (const raw of list(value, MAX_SHAPES)) {
    const s = record(raw);
    if (!s) continue;
    const t = oneOf<ShapeType | ''>(s.t, ['line', 'rect', 'roundRect', 'ellipse', 'triangle', 'path'], '');
    if (!t) continue;
    const pts = list(s.pts, MAX_POINTS * 2).map((n) => num(n, -100, 200, 0));
    if (pts.length < 4 || pts.length % 2) continue;
    out.push({ t, pts, fill: color(s.fill), stroke: color(s.stroke), w: num(s.w, 0, 30, 2) });
  }
  return out;
}

/** A creation rebuilt from known fields, or null. Catalog ids are reserved and refused. */
export function sanitizeCreation(value: unknown): Creation | null {
  const c = record(value);
  if (!c || typeof c.id !== 'string' || !ID_RE.test(c.id) || c.id.startsWith('c:')) return null;
  if (c.kind === 'pattern') {
    const type = oneOf<PatternType>(c.type, ['wallpaper', 'flooring', 'rug'], 'wallpaper');
    const out: Pattern = { id: c.id, kind: 'pattern', type, name: text(c.name, NAME_MAX, 'Pattern'), bg: color(c.bg) ?? '#f4ead8', shapes: sanitizeShapes(c.shapes) };
    if (type === 'rug') {
      out.rugShape = oneOf(c.rugShape, ['rect', 'oval'] as const, 'rect');
      out.w = num(c.w, 1, 4, 2);
      out.d = num(c.d, 1, 4, 2);
    }
    if (type === 'wallpaper' && c.tall === true) out.tall = true;
    return out;
  }
  if (c.kind === 'prop') {
    const front = sanitizeShapes(c.front);
    if (front.length === 0) return null;
    const back = sanitizeShapes(c.back);
    return {
      id: c.id,
      kind: 'prop',
      name: text(c.name, NAME_MAX, 'Prop'),
      category: oneOf<PropCategory>(c.category, ['furniture', 'window', 'lighting', 'wallart', 'decor'], 'decor'),
      placement: oneOf<Placement>(c.placement, ['floor', 'wall', 'tabletop'], 'floor'),
      w: num(c.w, 0.5, 3, 1),
      h: num(c.h, 0.25, 3, 1),
      front,
      back: back.length ? back : null,
    };
  }
  return null;
}

export function sanitizeCreations(value: unknown): Creation[] {
  const seen = new Set<string>();
  const out: Creation[] = [];
  for (const raw of list(value, MAX_LIST)) {
    const c = sanitizeCreation(raw);
    if (c && !seen.has(c.id)) {
      seen.add(c.id);
      out.push(c);
    }
  }
  return out;
}

export function sanitizeTiles(value: unknown): string[] | null {
  const rows = list(value, GRID).map((r) => (typeof r === 'string' ? r : ''));
  const tiles = Array.from({ length: GRID }, (_, y) =>
    Array.from({ length: GRID }, (_, x) => (rows[y]?.[x] === '1' ? '1' : '0')).join('')
  );
  return tiles.some((r) => r.includes('1')) ? tiles : null;
}

export function sanitizeRoom(value: unknown): Room | null {
  const r = record(value);
  if (!r || typeof r.id !== 'string' || !ID_RE.test(r.id)) return null;
  const tiles = sanitizeTiles(r.tiles);
  if (!tiles) return null;
  const ref = (v: unknown, fallback: string) => (typeof v === 'string' && ID_RE.test(v) ? v : fallback);
  const items: Item[] = [];
  const seen = new Set<string>();
  for (const raw of list(r.items, MAX_ITEMS)) {
    const i = record(raw);
    if (!i || typeof i.id !== 'string' || !ID_RE.test(i.id) || seen.has(i.id) || typeof i.ref !== 'string' || !ID_RE.test(i.ref)) continue;
    seen.add(i.id);
    const item: Item = {
      id: i.id,
      ref: i.ref,
      x: num(i.x, -1, GRID, 0),
      y: num(i.y, -1, GRID, 0),
      z: num(i.z, 0, 3, 0),
      rot: Math.round(num(i.rot, 0, 3, 0)),
      scale: num(i.scale, 0.5, 1.5, 1),
      layer: Math.round(num(i.layer, -50, 50, 0)),
    };
    if (i.wall === 'left' || i.wall === 'right') item.wall = i.wall;
    items.push(item);
  }
  return {
    id: r.id,
    name: text(r.name, NAME_MAX, 'Room'),
    tiles,
    wallL: ref(r.wallL, 'c:warm-cream'),
    wallR: ref(r.wallR, 'c:warm-cream'),
    floor: ref(r.floor, 'c:honey-oak'),
    items,
    custom: sanitizeCreations(r.custom),
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt.slice(0, 40) : '',
  };
}

export function sanitizeRooms(value: unknown): Room[] {
  const seen = new Set<string>();
  const out: Room[] = [];
  for (const raw of list(value, MAX_LIST)) {
    const r = sanitizeRoom(raw);
    if (r && !seen.has(r.id)) {
      seen.add(r.id);
      out.push(r);
    }
  }
  return out;
}

export function sanitizeSettings(value: unknown): Settings {
  const s = record(value) ?? {};
  return {
    lastRoomId: typeof s.lastRoomId === 'string' && ID_RE.test(s.lastRoomId) ? s.lastRoomId : '',
    music: s.music !== false,
    sfx: s.sfx !== false,
    fab: record(s.fab) ? { x: num(record(s.fab)!.x, 0, 1, 1), y: num(record(s.fab)!.y, 0, 1, 1) } : null,
  };
}

/** A whole backup's data rebuilt from known fields, or null when it isn't Handkerchief data. */
export function sanitizeData(value: unknown): AppData | null {
  const d = record(value);
  if (!d || !Array.isArray(d.rooms) || !Array.isArray(d.creations)) return null;
  return { settings: sanitizeSettings(d.settings), rooms: sanitizeRooms(d.rooms), creations: sanitizeCreations(d.creations) };
}

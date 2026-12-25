/** Room rules: shape presets, the tile grid, walls, placing and moving items. */
import { GRID, makeId, type Creation, type Item, type Room } from './data.ts';
import { footprint, project, TH, TZ, type Box } from './iso.ts';

export const PRESETS = [
  { id: 'square', name: 'Square' },
  { id: 'rectangle', name: 'Rectangle' },
  { id: 'lshape', name: 'L-Shape' },
  { id: 'nook', name: 'Corner Nook' },
] as const;
export type PresetId = (typeof PRESETS)[number]['id'];

function fill(test: (x: number, y: number) => boolean): string[] {
  return Array.from({ length: GRID }, (_, y) => Array.from({ length: GRID }, (_, x) => (test(x, y) ? '1' : '0')).join(''));
}

export function presetTiles(id: PresetId): string[] {
  if (id === 'square') return fill((x, y) => x < 6 && y < 6);
  if (id === 'rectangle') return fill((x, y) => x < 8 && y < 5);
  if (id === 'lshape') return fill((x, y) => x < 7 && y < 7 && !(x >= 4 && y >= 4));
  // A 5 by 5 room with a 2 by 2 alcove.
  return fill((x, y) => (x < 5 && y < 5) || (x >= 5 && x < 7 && y < 2));
}

export function hasTile(tiles: readonly string[], x: number, y: number): boolean {
  return tiles[y]?.[x] === '1';
}

/** Sets one tile. The last tile can't be removed. */
export function setTile(tiles: readonly string[], x: number, y: number, on: boolean): string[] {
  if (x < 0 || y < 0 || x >= GRID || y >= GRID || hasTile(tiles, x, y) === on) return tiles as string[];
  const next = tiles.map((row, j) => (j === y ? row.slice(0, x) + (on ? '1' : '0') + row.slice(x + 1) : row));
  return next.some((r) => r.includes('1')) ? next : (tiles as string[]);
}

export interface Walls {
  /** Left wall: for each row y with floor, the x of its back edge. */
  left: { y: number; x: number }[];
  /** Right wall: for each column x with floor, the y of its back edge. */
  right: { x: number; y: number }[];
  /** Back edges with floor behind them, drawn as low cutaway walls so that floor stays in view. */
  lowLeft: { y: number; x: number }[];
  lowRight: { x: number; y: number }[];
}

export const WALL_HEIGHT = 3;
export const LOW_WALL_HEIGHT = 0.3;

/** True when a full-height wall on the back edge at `line`, along tile `at`, would hide some floor. */
function hidesFloor(tiles: readonly string[], line: number, at: number, swap: boolean): boolean {
  // A wall of height z covers the floor up to z * TZ / TH tiles behind it, moving diagonally.
  const reach = (WALL_HEIGHT * TZ) / TH;
  for (const along of [0.1, 0.5, 0.9]) {
    for (let t = 0.05; t < reach; t += 0.1) {
      const across = Math.floor(line - t);
      const other = Math.floor(at + along - t);
      if (across < 0 || other < 0) break;
      if (swap ? hasTile(tiles, other, across) : hasTile(tiles, across, other)) return true;
    }
  }
  return false;
}

/** Splits back edges into full and cutaway walls. A straight run is treated as one wall. */
function splitWalls(tiles: readonly string[], lines: (number | null)[], swap: boolean): { full: [number, number][]; low: [number, number][] } {
  const full: [number, number][] = [];
  const low: [number, number][] = [];
  for (let at = 0; at < lines.length; ) {
    const line = lines[at];
    let end = at + 1;
    while (end < lines.length && lines[end] === line) end++;
    if (line !== null) {
      const run = Array.from({ length: end - at }, (_, i): [number, number] => [at + i, line]);
      (run.some(([i]) => hidesFloor(tiles, line, i, swap)) ? low : full).push(...run);
    }
    at = end;
  }
  return { full, low };
}

/** Walls stand only on the outer back edge: the first floor tile of each row and each column. */
export function wallsFor(tiles: readonly string[]): Walls {
  const rows = Array.from({ length: GRID }, (_, y) => {
    const x = tiles[y].indexOf('1');
    return x >= 0 ? x : null;
  });
  const columns = Array.from({ length: GRID }, (_, x) => {
    const y = tiles.findIndex((row) => row[x] === '1');
    return y >= 0 ? y : null;
  });
  const left = splitWalls(tiles, rows, false);
  const right = splitWalls(tiles, columns, true);
  return {
    left: left.full.map(([y, x]) => ({ y, x })),
    right: right.full.map(([x, y]) => ({ x, y })),
    lowLeft: left.low.map(([y, x]) => ({ y, x })),
    lowRight: right.low.map(([x, y]) => ({ x, y })),
  };
}

/** Screen bounds of the floor and walls. */
export function roomBounds(tiles: readonly string[]): { x: number; y: number; w: number; h: number } {
  const xs: number[] = [];
  const ys: number[] = [];
  const add = (x: number, y: number, z: number) => {
    const p = project(x, y, z);
    xs.push(p.x);
    ys.push(p.y);
  };
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      if (!hasTile(tiles, x, y)) continue;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) add(x + dx, y + dy, 0);
    }
  }
  const walls = wallsFor(tiles);
  for (const l of walls.left) {
    add(l.x, l.y, WALL_HEIGHT);
    add(l.x, l.y + 1, WALL_HEIGHT);
  }
  for (const r of walls.right) {
    add(r.x, r.y, WALL_HEIGHT);
    add(r.x + 1, r.y, WALL_HEIGHT);
  }
  for (const l of walls.lowLeft) add(l.x, l.y, LOW_WALL_HEIGHT);
  for (const r of walls.lowRight) add(r.x, r.y, LOW_WALL_HEIGHT);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

export function newRoom(name: string, preset: PresetId = 'square'): Room {
  return {
    id: makeId('r'),
    name,
    tiles: presetTiles(preset),
    wallL: 'c:warm-cream',
    wallR: 'c:warm-cream',
    floor: 'c:honey-oak',
    items: [],
    custom: [],
    updatedAt: new Date().toISOString(),
  };
}

export const SNAP = 0.25;
export const snap = (n: number) => Math.round(n / SNAP) * SNAP;

/** The part of the floor an item covers, as offsets from its stored x and y (scale grows it around its middle). */
export interface Span {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** True when the rectangle lies wholly on floor tiles. */
export function onFloor(tiles: readonly string[], x0: number, y0: number, x1: number, y1: number): boolean {
  const eps = 1e-6;
  if (x1 - x0 < eps || y1 - y0 < eps) return false;
  for (let y = Math.floor(y0 + eps); y < Math.ceil(y1 - eps); y++) {
    for (let x = Math.floor(x0 + eps); x < Math.ceil(x1 - eps); x++) if (!hasTile(tiles, x, y)) return false;
  }
  return true;
}

/**
 * Moves a floor item so the spot it covers stays wholly on floor tiles. When the wanted spot hangs past a
 * wall or into a notch, the item slides along the edge instead, or stays where it was.
 */
export function moveOnFloor(tiles: readonly string[], item: Item, span: Span, x: number, y: number): Item {
  const nx = snap(x);
  const ny = snap(y);
  const on = (ix: number, iy: number) => onFloor(tiles, ix + span.x0, iy + span.y0, ix + span.x1, iy + span.y1);
  if (on(nx, ny)) return { ...item, x: nx, y: ny };
  // Past a wall or into a notch: stop at the closest spot that still fits, sliding along the edge.
  const near = nearestSpot(tiles, span, nx, ny);
  if (on(near.x, near.y)) return { ...item, ...near };
  return item;
}

/** The closest spot to x, y where the span fits on the floor, or x, y itself when nothing fits. */
export function nearestSpot(tiles: readonly string[], span: Span, x: number, y: number): { x: number; y: number } {
  const round = (n: number) => Math.round(n * 1e6) / 1e6;
  const axis = (lo: number, hi: number) => {
    const out = new Set<number>();
    for (let i = -2; i <= GRID * 4 + 2; i++) out.add(round(i * SNAP));
    // Spots flush against a tile edge, even when the snap grid can't land there (scaled pieces).
    for (let k = 0; k <= GRID; k++) {
      out.add(round(k - lo));
      out.add(round(k - hi));
    }
    return [...out];
  };
  let best: { x: number; y: number } | null = null;
  let bestScore = Infinity;
  for (const cy of axis(span.y0, span.y1)) {
    for (const cx of axis(span.x0, span.x1)) {
      if (!onFloor(tiles, cx + span.x0, cy + span.y0, cx + span.x1, cy + span.y1)) continue;
      const score = Math.hypot(cx - x, cy - y);
      if (score < bestScore - 1e-9) {
        bestScore = score;
        best = { x: cx, y: cy };
      }
    }
  }
  return best ?? { x, y };
}

/** Pulls an item back onto the floor after a turn, a resize, or a floor change. */
export function keepOnFloor(tiles: readonly string[], item: Item, span: Span): Item {
  if (onFloor(tiles, item.x + span.x0, item.y + span.y0, item.x + span.x1, item.y + span.y1)) return item;
  return { ...item, ...nearestSpot(tiles, span, item.x, item.y) };
}

/** The fixed coordinate of a wall segment at a position along the wall, or null past its ends. */
export function wallAt(tiles: readonly string[], wall: 'left' | 'right', along: number): number | null {
  const walls = wallsFor(tiles);
  const cell = Math.floor(along);
  if (wall === 'left') return walls.left.find((l) => l.y === cell)?.x ?? null;
  return walls.right.find((r) => r.x === cell)?.y ?? null;
}

/** Puts a wall item with its middle at `along` and its bottom at height z, or keeps it when there is no wall there. */
export function moveOnWall(tiles: readonly string[], item: Item, width: number, height: number, wall: 'left' | 'right', along: number, z: number): Item {
  const start = snap(along - width / 2);
  const fixed = wallAt(tiles, wall, start + width / 2);
  if (fixed === null) return item;
  const nz = Math.max(0, Math.min(WALL_HEIGHT - Math.min(height, WALL_HEIGHT), snap(z)));
  return wall === 'left' ? { ...item, wall, x: fixed, y: start, z: nz } : { ...item, wall, x: start, y: fixed, z: nz };
}

/** A free spot near the middle of the floor for a new item. */
export function freeSpot(tiles: readonly string[], w: number, d: number, taken: readonly Box[]): { x: number; y: number } {
  const spots: { x: number; y: number; score: number }[] = [];
  const cells: [number, number][] = [];
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) if (hasTile(tiles, x, y)) cells.push([x, y]);
  const mx = cells.reduce((s, c) => s + c[0] + 0.5, 0) / cells.length;
  const my = cells.reduce((s, c) => s + c[1] + 0.5, 0) / cells.length;
  for (const [x, y] of cells) {
    let fits = true;
    for (let j = 0; j < Math.ceil(d); j++) for (let i = 0; i < Math.ceil(w); i++) if (!hasTile(tiles, x + i, y + j)) fits = false;
    const overlap = taken.some((b) => x < b.x1 && b.x0 < x + w && y < b.y1 && b.y0 < y + d);
    spots.push({ x, y, score: Math.hypot(x + w / 2 - mx, y + d / 2 - my) + (fits ? 0 : 100) + (overlap ? 50 : 0) });
  }
  spots.sort((a, b) => a.score - b.score);
  return { x: spots[0].x, y: spots[0].y };
}

/** Keeps items reachable after the floor changes: floor items move to a free spot, wall items to a wall. */
export function refitItems(room: Room, sizeOf: (item: Item) => { w: number; d: number; h: number; placement: string } | null): Item[] {
  const walls = wallsFor(room.tiles);
  return room.items.map((item) => {
    const size = sizeOf(item);
    if (!size) return item;
    if (size.placement === 'wall') {
      const wall = item.wall ?? 'left';
      const along = (wall === 'left' ? item.y : item.x) + size.w / 2;
      const fixed = wallAt(room.tiles, wall, along);
      if (fixed !== null) return wall === 'left' ? { ...item, x: fixed } : { ...item, y: fixed };
      const first = wall === 'left' ? walls.left[0].y : walls.right[0].x;
      return moveOnWall(room.tiles, item, size.w, size.h, wall, first + size.w / 2, item.z);
    }
    const fp = footprint(size.w, size.d, item.rot);
    if (hasTile(room.tiles, Math.floor(item.x + fp.w / 2 - 0.001), Math.floor(item.y + fp.d / 2 - 0.001))) return item;
    return { ...item, ...freeSpot(room.tiles, fp.w, fp.d, []) };
  });
}

/** Ids of custom pieces a room draws from. */
export function refsOf(room: Room): string[] {
  return [...new Set([room.wallL, room.wallR, room.floor, ...room.items.map((i) => i.ref)])].filter((r) => !r.startsWith('c:'));
}

/** Catalog first (handled by the caller), then pieces scoped to the room, then the Creations library. */
export function findCustom(room: Room | null, library: readonly Creation[], id: string): Creation | null {
  return room?.custom.find((c) => c.id === id) ?? library.find((c) => c.id === id) ?? null;
}

/**
 * 3/4 isometric math. x runs down to the right, y down to the left, z up.
 * The two back walls sit on the low x and low y edges.
 */
export const TW = 64;
export const TH = 32;
export const TZ = 34;

export interface Point {
  x: number;
  y: number;
}

export function project(x: number, y: number, z = 0): Point {
  return { x: ((x - y) * TW) / 2, y: ((x + y) * TH) / 2 - z * TZ };
}

/** The floor movement that matches a screen movement. */
export function unprojectDelta(sx: number, sy: number): Point {
  return { x: (sx / (TW / 2) + sy / (TH / 2)) / 2, y: (sy / (TH / 2) - sx / (TW / 2)) / 2 };
}

/** The floor point under a screen point. */
export const unproject = unprojectDelta;

export const ROTATION_NAMES = ['Front left', 'Front right', 'Back right', 'Back left'] as const;

export function nextRotation(rot: number, fourWay: boolean): number {
  return fourWay ? (rot + 1) % 4 : rot === 1 ? 0 : 1;
}

/** Which drawing a custom prop shows at a rotation, and whether it is mirrored. */
export function resolveView(rot: number, hasBack: boolean): { view: 'front' | 'back'; mirrored: boolean } {
  const r = ((rot % 4) + 4) % 4;
  const view = hasBack && r >= 2 ? 'back' : 'front';
  return { view, mirrored: r === 1 || r === 3 };
}

export interface Box {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
}

/**
 * Turns a box inside a w by d footprint. The front faces +y at rotation 0. Swapping x and y is exactly a
 * left-right mirror on screen, so 0/1 and 2/3 are mirror pairs.
 */
export function rotateBox(b: Box, w: number, d: number, rot: number): Box {
  const turn = (x: number, y: number): [number, number] =>
    rot === 1 ? [y, x] : rot === 2 ? [w - x, d - y] : rot === 3 ? [d - y, w - x] : [x, y];
  const [ax, ay] = turn(b.x0, b.y0);
  const [bx, by] = turn(b.x1, b.y1);
  return { x0: Math.min(ax, bx), y0: Math.min(ay, by), x1: Math.max(ax, bx), y1: Math.max(ay, by), z0: b.z0, z1: b.z1 };
}

export function footprint(w: number, d: number, rot: number): { w: number; d: number } {
  return rot % 2 === 0 ? { w, d } : { w: d, d: w };
}

const EPS = 1e-6;
const center = (b: Box) => b.x0 + b.x1 + b.y0 + b.y1 + (b.z0 + b.z1) * 0.5;

/** How far up the screen one unit of height reaches, in floor units. */
const RISE = TZ / TH;

/** True when the two boxes cover some of the same screen. The outlines are hexagons with three edge directions. */
export function screenOverlap(a: Box, b: Box): boolean {
  const cross = (a0: number, a1: number, b0: number, b1: number) => a0 < b1 - EPS && b0 < a1 - EPS;
  return (
    cross(a.x0 - a.y1, a.x1 - a.y0, b.x0 - b.y1, b.x1 - b.y0) &&
    cross(a.x0 - a.z1 * RISE, a.x1 - a.z0 * RISE, b.x0 - b.z1 * RISE, b.x1 - b.z0 * RISE) &&
    cross(a.y0 - a.z1 * RISE, a.y1 - a.z0 * RISE, b.y0 - b.z1 * RISE, b.y1 - b.z0 * RISE)
  );
}

/** a lies wholly on the far side of b along some axis (the viewer looks from high x, y, and z). */
const under = (a: Box, b: Box) => a.x1 <= b.x0 + EPS || a.y1 <= b.y0 + EPS || a.z1 <= b.z0 + EPS;

/**
 * True when a must be painted before b. Boxes that share no screen don't constrain each other. Boxes that
 * cut into each other fall back to center depth.
 */
function behind(a: Box, b: Box): boolean {
  if (!screenOverlap(a, b)) return false;
  const ab = under(a, b);
  if (ab !== under(b, a)) return ab;
  return center(a) < center(b) - EPS;
}

/**
 * Painter's order: far things first. Falls back to center depth (then list order) if boxes block each
 * other in a loop. Where `layerOf` gives two overlapping entries different layers, the higher one is in front.
 */
export function depthSort<T>(list: readonly T[], boxOf: (t: T) => Box, layerOf?: (t: T) => number | null, orderOf?: (a: T, b: T) => boolean | null): T[] {
  const boxes = list.map(boxOf);
  const layers = list.map((t) => layerOf?.(t) ?? null);
  const before = (i: number, j: number) => {
    const a = layers[i];
    const b = layers[j];
    const forced = orderOf?.(list[i], list[j]);
    if (forced !== undefined && forced !== null) return forced;
    return a !== null && b !== null && a !== b && screenOverlap(boxes[i], boxes[j]) ? a < b : behind(boxes[i], boxes[j]);
  };
  const left = new Set(list.map((_, i) => i));
  const out: T[] = [];
  while (left.size) {
    let pick = -1;
    for (const i of left) {
      let blocked = false;
      for (const j of left) {
        if (i !== j && before(j, i)) {
          blocked = true;
          break;
        }
      }
      if (!blocked && (pick === -1 || center(boxes[i]) < center(boxes[pick]))) pick = i;
    }
    if (pick === -1) for (const i of left) if (pick === -1 || center(boxes[i]) < center(boxes[pick])) pick = i;
    left.delete(pick);
    out.push(list[pick]);
  }
  return out;
}

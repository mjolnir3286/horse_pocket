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

/** True when a must be painted before b. */
function behind(a: Box, b: Box): boolean {
  if (a.z1 <= b.z0 + EPS && a.x0 < b.x1 - EPS && b.x0 < a.x1 - EPS && a.y0 < b.y1 - EPS && b.y0 < a.y1 - EPS) return true;
  const sepAB = a.x1 <= b.x0 + EPS || a.y1 <= b.y0 + EPS;
  const sepBA = b.x1 <= a.x0 + EPS || b.y1 <= a.y0 + EPS;
  if (sepAB !== sepBA) return sepAB;
  return center(a) < center(b) - EPS;
}

/** Painter's order: far things first. Falls back to center depth if boxes overlap in a loop. */
export function depthSort<T>(list: readonly T[], boxOf: (t: T) => Box): T[] {
  const boxes = list.map(boxOf);
  const left = new Set(list.map((_, i) => i));
  const out: T[] = [];
  while (left.size) {
    let pick = -1;
    for (const i of left) {
      let blocked = false;
      for (const j of left) {
        if (i !== j && behind(boxes[j], boxes[i])) {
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

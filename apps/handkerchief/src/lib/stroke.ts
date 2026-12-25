/** Drawing math on 0-100 coordinates: smoothing, shape snapping, mirroring, grid snap, and hit tests. */
import type { Shape } from './data.ts';

export type Pt = [number, number];

export function pairs(flat: readonly number[]): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) out.push([flat[i], flat[i + 1]]);
  return out;
}

const round = (n: number) => Math.round(n * 10) / 10;
const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function segmentDistance(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len)) : 0;
  return dist(p, [a[0] + t * dx, a[1] + t * dy]);
}

/** Ramer-Douglas-Peucker: drops jitter points while keeping the ends and corners. */
export function simplify(points: Pt[], tolerance = 0.8): Pt[] {
  if (points.length < 3) return points.slice();
  const a = points[0];
  const b = points[points.length - 1];
  let worst = 0;
  let at = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = segmentDistance(points[i], a, b);
    if (d > worst) {
      worst = d;
      at = i;
    }
  }
  if (worst <= tolerance) return [a, b];
  return [...simplify(points.slice(0, at + 1), tolerance).slice(0, -1), ...simplify(points.slice(at), tolerance)];
}

/** Quadratic Bezier segments through the midpoints, as [control, end] pairs after the first point. */
export function smoothSegments(points: Pt[]): { c: Pt; to: Pt }[] {
  const out: { c: Pt; to: Pt }[] = [];
  for (let i = 1; i < points.length - 1; i++) {
    const next: Pt = i === points.length - 2 ? points[i + 1] : [(points[i][0] + points[i + 1][0]) / 2, (points[i][1] + points[i + 1][1]) / 2];
    out.push({ c: points[i], to: next });
  }
  if (points.length === 2) out.push({ c: points[0], to: points[1] });
  return out;
}

export interface Snapped {
  t: 'line' | 'rect' | 'ellipse' | 'triangle' | 'path';
  pts: number[];
}

/** Turns a rough stroke into a clean line, ellipse, rectangle, or triangle, or keeps it as a path. */
export function snapStroke(points: Pt[]): Snapped {
  const path: Snapped = { t: 'path', pts: points.flatMap((p) => [round(p[0]), round(p[1])]) };
  if (points.length < 2) return path;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const size = Math.hypot(x1 - x0, y1 - y0);
  if (size < 6) return path;
  const a = points[0];
  const b = points[points.length - 1];
  if (dist(a, b) > size * 0.6 && points.every((p) => segmentDistance(p, a, b) < Math.max(2, dist(a, b) * 0.07))) {
    return { t: 'line', pts: [a, b].flatMap((p) => [round(p[0]), round(p[1])]) };
  }
  if (dist(a, b) > size * 0.25) return path;
  const box = [round(x0), round(y0), round(x1), round(y1)];
  const w = (x1 - x0) / 2;
  const h = (y1 - y0) / 2;
  if (w < 2 || h < 2) return path;
  const cx = x0 + w;
  const cy = y0 + h;
  const off = points.reduce((sum, p) => sum + Math.abs(Math.hypot((p[0] - cx) / w, (p[1] - cy) / h) - 1), 0) / points.length;
  const corners = simplify([...points, points[0]], size * 0.09).length - 1;
  if (off < 0.09 && corners > 4) return { t: 'ellipse', pts: box };
  const nearEdge = points.reduce((sum, p) => sum + Math.min(p[0] - x0, x1 - p[0], p[1] - y0, y1 - p[1]), 0) / points.length;
  if (nearEdge < size * 0.04) return { t: 'rect', pts: box };
  if (corners === 3 || (corners === 4 && off >= 0.09)) return { t: 'triangle', pts: box };
  if (off < 0.14) return { t: 'ellipse', pts: box };
  return path;
}

export function gridSnap(p: Pt, step = 5): Pt {
  return [Math.round(p[0] / step) * step, Math.round(p[1] / step) * step];
}

/** The left-right mirror image of a shape, for symmetry drawing. */
export function mirrorShape(shape: Shape): Shape {
  const pts = shape.pts.map((n, i) => (i % 2 === 0 ? round(100 - n) : n));
  if (shape.t === 'rect' || shape.t === 'roundRect' || shape.t === 'ellipse' || shape.t === 'triangle') {
    [pts[0], pts[2]] = [pts[2], pts[0]];
  }
  return { ...shape, pts };
}

/** The outline of a shape as points, and whether it is closed. */
export function outline(shape: Shape): { points: Pt[]; closed: boolean } {
  const [x0, y0, x1, y1] = shape.pts;
  if (shape.t === 'rect' || shape.t === 'roundRect') return { points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], closed: true };
  if (shape.t === 'triangle') return { points: [[(x0 + x1) / 2, y0], [x1, y1], [x0, y1]], closed: true };
  if (shape.t === 'ellipse') {
    const points: Pt[] = [];
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      points.push([(x0 + x1) / 2 + (Math.abs(x1 - x0) / 2) * Math.cos(a), (y0 + y1) / 2 + (Math.abs(y1 - y0) / 2) * Math.sin(a)]);
    }
    return { points, closed: true };
  }
  const points = pairs(shape.pts);
  const closed = shape.t === 'path' && points.length > 2 && (shape.fill !== null || dist(points[0], points[points.length - 1]) < 4);
  return { points, closed };
}

export function inside(p: Pt, poly: readonly Pt[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** Index of the topmost shape under a point (on its outline, or inside when filled or closed), or -1. */
export function hitShape(shapes: readonly Shape[], p: Pt, slack = 3, closedInside = false): number {
  for (let i = shapes.length - 1; i >= 0; i--) {
    const { points, closed } = outline(shapes[i]);
    const edges = closed ? points.length : points.length - 1;
    for (let k = 0; k < edges; k++) {
      if (segmentDistance(p, points[k], points[(k + 1) % points.length]) <= slack + shapes[i].w / 2) return i;
    }
    if (closed && (closedInside || shapes[i].fill) && inside(p, points)) return i;
  }
  return -1;
}

/**
 * Tight bounds of drawn shapes, strokes included, with a little padding so stroke caps aren't cut.
 * Empty drawings keep the whole canvas.
 */
export function shapesBounds(shapes: readonly Shape[], pad = 0): { x: number; y: number; w: number; h: number } {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const s of shapes) {
    for (const [x, y] of outline(s).points) {
      xs.push(x - s.w / 2, x + s.w / 2);
      ys.push(y - s.w / 2, y + s.w / 2);
    }
  }
  if (!xs.length) return { x: 0, y: 0, w: 100, h: 100 };
  const x = Math.max(0, Math.min(...xs) - pad);
  const y = Math.max(0, Math.min(...ys) - pad);
  const x1 = Math.min(100, Math.max(...xs) + pad);
  const y1 = Math.min(100, Math.max(...ys) + pad);
  return { x, y, w: Math.max(1, x1 - x), h: Math.max(1, y1 - y) };
}

/** Padding around a trimmed drawing, in canvas units (about 3% of the canvas). */
export const TRIM_PAD = 3;

/**
 * The part of the canvas a see-through rug uses: the tight bounds of its drawing, as fractions of the
 * canvas. Rugs with a background, and drawings that fill the canvas, keep the whole canvas.
 */
export function rugTrim(p: { type: string; bg: string | null; shapes: readonly Shape[] }): { x: number; y: number; w: number; h: number } {
  const full = { x: 0, y: 0, w: 1, h: 1 };
  if (p.type !== 'rug' || p.bg !== null || !p.shapes.length) return full;
  const b = shapesBounds(p.shapes, TRIM_PAD);
  return { x: b.x / 100, y: b.y / 100, w: b.w / 100, h: b.h / 100 };
}

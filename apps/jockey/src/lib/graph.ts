/** Graphing helpers: sampling curves, nice ticks, and finding zeros and intersections. Pure TypeScript. */
import { evaluate } from './expr.ts';

export interface View {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export const DEFAULT_VIEW: View = { xMin: -10, xMax: 10, yMin: -10, yMax: 10 };

export interface Sample {
  x: number;
  /** null where the function is undefined. */
  y: number | null;
}

/** Evaluates an expression at x. Null when it is undefined or not finite there. */
export function evalAt(expr: string, x: number, degrees: boolean): number | null {
  const r = evaluate(expr, { degrees, ans: 0, x });
  return r.ok && Number.isFinite(r.value) ? r.value : null;
}

/** Checks an expression can be graphed: it must parse for some x. */
export function checkExpression(expr: string, degrees: boolean): string | null {
  if (!expr.trim()) return null;
  for (const x of [0.7, 1.3, -0.9, 2.1]) {
    const r = evaluate(expr, { degrees, ans: 0, x });
    if (r.ok) return null;
    if (r.error === 'Check the expression.' || r.error === 'Too long.') return r.error;
  }
  return null;
}

/**
 * Samples y = f(x) across the view. A jump across an asymptote (a big step that leaves the view, or a sign
 * change between two values far outside it) is marked by inserting an undefined point, so no vertical line is drawn.
 */
export function sample(expr: string, view: View, count: number, degrees: boolean): Sample[] {
  const out: Sample[] = [];
  const span = view.yMax - view.yMin;
  const step = (view.xMax - view.xMin) / Math.max(1, count - 1);
  for (let i = 0; i < count; i++) {
    const x = view.xMin + i * step;
    const y = evalAt(expr, x, degrees);
    const prev = out[out.length - 1];
    if (prev && prev.y !== null && y !== null) {
      const jump = Math.abs(y - prev.y);
      const outside = y > view.yMax || y < view.yMin || prev.y > view.yMax || prev.y < view.yMin;
      if (jump > span * 2 && (outside || Math.sign(y) !== Math.sign(prev.y))) out.push({ x: (x + prev.x) / 2, y: null });
    }
    out.push({ x, y });
  }
  return out;
}

/** Tick step that gives about TARGET ticks across a range, from 1, 2 or 5 times a power of ten. */
export function tickStep(range: number, target: number): number {
  const raw = range / Math.max(1, target);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const mult = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  return mult * mag;
}

export function ticks(min: number, max: number, target: number): number[] {
  const step = tickStep(max - min, target);
  const out: number[] = [];
  for (let t = Math.ceil(min / step - 1e-9) * step; t <= max + step * 1e-9; t += step) {
    out.push(Math.abs(t) < step * 1e-9 ? 0 : Number(t.toPrecision(12)));
  }
  return out;
}

export function tickLabel(v: number): string {
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1e6 || a < 1e-4) return v.toExponential(2).replace(/\.?0+e/, 'e');
  return String(Number(v.toPrecision(6)));
}

export interface Mark {
  x: number;
  y: number;
  kind: 'zero' | 'cross';
  /** Curve indexes involved. */
  curves: number[];
}

type Fn = (x: number) => number | null;

function bisect(f: Fn, a: number, b: number, fa: number): number | null {
  let lo = a;
  let hi = b;
  let flo = fa;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    const fm = f(mid);
    if (fm === null) return null;
    if (fm === 0) return mid;
    if (Math.sign(fm) === Math.sign(flo)) {
      lo = mid;
      flo = fm;
    } else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Roots of f in [min, max], from sign changes between samples, refined by bisection. Asymptote jumps are skipped. */
export function findRoots(f: Fn, min: number, max: number, samples = 400): number[] {
  const roots: number[] = [];
  const step = (max - min) / samples;
  let px = min;
  let py = f(min);
  const add = (x: number) => {
    if (!roots.some((r) => Math.abs(r - x) < step * 0.5)) roots.push(x);
  };
  if (py === 0) add(min);
  for (let i = 1; i <= samples; i++) {
    const x = i === samples ? max : min + i * step;
    const y = f(x);
    if (y !== null) {
      if (y === 0) add(x);
      else if (py !== null && py !== 0 && Math.sign(y) !== Math.sign(py)) {
        // A sign change across an asymptote is not a root: check the middle stays bounded.
        const mid = (px + x) / 2;
        const fm = f(mid);
        if (fm !== null && Math.abs(fm) <= Math.max(Math.abs(py), Math.abs(y)) * 1.0001 + 1e-12) {
          const r = bisect(f, px, x, py);
          if (r !== null) add(r);
        }
      }
    }
    px = x;
    py = y;
  }
  return roots;
}

export interface CurveFn {
  index: number;
  f: Fn;
}

/** Zeros of each visible curve and crossings between each pair, over the visible x range. */
export function findMarks(curves: readonly CurveFn[], min: number, max: number): Mark[] {
  const marks: Mark[] = [];
  for (const c of curves) {
    for (const x of findRoots(c.f, min, max)) marks.push({ x, y: 0, kind: 'zero', curves: [c.index] });
  }
  for (let i = 0; i < curves.length; i++) {
    for (let j = i + 1; j < curves.length; j++) {
      const a = curves[i];
      const b = curves[j];
      const diff: Fn = (x) => {
        const ya = a.f(x);
        const yb = b.f(x);
        return ya === null || yb === null ? null : ya - yb;
      };
      for (const x of findRoots(diff, min, max)) {
        const y = a.f(x);
        if (y !== null) marks.push({ x, y, kind: 'cross', curves: [a.index, b.index] });
      }
    }
  }
  return marks;
}

/** Zooms a view by FACTOR (above 1 zooms out) around a point given as fractions of the width and height. */
export function zoomView(v: View, factor: number, fx = 0.5, fy = 0.5): View {
  const cx = v.xMin + (v.xMax - v.xMin) * fx;
  const cy = v.yMax - (v.yMax - v.yMin) * fy;
  return {
    xMin: cx - (cx - v.xMin) * factor,
    xMax: cx + (v.xMax - cx) * factor,
    yMin: cy - (cy - v.yMin) * factor,
    yMax: cy + (v.yMax - cy) * factor,
  };
}

/** Moves a view by a drag of dx, dy pixels on a plot of w by h pixels. */
export function panView(v: View, dx: number, dy: number, w: number, h: number): View {
  const sx = ((v.xMax - v.xMin) * dx) / w;
  const sy = ((v.yMax - v.yMin) * dy) / h;
  return { xMin: v.xMin - sx, xMax: v.xMax - sx, yMin: v.yMin + sy, yMax: v.yMax + sy };
}

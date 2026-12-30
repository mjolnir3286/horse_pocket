import type { View } from './graph.ts';

/** Grid spacing in whole degrees for the current zoom. */
export function mapGridStep(view: View, w: number): 30 | 10 | 5 | 1 {
  const px = w / (view.xMax - view.xMin);
  for (const step of [1, 5, 10] as const) {
    if (step * px >= 50) return step;
  }
  return 30;
}

export function mapGridLines(min: number, max: number, step: number, limit: number): number[] {
  const out: number[] = [];
  for (let v = Math.ceil(Math.max(min, -limit) / step) * step; v <= Math.min(max, limit); v += step) out.push(v === 0 ? 0 : v);
  return out;
}

export function mapGridLabel(v: number, isLat: boolean): string {
  if (v === 0) return '0°';
  return Math.abs(v) + '°' + (isLat ? (v > 0 ? 'N' : 'S') : v > 0 ? 'E' : 'W');
}

/** Keeps the map's scale equal in both directions and keeps its centre on the world. */
export function fitMapView(v: View, w: number, h: number): View {
  let sx = v.xMax - v.xMin;
  const maxSpan = 360;
  const minSpan = 2;
  sx = Math.max(minSpan, Math.min(maxSpan, sx));
  const sy = (sx * h) / w;
  const cx = Math.max(-180, Math.min(180, (v.xMin + v.xMax) / 2));
  const cy0 = (v.yMin + v.yMax) / 2;
  const cy = sy >= 180 ? 0 : Math.max(-90, Math.min(90, cy0));
  return { xMin: cx - sx / 2, xMax: cx + sx / 2, yMin: cy - sy / 2, yMax: cy + sy / 2 };
}

export const MAP_START: View = { xMin: -180, xMax: 180, yMin: -90, yMax: 90 };

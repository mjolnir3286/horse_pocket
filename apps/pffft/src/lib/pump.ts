/**
 * Where the air pump sits in the world (bottom left), and its hit areas. Pure TypeScript.
 */
import type { Vec } from './balloon.ts';

export const PUMP = {
  body: { x: 14, y: 474, w: 40, h: 112 },
  rodX: 34,
  /** T-bar handle's top position; it travels down HANDLE_TRAVEL when pumped. */
  handleTop: 426,
  handleWidth: 50,
  handleHeight: 12,
} as const;

export const HANDLE_TRAVEL = 44;
/** Air a full stroke of the handle adds. */
export const STROKE_AIR = 0.16;
/** Air one tap on the pump adds. */
export const TAP_AIR = 0.08;
/** The nozzle's mouth, where a balloon's opening goes. */
export const NOZZLE: Vec = { x: 86, y: 556 };
/** Balloons grow out of the nozzle this way. */
export const GROW_DIR: Vec = { x: 1, y: 0 };
/** Where a fresh, uninflated balloon lies, by its opening (lip). */
export const LIMP_LIP: Vec = { x: 150, y: 512 };
export const LIMP_LENGTH = 110;
/** Drop the opening this close to the nozzle to put the balloon on it. */
export const ATTACH_REACH = 30;

export function handleY(offset: number): number {
  return PUMP.handleTop + offset;
}

export function hitHandle(p: Vec, offset: number): boolean {
  const y = handleY(offset);
  return Math.abs(p.x - PUMP.rodX) <= PUMP.handleWidth / 2 + 10 && p.y >= y - 18 && p.y <= y + PUMP.handleHeight + 14;
}

export function hitPumpBody(p: Vec): boolean {
  const b = PUMP.body;
  return p.x >= b.x - 6 && p.x <= b.x + b.w + 6 && p.y >= b.y - 6 && p.y <= b.y + b.h + 8;
}

/** Points along the limp balloon, from its lip out to its tip. */
export function limpPoints(lip: Vec, time = 0): Vec[] {
  const pts: Vec[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    pts.push({ x: lip.x + t * LIMP_LENGTH, y: lip.y + Math.sin(t * Math.PI * 2.2 + time * 0.002) * 5 * t + t * 4 });
  }
  return pts;
}

export function hitLimp(p: Vec, lip: Vec): boolean {
  return limpPoints(lip).some((q) => Math.hypot(q.x - p.x, q.y - p.y) <= 18);
}

export function nearNozzle(lip: Vec): boolean {
  return Math.hypot(lip.x - NOZZLE.x, lip.y - NOZZLE.y) <= ATTACH_REACH;
}

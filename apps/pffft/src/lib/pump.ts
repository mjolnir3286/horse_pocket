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
/** Air a full stroke of the handle adds: about twice the smallest twist bubble on a full-length balloon. */
export const STROKE_AIR = 0.12;
/** Air one tap on the pump adds: the same as a full stroke, and enough to reach MIN_AIR. */
export const TAP_AIR = 0.12;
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

/**
 * The slide-out pump: stowed, it sits just below the bottom edge of the play area with its handle
 * peeking in; pulled up (or tapped), it slides into its usual spot.
 */
/** How much of the stowed pump (its handle and rod top) peeks above the bottom edge. */
export const PEEK = 40;
/** Pulling the stowed pump up farther than this opens it; less lets it slide back. */
export const PULL_OPEN = 36;

/** The play area's bottom edge, in world units (the world is letterboxed on tall screens). */
export function visibleBottom(view: { scale: number; offY: number }, cssHeight: number): number {
  return (cssHeight - view.offY) / view.scale;
}

/** How far down the pump is drawn when fully stowed. */
export function stowedShift(bottom: number): number {
  return Math.max(0, bottom - PEEK - PUMP.handleTop);
}

/** Top of the pump's handle in world units, for a shift. */
export function pumpTop(shift: number, offset: number): number {
  return handleY(offset) + shift;
}

/** Whether a point is on the stowed pump's peeking handle or rod. */
export function hitStowed(p: Vec, shift: number, bottom: number): boolean {
  const top = pumpTop(shift, 0);
  const left = Math.min(PUMP.rodX - PUMP.handleWidth / 2, PUMP.body.x) - 14;
  const right = Math.max(PUMP.rodX + PUMP.handleWidth / 2, NOZZLE.x) + 8;
  return p.x >= left && p.x <= right && p.y >= top - 16 && p.y <= bottom + 2;
}

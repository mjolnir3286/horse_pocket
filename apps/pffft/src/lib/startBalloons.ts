/**
 * Start-screen balloon helpers: where each drifting party balloon is at a moment in time, which one a
 * tap lands on, and sending a popped balloon back below the bottom edge to float up again.
 * Pure math shared by the backdrop canvas and the unit tests.
 */

export interface Floater {
  /** Horizontal position as a fraction of the width. */
  x: number;
  /** Position along the vertical loop as a fraction of the loop length. */
  y: number;
  size: number;
  color: number;
  /** Upward speed in pixels per second. */
  speed: number;
  sway: number;
  phase: number;
  depth: number;
}

export interface FloaterSpot {
  x: number;
  y: number;
  /** Drawn radius. */
  r: number;
}

/** Extra loop length past the screen, so balloons leave fully at the top before coming back below. */
const LOOP_PAD = 160;
/** How far past the top of the loop a balloon starts. */
const LOOP_TOP = 60;

/** The center and radius of a drifting balloon at time t (seconds). */
export function floaterSpot(b: Floater, t: number, width: number, height: number): FloaterSpot {
  const span = height + LOOP_PAD;
  const y = span - ((((b.y * span + t * b.speed) % span) + span) % span) - LOOP_TOP;
  const x = b.x * width + Math.sin(t * 0.7 + b.phase) * b.sway;
  return { x, y, r: b.size * b.depth };
}

/** Smallest touch radius around a balloon, so small or far balloons are still easy to tap. */
export const MIN_HIT_RADIUS = 26;

/** Touch radius for a balloon: a bit larger than the balloon itself, never below the minimum. */
export function hitRadius(r: number): number {
  return Math.max(MIN_HIT_RADIUS, r * 1.45);
}

/**
 * Index of the balloon a tap at (px, py) lands on, or -1 for none. Balloons are drawn in order, so a
 * later one is on top; the top-most balloon whose touch radius holds the tap wins, and among those
 * the nearest center breaks the tie.
 */
export function hitFloater(floaters: readonly Floater[], px: number, py: number, t: number, width: number, height: number): number {
  let best = -1;
  let bestDist = Infinity;
  for (let i = floaters.length - 1; i >= 0; i--) {
    const s = floaterSpot(floaters[i], t, width, height);
    const d = Math.hypot(px - s.x, py - s.y);
    if (d > hitRadius(s.r)) continue;
    if (best === -1 || d < bestDist - 0.5) {
      // Later balloons are on top, but a clearly nearer center still wins.
      best = i;
      bestDist = d;
    }
  }
  return best;
}

/**
 * Moves a popped balloon below the bottom edge, so it floats back up into view a moment later.
 * Optionally moves it to a new horizontal spot (0 to 1) as well.
 */
export function respawnFloater(b: Floater, t: number, height: number, newX?: number): void {
  const span = height + LOOP_PAD;
  const r = b.size * b.depth;
  // Below the bottom with the whole balloon out of sight. The loop only reaches 100px past the
  // bottom edge, so stay inside that, clear of the wrap point near the top.
  const targetY = Math.min(height + LOOP_PAD - LOOP_TOP - 8, height + r * 1.3 + 20);
  // Invert floaterSpot: y = span - progress - LOOP_TOP, so progress = span - y - LOOP_TOP.
  let progress = span - targetY - LOOP_TOP;
  progress = ((progress % span) + span) % span;
  let base = progress - t * b.speed;
  base = ((base % span) + span) % span;
  b.y = base / span;
  if (newX !== undefined) b.x = Math.min(0.96, Math.max(0.04, newX));
}

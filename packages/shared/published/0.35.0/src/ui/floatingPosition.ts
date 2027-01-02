/**
 * Where a floating button sits, as two fractions of the free area (0 to 1).
 * `x` 0 is the left edge and 1 the right edge. `y` 0 is the top and 1 the bottom.
 * Fractions keep the spot sensible when the screen turns or resizes.
 */
export interface FloatingPosition {
  x: number;
  y: number;
}

/** The default spot: bottom right. */
export const FLOATING_DEFAULT: FloatingPosition = { x: 1, y: 1 };

function clamp01(n: number): number {
  return n < 0 ? 0 : n > 1 ? 1 : n;
}

/** Reads a saved value. Anything that is not two finite numbers gives `null` (use the default). */
export function parseFloatingPosition(value: unknown): FloatingPosition | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const { x, y } = value as Record<string, unknown>;
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x: clamp01(x), y: clamp01(y) };
}

export interface FloatingArea {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Turns a pointer point into a position inside `area`, for a button of `size` pixels. */
export function positionFromPoint(area: FloatingArea, size: number, clientX: number, clientY: number): FloatingPosition {
  const spanX = area.width - size;
  const spanY = area.height - size;
  const x = spanX > 0 ? (clientX - size / 2 - area.left) / spanX : 1;
  const y = spanY > 0 ? (clientY - size / 2 - area.top) / spanY : 1;
  return { x: clamp01(x), y: clamp01(y) };
}

/** Moves the button to the nearer side edge. Height is kept. */
export function snapToSide(position: FloatingPosition): FloatingPosition {
  return { x: position.x < 0.5 ? 0 : 1, y: clamp01(position.y) };
}

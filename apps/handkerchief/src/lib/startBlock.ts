/**
 * The start screen's L-shaped room block: vertices turned around the upright axis, then tipped toward
 * the viewer (a light 3D projection, no 3D library).
 */
export type V3 = [number, number, number];
export interface Face {
  pts: V3[];
  color: string;
}

const PUMPKIN = '#eb7d34';
const BLUEPRINT = '#3f7fc4';
const FLOOR = '#d9a566';
const EDGE = '#6b4a33';

function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: string): Face[] {
  const p = (x: number, y: number, z: number): V3 => [x, y, z];
  return [
    { color, pts: [p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)] },
    { color, pts: [p(x0, y1, z0), p(x0, y1, z1), p(x1, y1, z1), p(x1, y1, z0)] },
    { color, pts: [p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1)] },
    { color, pts: [p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), p(x1, y0, z1)] },
    { color, pts: [p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0)] },
    { color: EDGE, pts: [p(x0, y0, z0), p(x0, y1, z0), p(x1, y1, z0), p(x1, y0, z0)] },
  ];
}

/** An L-shaped floor with its two back walls, centred on the origin. Groups are painted back to front. */
export function blockGroups(): Face[][] {
  return [
    box(-1, -1, -0.82, 0.2, 1, -0.62, FLOOR),
    box(0.2, -1, -0.82, 1, 0.2, -0.62, FLOOR),
    box(-1.16, -1, -0.82, -1, 1, 0.75, PUMPKIN),
    box(-1.16, -1.16, -0.82, 1, -1, 0.75, BLUEPRINT),
    // A window, a picture, and a rug.
    box(-1, -0.55, -0.12, -0.97, 0.25, 0.45, '#bfe3f5'),
    box(-0.2, -1, 0.0, 0.45, -0.97, 0.42, '#f6e7c4'),
    box(-0.6, -0.55, -0.62, 0, 0.35, -0.6, '#b4533c'),
  ];
}

export const TILT = 0.6;

/** Screen position (unit size) and depth of a vertex at an angle around the upright axis. */
export function projectVertex([x, y, z]: V3, angle: number): { x: number; y: number; depth: number } {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rx = x * cos - y * sin;
  const ry = x * sin + y * cos;
  return { x: rx, y: ry * Math.sin(TILT) - z * Math.cos(TILT), depth: ry * Math.cos(TILT) + z * Math.sin(TILT) };
}

/** The angle that shows the room in a 3/4 view. */
export const HOME_ANGLE = Math.PI / 4;

export const SPIN_MS = 750;

/** Extra turn and lift while the tap animation runs; 0 before and after. */
export function spinAt(ms: number): { angle: number; lift: number } {
  if (ms < 0 || ms >= SPIN_MS) return { angle: 0, lift: 0 };
  const t = ms / SPIN_MS;
  const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  return { angle: eased * Math.PI * 2, lift: Math.sin(t * Math.PI) * 0.35 };
}

/** Draws the block centred at (cx, cy) with `size` pixels per unit. */
export function drawBlock(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, angle: number, shade: (c: string, a: number) => string): void {
  const groups = blockGroups().map((faces) => {
    const drawn = faces.map((f) => {
      const pts = f.pts.map((v) => projectVertex(v, angle));
      return { f, pts, depth: pts.reduce((s, p) => s + p.depth, 0) / pts.length };
    });
    return { drawn, depth: drawn.reduce((s, d) => s + d.depth, 0) / drawn.length };
  });
  const all = groups.flatMap((g, i) => g.drawn.map((d) => ({ ...d, group: i })));
  // Thin details sit on their surface, so they get a nudge forward when their surface faces the viewer.
  all.sort((a, b) => a.depth + (a.group > 3 ? 0.25 : 0) - (b.depth + (b.group > 3 ? 0.25 : 0)));
  for (const { f, pts } of all) {
    // Faces turned away are skipped (the winding flips).
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(cx + p.x * size, cy + p.y * size) : ctx.moveTo(cx + p.x * size, cy + p.y * size)));
    ctx.closePath();
    const lean = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    ctx.fillStyle = shade(f.color, Math.max(-0.28, Math.min(0.14, -lean * 0.16)));
    ctx.fill();
    ctx.strokeStyle = 'rgba(40, 24, 16, 0.6)';
    ctx.lineWidth = 1.2;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

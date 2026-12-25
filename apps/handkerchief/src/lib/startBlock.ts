/**
 * The start screen's L-shaped room block: points turned around the upright axis, then tipped toward
 * the viewer (a light 3D projection, no 3D library).
 */
export type V3 = [number, number, number];
export interface Face {
  part: 'leftWall' | 'rightWall' | 'floor' | 'floorTop' | 'detail';
  pts: V3[];
  /** Outward direction. Faces turned away from the viewer are left out. */
  normal: V3;
  color: string;
}

const PUMPKIN = '#eb7d34';
const BLUEPRINT = '#3f7fc4';
const FLOOR = '#d9a566';

export const TILT = 0.6;
const Z0 = -0.82;
const FLOOR_Z = -0.62;
const WALL_Z = 0.75;

/** The L-shaped floor seen from above, going round. It is one prism, so no seam crosses it. */
export const FLOOR_OUTLINE: readonly [number, number][] = [
  [-1, -1],
  [1, -1],
  [1, 0.2],
  [0.2, 0.2],
  [0.2, 1],
  [-1, 1],
];

/** The sides and top of an upright prism. The outline runs round with its inside on the same hand throughout. */
function prism(part: Face['part'], outline: readonly [number, number][], z0: number, z1: number, color: string): Face[] {
  const sides = outline.map((a, i): Face => {
    const b = outline[(i + 1) % outline.length];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return {
      part,
      color,
      normal: [(b[1] - a[1]) / length, (a[0] - b[0]) / length, 0],
      pts: [[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]],
    };
  });
  return [...sides, { part: part === 'floor' ? 'floorTop' : part, color, normal: [0, 0, 1], pts: outline.map(([x, y]): V3 => [x, y, z1]) }];
}

/** A flat shape laid on a wall or the floor. */
const flat = (color: string, normal: V3, pts: V3[]): Face => ({ part: 'detail', color, normal, pts });
const onLeft = (color: string, y0: number, y1: number, z0: number, z1: number) =>
  flat(color, [1, 0, 0], [[-1, y0, z0], [-1, y1, z0], [-1, y1, z1], [-1, y0, z1]]);
const onRight = (color: string, x0: number, x1: number, z0: number, z1: number) =>
  flat(color, [0, 1, 0], [[x0, -1, z0], [x1, -1, z0], [x1, -1, z1], [x0, -1, z1]]);
const onFloor = (color: string, x0: number, x1: number, y0: number, y1: number) =>
  flat(color, [0, 0, 1], [[x0, y0, FLOOR_Z], [x1, y0, FLOOR_Z], [x1, y1, FLOOR_Z], [x0, y1, FLOOR_Z]]);

const rect = (x0: number, y0: number, x1: number, y1: number): [number, number][] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** Screen position (unit size) and depth of a point at an angle around the upright axis. */
export function projectVertex([x, y, z]: V3, angle: number): { x: number; y: number; depth: number } {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rx = x * cos - y * sin;
  const ry = x * sin + y * cos;
  return { x: rx, y: ry * Math.sin(TILT) - z * Math.cos(TILT), depth: ry * Math.cos(TILT) + z * Math.sin(TILT) };
}

export const facing = (normal: V3, angle: number): boolean => projectVertex(normal, angle).depth > 1e-9;

/**
 * The faces to paint at an angle, far to near. The floor and the two walls are separated by the walls'
 * inner planes, so a wall paints before the floor when we see its inner side and after it when we don't.
 */
export function blockScene(angle: number): Face[] {
  const visible = (faces: Face[]) => faces.filter((f) => facing(f.normal, angle));
  const depth = (f: Face) => f.pts.reduce((s, p) => s + projectVertex(p, angle).depth, 0) / f.pts.length;
  const floorFaces = visible(prism('floor', FLOOR_OUTLINE, Z0, FLOOR_Z, FLOOR));
  const floor = [
    ...floorFaces.filter((f) => f.part === 'floor').sort((a, b) => depth(a) - depth(b)),
    ...floorFaces.filter((f) => f.part === 'floorTop'),
    ...visible([onFloor('#b4533c', -0.6, 0, -0.55, 0.35), onFloor('#e8c48f', -0.48, -0.12, -0.4, 0.2)]),
  ];
  const left = [
    ...visible(prism('leftWall', rect(-1.16, -1, -1, 1), Z0, WALL_Z, PUMPKIN)),
    ...visible([onLeft('#f7f1e3', -0.6, 0.3, -0.17, 0.5), onLeft('#bfe3f5', -0.53, -0.18, -0.1, 0.43), onLeft('#bfe3f5', -0.12, 0.23, -0.1, 0.43)]),
  ];
  const right = [
    ...visible(prism('rightWall', rect(-1.16, -1.16, 1, -1), Z0, WALL_Z, BLUEPRINT)),
    ...visible([onRight('#a96f42', -0.22, 0.47, -0.02, 0.44), onRight('#f6e7c4', -0.16, 0.41, 0.04, 0.38)]),
  ];
  const leftBehind = Math.sin(angle) > 0;
  const rightBehind = Math.cos(angle) > 0;
  // Between the walls, the one on the far side of the plane y = -1 paints first.
  const walls = [
    { faces: right, behind: rightBehind },
    { faces: left, behind: leftBehind },
  ];
  if (!rightBehind) walls.reverse();
  return [...walls.filter((w) => w.behind).flatMap((w) => w.faces), ...floor, ...walls.filter((w) => !w.behind).flatMap((w) => w.faces)];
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

export const FADE_MS = 600;

/** The wallpaper behind the start screen. It only changes when the room is tapped. */
export interface Backdrop {
  from: number;
  to: number;
  tappedAt: number;
}
export const FIRST_BACKDROP: Backdrop = { from: 0, to: 0, tappedAt: -Infinity };

export const tapBackdrop = (b: Backdrop, now: number, count: number): Backdrop => ({ from: b.to, to: (b.to + 1) % count, tappedAt: now });

/** How far the crossfade to `to` has got, 0 to 1. */
export const fadeAt = (b: Backdrop, now: number): number => Math.min(1, Math.max(0, (now - b.tappedAt) / FADE_MS));

/** Draws the block centred at (cx, cy) with `size` pixels per unit. */
export function drawBlock(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, angle: number, shade: (c: string, a: number) => string): void {
  ctx.lineJoin = 'round';
  for (const f of blockScene(angle)) {
    const pts = f.pts.map((v) => projectVertex(v, angle));
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(cx + p.x * size, cy + p.y * size) : ctx.moveTo(cx + p.x * size, cy + p.y * size)));
    ctx.closePath();
    const lean = f.normal[0] * Math.cos(angle) - f.normal[1] * Math.sin(angle);
    ctx.fillStyle = shade(f.color, f.normal[2] ? 0.08 : Math.max(-0.28, Math.min(0.1, -lean * 0.22 - 0.04)));
    ctx.fill();
    ctx.strokeStyle = 'rgba(40, 24, 16, 0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

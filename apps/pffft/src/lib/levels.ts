/**
 * Challenge levels (#337): balloon-animal silhouettes drawn as thick strokes in world units.
 * Pure TypeScript, so node --test can run it.
 */
import { FULL_RADIUS, WORLD, type Vec } from './balloon.ts';

export interface Capsule {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  r: number;
}

export interface Level {
  id: string;
  name: string;
  /** Balloons a good build needs. Using this many or fewer earns the full bonus. */
  par: number;
  /** The silhouette, as strokes (lists of points). */
  strokes: Vec[][];
}

/** Silhouette thickness: about a fully inflated balloon. */
export const SILHOUETTE_RADIUS = FULL_RADIUS;

const P = (x: number, y: number): Vec => ({ x, y });

/** A closed loop of points around a center, for petals and wings. */
function loop(cx: number, cy: number, rx: number, ry: number, n = 12, turn = 0): Vec[] {
  const pts: Vec[] = [];
  for (let i = 0; i <= n; i++) {
    const a = turn + (i / n) * Math.PI * 2;
    pts.push(P(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry));
  }
  return pts;
}

/** Shrinks strokes toward a center, so a one-balloon shape fits one balloon. */
function scaled(strokes: Vec[][], k: number, cx = 200, cy = 260): Vec[][] {
  return strokes.map((s) => s.map((p) => P(Math.round((cx + (p.x - cx) * k) * 10) / 10, Math.round((cy + (p.y - cy) * k) * 10) / 10)));
}

export const LEVELS: readonly Level[] = [
  {
    id: 'snake',
    name: 'Snake',
    par: 1,
    strokes: [[P(110, 270), P(150, 240), P(195, 265), P(240, 235), P(285, 260), P(300, 245)]],
  },
  {
    id: 'sword',
    name: 'Sword',
    par: 1,
    strokes: [
      [P(200, 150), P(200, 300)],
      [P(168, 300), P(232, 300)],
      [P(200, 300), P(200, 345)],
    ],
  },
  {
    id: 'dog',
    name: 'Dog',
    par: 1,
    strokes: [
      [P(140, 235), P(165, 232), P(172, 212)],
      [P(165, 232), P(178, 280), P(245, 280), P(262, 255)],
      [P(182, 280), P(178, 322)],
      [P(240, 280), P(244, 322)],
    ],
  },
  {
    id: 'heart',
    name: 'Heart',
    par: 1,
    strokes: scaled([[P(200, 320), P(155, 275), P(145, 238), P(168, 212), P(200, 232), P(232, 212), P(255, 238), P(245, 275), P(200, 320)]], 0.82),
  },
  {
    id: 'swan',
    name: 'Swan',
    par: 1,
    strokes: scaled(
      [
        [P(150, 300), P(195, 318), P(250, 300), P(230, 282), P(178, 286), P(150, 300)],
        [P(178, 286), P(168, 245), P(185, 215), P(170, 200), P(152, 208)],
      ],
      0.85
    ),
  },
  {
    id: 'flower',
    name: 'Flower',
    par: 2,
    strokes: [loop(200, 215, 34, 34, 12), [P(200, 249), P(200, 360)], [P(200, 325), P(232, 305)]],
  },
  {
    id: 'crown',
    name: 'Crown',
    par: 2,
    strokes: [[P(135, 300), P(135, 225), P(168, 262), P(200, 205), P(232, 262), P(265, 225), P(265, 300), P(135, 300)]],
  },
  {
    id: 'giraffe',
    name: 'Giraffe',
    par: 2,
    strokes: [
      [P(145, 182), P(170, 178), P(176, 160)],
      [P(170, 178), P(182, 290), P(252, 290), P(266, 312)],
      [P(186, 290), P(182, 362)],
      [P(248, 290), P(252, 362)],
    ],
  },
  {
    id: 'butterfly',
    name: 'Butterfly',
    par: 3,
    strokes: [
      [P(200, 195), P(200, 315)],
      [P(196, 245), P(150, 195), P(128, 228), P(196, 255), P(145, 300), P(162, 318), P(196, 270)],
      [P(204, 245), P(250, 195), P(272, 228), P(204, 255), P(255, 300), P(238, 318), P(204, 270)],
      [P(200, 195), P(186, 172)],
      [P(200, 195), P(214, 172)],
    ],
  },
];

export function levelById(id: string): Level | undefined {
  return LEVELS.find((l) => l.id === id);
}

export function capsulesFor(level: Level): Capsule[] {
  const out: Capsule[] = [];
  for (const s of level.strokes) {
    for (let i = 0; i < s.length - 1; i++) out.push({ ax: s[i].x, ay: s[i].y, bx: s[i + 1].x, by: s[i + 1].y, r: SILHOUETTE_RADIUS });
  }
  return out;
}

export function strokeLength(level: Level): number {
  let len = 0;
  for (const s of level.strokes) for (let i = 0; i < s.length - 1; i++) len += Math.hypot(s[i + 1].x - s[i].x, s[i + 1].y - s[i].y);
  return len;
}

export function inWorld(level: Level): boolean {
  return level.strokes.every((s) => s.every((p) => p.x >= 20 && p.x <= WORLD.width - 20 && p.y >= 20 && p.y <= 440));
}

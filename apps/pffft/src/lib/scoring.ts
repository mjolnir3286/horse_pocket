/**
 * Challenge scoring (#337). The silhouette and the balloons are drawn on the same coarse grid, and the
 * match is the Dice overlap: it rewards covering the silhouette (coverage) and staying inside it
 * (accuracy), so covering the whole screen can't win. Fewer balloons earn a bonus.
 */
import { WORLD, radiusFor, type Scene } from './balloon.ts';
import { capsulesFor, type Capsule, type Level } from './levels.ts';

export const CELL = 5;
const COLS = Math.ceil(WORLD.width / CELL);
const ROWS = Math.ceil(WORLD.height / CELL);

/** Bonus for using par balloons or fewer. One over par earns half, two over earns none. */
export const MAX_BONUS = 300;
export const STAR_MATCH = [0.55, 0.7, 0.82] as const;
/** Below one star, there's no bonus (a balloon tossed anywhere shouldn't score). */
export const BONUS_MIN_MATCH = STAR_MATCH[0];

export function rasterize(capsules: readonly Capsule[]): Uint8Array {
  const grid = new Uint8Array(COLS * ROWS);
  for (const c of capsules) {
    const minX = Math.max(0, Math.floor((Math.min(c.ax, c.bx) - c.r) / CELL));
    const maxX = Math.min(COLS - 1, Math.ceil((Math.max(c.ax, c.bx) + c.r) / CELL));
    const minY = Math.max(0, Math.floor((Math.min(c.ay, c.by) - c.r) / CELL));
    const maxY = Math.min(ROWS - 1, Math.ceil((Math.max(c.ay, c.by) + c.r) / CELL));
    const dx = c.bx - c.ax;
    const dy = c.by - c.ay;
    const len2 = dx * dx + dy * dy;
    for (let gy = minY; gy <= maxY; gy++) {
      for (let gx = minX; gx <= maxX; gx++) {
        const px = gx * CELL + CELL / 2;
        const py = gy * CELL + CELL / 2;
        const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - c.ax) * dx + (py - c.ay) * dy) / len2));
        const qx = c.ax + dx * t - px;
        const qy = c.ay + dy * t - py;
        if (qx * qx + qy * qy <= c.r * c.r) grid[gy * COLS + gx] = 1;
      }
    }
  }
  return grid;
}

export function sceneCapsules(scene: Scene): Capsule[] {
  const out: Capsule[] = [];
  for (const b of scene.balloons) {
    const r = radiusFor(b.air);
    for (let i = 0; i < b.nodes.length - 1; i++) out.push({ ax: b.nodes[i].x, ay: b.nodes[i].y, bx: b.nodes[i + 1].x, by: b.nodes[i + 1].y, r });
  }
  return out;
}

export interface ChallengeScore {
  /** 0 to 1. */
  match: number;
  coverage: number;
  accuracy: number;
  balloons: number;
  bonus: number;
  score: number;
  stars: 0 | 1 | 2 | 3;
}

export function bonusFor(balloons: number, par: number, match: number): number {
  if (balloons === 0 || match < BONUS_MIN_MATCH) return 0;
  const over = Math.max(0, balloons - par);
  return Math.round(MAX_BONUS * Math.max(0, 1 - over / 2));
}

export function starsFor(match: number): 0 | 1 | 2 | 3 {
  return match >= STAR_MATCH[2] ? 3 : match >= STAR_MATCH[1] ? 2 : match >= STAR_MATCH[0] ? 1 : 0;
}

export function scoreChallenge(level: Level, scene: Scene): ChallengeScore {
  const target = rasterize(capsulesFor(level));
  const built = rasterize(sceneCapsules(scene));
  let t = 0;
  let b = 0;
  let both = 0;
  for (let i = 0; i < target.length; i++) {
    t += target[i];
    b += built[i];
    both += target[i] & built[i];
  }
  const coverage = t ? both / t : 0;
  const accuracy = b ? both / b : 0;
  const match = t + b ? (2 * both) / (t + b) : 0;
  const balloons = scene.balloons.length;
  const bonus = bonusFor(balloons, level.par, match);
  return { match, coverage, accuracy, balloons, bonus, score: Math.round(match * 1000) + bonus, stars: starsFor(match) };
}

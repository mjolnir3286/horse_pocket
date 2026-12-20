/**
 * Pffft! balloon model and physics (#337). Pure TypeScript with no React, DOM or @hp/shared imports,
 * so node --test can run it.
 *
 * - The world is a fixed 400 x 600 box. The canvas scales it to fit.
 * - A balloon is a chain of nodes (Verlet points) NODE_SPACING apart, from its tied lip (node 0) to the
 *   far end, where the skinny uninflated tail starts. Twists split it into bubbles at node indices.
 * - Bubbles stay straight (stiff); twists are hinges, and strong damping lets posed shapes hold.
 * - A join pins a node of one balloon to a node of another (or the same) balloon.
 */

export interface Vec {
  x: number;
  y: number;
}

export const WORLD = { width: 400, height: 600 } as const;
export const NODE_SPACING = 8;
/** Inflated length of a fully inflated balloon. */
export const MAX_LENGTH = 400;
export const FULL_RADIUS = 11;
/** Air of 1 is fully inflated. Past WOBBLE_AIR it strains, and at POP_AIR it pops. */
export const WOBBLE_AIR = 1;
export const POP_AIR = 1.22;
/** The least air a balloon needs to leave the nozzle. */
export const MIN_AIR = 0.12;
/**
 * Smallest bubble (in nodes between a twist or end and the next) a balloon can be twisted into.
 * Twisting a bubble that's already too small to split into two such bubbles pops it; a twist near an
 * end or another twist on a bigger bubble snaps to the nearest spot that keeps both bubbles big enough.
 * A full balloon needs bigger bubbles, so it's easier to pop from twists. There's no separate limit on
 * the total number of twists.
 */
export const MIN_SEGMENT_NODES = 3;
export const MIN_SEGMENT_NODES_FULL = 4;
/** Air from which a balloon counts as blown all the way up, for the twist rule. */
export const FULL_TWIST_AIR = 0.97;
/** Total balloon area over this share of the world counts as crowded. */
export const CROWD_FRACTION = 0.42;
/** A safety cap for slow devices. Reaching it also counts as crowded, so the oldest big balloon pops. */
export const MAX_BALLOONS = 48;

export const COLORS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink'] as const;
export type ColorId = (typeof COLORS)[number];

export interface Node {
  x: number;
  y: number;
  px: number;
  py: number;
}

export interface Balloon {
  id: string;
  color: ColorId;
  air: number;
  nodes: Node[];
  /** Sorted interior node indices (1 .. n-2) where the balloon is twisted. */
  twists: number[];
}

export interface JoinEnd {
  balloon: string;
  node: number;
}

export interface Join {
  id: string;
  a: JoinEnd;
  b: JoinEnd;
  /** Whether joining added the twist at that end (so untwisting the join removes it again). */
  twistA: boolean;
  twistB: boolean;
}

export interface Scene {
  balloons: Balloon[];
  joins: Join[];
}

export function emptyScene(): Scene {
  return { balloons: [], joins: [] };
}

let idCounter = 0;
export function newId(prefix: string): string {
  idCounter += 1;
  return prefix + Date.now().toString(36) + idCounter.toString(36) + Math.floor(Math.random() * 1e6).toString(36);
}

export function isColor(value: unknown): value is ColorId {
  return typeof value === 'string' && (COLORS as readonly string[]).includes(value);
}

/** Inflated length for an amount of air. Over-inflating doesn't add length; it bulges instead. */
export function inflatedLength(air: number): number {
  return MAX_LENGTH * Math.min(Math.max(air, 0), 1);
}

export function nodeCount(air: number): number {
  return Math.max(3, Math.round(inflatedLength(air) / NODE_SPACING) + 1);
}

/** Thickness of the balloon. Thinner while partly inflated, and it bulges when over-inflated. */
export function radiusFor(air: number): number {
  const a = Math.max(air, 0);
  const base = FULL_RADIUS * (0.62 + 0.38 * Math.min(a, 1));
  return a > 1 ? base * (1 + (a - 1) * 0.9) : base;
}

/** The smallest bubble this balloon can be twisted into, in nodes. */
export function minSegment(air: number): number {
  return air >= FULL_TWIST_AIR ? MIN_SEGMENT_NODES_FULL : MIN_SEGMENT_NODES;
}

/** Length of the uninflated tail that's left (drawn skinny past the last node). */
export function tailLength(air: number): number {
  return 10 + (1 - Math.min(Math.max(air, 0), 1)) * 70;
}

export function balloonArea(b: Balloon): number {
  return inflatedLength(b.air) * radiusFor(b.air) * 2;
}

export function isCrowded(scene: Scene, extraArea = 0): boolean {
  if (scene.balloons.length >= MAX_BALLOONS) return true;
  const area = scene.balloons.reduce((sum, b) => sum + balloonArea(b), 0) + extraArea;
  return area > CROWD_FRACTION * WORLD.width * WORLD.height;
}

function node(x: number, y: number): Node {
  return { x, y, px: x, py: y };
}

/** Lays a balloon's nodes in a straight line from start in a direction. */
export function layOut(air: number, start: Vec, dir: Vec): Node[] {
  const len = Math.hypot(dir.x, dir.y) || 1;
  const dx = dir.x / len;
  const dy = dir.y / len;
  const n = nodeCount(air);
  const nodes: Node[] = [];
  for (let i = 0; i < n; i++) nodes.push(node(start.x + dx * NODE_SPACING * i, start.y + dy * NODE_SPACING * i));
  return nodes;
}

export function createBalloon(color: ColorId, air: number, start: Vec, dir: Vec, id = newId('b')): Balloon {
  return { id, color, air, nodes: layOut(air, start, dir), twists: [] };
}

export function findBalloon(scene: Scene, id: string): Balloon | undefined {
  return scene.balloons.find((b) => b.id === id);
}

/** Bubble (between twists) that holds a node: [first node, last node]. */
export function bubbleRange(b: Balloon, index: number): [number, number] {
  let start = 0;
  let end = b.nodes.length - 1;
  for (const t of b.twists) {
    if (t <= index) start = t;
    if (t > index) {
      end = t;
      break;
    }
  }
  // A node on a twist belongs to the bubble after it.
  if (b.twists.includes(index)) start = index;
  return [start, end];
}

/** All bubbles of a balloon, as [first node, last node] pairs. */
export function bubbles(b: Balloon): [number, number][] {
  const cuts = [0, ...b.twists, b.nodes.length - 1];
  const out: [number, number][] = [];
  for (let i = 0; i < cuts.length - 1; i++) if (cuts[i + 1] > cuts[i]) out.push([cuts[i], cuts[i + 1]]);
  return out;
}

export type TwistResult = 'twisted' | 'popped' | 'ignored';

/** Nodes of a balloon whose twist was made by a join (and not also by the person twisting it). */
function joinTwists(scene: Scene, b: Balloon): Set<number> {
  const out = new Set<number>();
  for (const j of scene.joins) {
    if (j.twistA && j.a.balloon === b.id) out.add(j.a.node);
    if (j.twistB && j.b.balloon === b.id) out.add(j.b.node);
  }
  return out;
}

/**
 * Adds a twist at a node. Pops the balloon when the bubble being twisted is already too small to
 * split; otherwise a twist too close to an end or another twist snaps to the nearest valid spot.
 * Ends and repeats are ignored. A join's twist (forJoin) never pops and stays where it is.
 */
export function addTwist(scene: Scene, balloonId: string, index: number, forJoin = false): TwistResult {
  const b = findBalloon(scene, balloonId);
  if (!b) return 'ignored';
  const i = Math.round(index);
  if (i < 1 || i > b.nodes.length - 2 || b.twists.includes(i)) return 'ignored';
  // Only the balloon's own twists (and its ends) bound its bubbles; twists made by joins don't count.
  const joined = joinTwists(scene, b);
  const bounds = [0, ...b.twists.filter((t) => !joined.has(t)), b.nodes.length - 1];
  const before = Math.max(...bounds.filter((t) => t < i));
  const after = Math.min(...bounds.filter((t) => t > i));
  const min = minSegment(b.air);
  let at = i;
  if (!forJoin) {
    // Only an existing bubble that's already too small to split pops; a twist near its edge snaps inward.
    if (after - before < min * 2) {
      popBalloon(scene, balloonId);
      return 'popped';
    }
    at = Math.min(Math.max(i, before + min), after - min);
    if (b.twists.includes(at)) {
      // Only a twist made by a join can sit inside a bubble; twisting there makes it the balloon's own twist.
      for (const j of scene.joins) {
        if (j.a.balloon === b.id && j.a.node === at) j.twistA = false;
        if (j.b.balloon === b.id && j.b.node === at) j.twistB = false;
      }
      return 'twisted';
    }
  }
  b.twists = [...b.twists, at].sort((x, y) => x - y);
  return 'twisted';
}

/**
 * Pops a balloon: it's removed, and so is every join it had. Other balloons keep their twists and
 * their joins with each other. Returns the popped balloon, for the burst.
 */
export function popBalloon(scene: Scene, balloonId: string): Balloon | undefined {
  const b = findBalloon(scene, balloonId);
  if (!b) return undefined;
  scene.balloons = scene.balloons.filter((x) => x.id !== balloonId);
  const removed = scene.joins.filter((j) => j.a.balloon === balloonId || j.b.balloon === balloonId);
  scene.joins = scene.joins.filter((j) => j.a.balloon !== balloonId && j.b.balloon !== balloonId);
  for (const j of removed) {
    // The other balloon's twist made for this join goes too, unless another join still uses it.
    const other = j.a.balloon === balloonId ? (j.twistB ? j.b : null) : j.twistA ? j.a : null;
    if (other && other.balloon !== balloonId) removeTwistIfUnused(scene, other, j.id);
  }
  return b;
}

function removeTwistIfUnused(scene: Scene, end: JoinEnd, exceptJoin: string): void {
  const b = findBalloon(scene, end.balloon);
  if (!b) return;
  const used = scene.joins.some(
    (j) => j.id !== exceptJoin && ((j.a.balloon === end.balloon && j.a.node === end.node) || (j.b.balloon === end.balloon && j.b.node === end.node))
  );
  if (!used) b.twists = b.twists.filter((t) => t !== end.node);
}

export type PumpResult = 'inflated' | 'popped' | 'ignored';

/**
 * Adds air to a balloon on the nozzle. New nodes extend from the far end, so a balloon that has bent against a wall keeps its shape. Pops it at POP_AIR.
 */
export function pump(scene: Scene, balloonId: string, amount: number, nozzle: Vec, dir: Vec): PumpResult {
  const b = findBalloon(scene, balloonId);
  if (!b || amount <= 0) return 'ignored';
  b.air = Math.round((b.air + amount) * 1000) / 1000;
  if (b.air >= POP_AIR) {
    popBalloon(scene, balloonId);
    return 'popped';
  }
  const want = nodeCount(b.air);
  const len = Math.hypot(dir.x, dir.y) || 1;
  const dx = dir.x / len;
  const dy = dir.y / len;
  while (b.nodes.length < want) {
    const tip = b.nodes[b.nodes.length - 1];
    const prev = b.nodes[b.nodes.length - 2];
    let ex = prev ? tip.x - prev.x : dx;
    let ey = prev ? tip.y - prev.y : dy;
    const el = Math.hypot(ex, ey);
    if (el < 1e-6) {
      ex = dx;
      ey = dy;
    } else {
      ex /= el;
      ey /= el;
    }
    // Keep new length inside the world, turning upward at the right wall.
    const r = radiusFor(b.air);
    let nx = tip.x + ex * NODE_SPACING;
    let ny = tip.y + ey * NODE_SPACING;
    if (nx > WORLD.width - r) {
      const across = Math.max(0, WORLD.width - r - tip.x);
      nx = WORLD.width - r;
      ny = tip.y - Math.sqrt(Math.max(0, NODE_SPACING * NODE_SPACING - across * across));
    }
    b.nodes.push(node(nx, ny));
  }
  // The lip stays on the nozzle.
  if (b.nodes.length > 0) b.nodes[0] = node(nozzle.x, nozzle.y);
  b.twists = [];
  return 'inflated';
}

/** The most-inflated balloon, leaving one out (the balloon on the nozzle). */
export function mostInflated(scene: Scene, except?: string): Balloon | undefined {
  let best: Balloon | undefined;
  for (const b of scene.balloons) {
    if (b.id === except) continue;
    if (!best || b.air > best.air) best = b;
  }
  return best;
}

/**
 * When the workspace is crowded, pumping pops the most-inflated other balloon and pushes balloons
 * near the nozzle out of the way. Returns the popped balloon, if any.
 */
export function makeRoom(scene: Scene, nozzle: Vec, except?: string): Balloon | undefined {
  if (!isCrowded(scene)) return undefined;
  const target = mostInflated(scene, except);
  const popped = target ? popBalloon(scene, target.id) : undefined;
  pushAway(scene, nozzle, 140, 18, except);
  return popped;
}

/** Nudges nodes within a radius away from a point (a velocity kick, so they glide). */
export function pushAway(scene: Scene, from: Vec, radius: number, strength: number, except?: string): void {
  for (const b of scene.balloons) {
    if (b.id === except) continue;
    for (const n of b.nodes) {
      const dx = n.x - from.x;
      const dy = n.y - from.y;
      const d = Math.hypot(dx, dy);
      if (d >= radius || d === 0) continue;
      const k = (strength * (1 - d / radius)) / d;
      n.px -= dx * k * 0.5;
      n.py -= dy * k * 0.5;
    }
  }
}

function segmentHit(a: Vec, b: Vec, c: Vec, d: Vec): { t: number; u: number } | null {
  const r = { x: b.x - a.x, y: b.y - a.y };
  const s = { x: d.x - c.x, y: d.y - c.y };
  const den = r.x * s.y - r.y * s.x;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den;
  const u = ((c.x - a.x) * r.y - (c.y - a.y) * r.x) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { t, u };
}

export interface SliceResult {
  twisted: number;
  popped: Balloon[];
}

/** A slice line across balloons twists each one where the line crosses it. */
export function slice(scene: Scene, from: Vec, to: Vec, skip?: string): SliceResult {
  const result: SliceResult = { twisted: 0, popped: [] };
  for (const b of [...scene.balloons]) {
    if (b.id === skip) continue;
    const hits = new Set<number>();
    for (let i = 0; i < b.nodes.length - 1; i++) {
      const hit = segmentHit(from, to, b.nodes[i], b.nodes[i + 1]);
      if (hit) hits.add(Math.round(i + hit.u));
    }
    for (const index of [...hits].sort((x, y) => x - y)) {
      const r = addTwist(scene, b.id, index);
      if (r === 'twisted') result.twisted += 1;
      if (r === 'popped') {
        result.popped.push(b);
        break;
      }
    }
  }
  return result;
}

/** Finds the node nearest a point, within the balloon's thickness plus some slop. */
export function hitNode(scene: Scene, p: Vec, slop = 6): { balloon: Balloon; node: number } | null {
  let best: { balloon: Balloon; node: number } | null = null;
  let bestD = Infinity;
  // Later balloons are drawn on top, so they win ties.
  for (let k = scene.balloons.length - 1; k >= 0; k--) {
    const b = scene.balloons[k];
    const r = radiusFor(b.air) + slop;
    for (let i = 0; i < b.nodes.length; i++) {
      const d = Math.hypot(b.nodes[i].x - p.x, b.nodes[i].y - p.y);
      if (d <= r && d < bestD) {
        bestD = d;
        best = { balloon: b, node: i };
      }
    }
  }
  return best;
}

export interface JoinCandidate {
  a: JoinEnd;
  b: JoinEnd;
}

/**
 * Where a released bubble touches another balloon (or a far part of its own balloon): the touching
 * pair nearest the release point, or null.
 */
export function findJoin(scene: Scene, balloonId: string, range: [number, number], release: Vec): JoinCandidate | null {
  const src = findBalloon(scene, balloonId);
  if (!src) return null;
  const rs = radiusFor(src.air);
  let best: JoinCandidate | null = null;
  let bestScore = Infinity;
  for (let i = range[0]; i <= range[1]; i++) {
    const p = src.nodes[i];
    for (const b of scene.balloons) {
      const rb = radiusFor(b.air);
      for (let j = 0; j < b.nodes.length; j++) {
        if (b.id === src.id) {
          if (j >= range[0] - 3 && j <= range[1] + 3) continue;
          if (Math.abs(j - i) < 6) continue;
        }
        const q = b.nodes[j];
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d > (rs + rb) * 0.95) continue;
        let jj = j;
        let dd = d;
        // Folding a balloon back on itself (or onto another) snaps to an existing twist nearby, so an
        // end dropped by a twist locks onto that twist instead of making a new one right beside it.
        if (!b.twists.includes(j)) {
          for (const t of b.twists) {
            if (b.id === src.id && (Math.abs(t - i) < 6 || (t >= range[0] - 3 && t <= range[1] + 3))) continue;
            const dt = Math.hypot(p.x - b.nodes[t].x, p.y - b.nodes[t].y);
            if (Math.abs(t - j) <= 3 && dt <= (rs + rb) * 1.3) {
              jj = t;
              dd = dt * 0.8;
            }
          }
        }
        const score = dd + 0.6 * Math.hypot(p.x - release.x, p.y - release.y) - (b.twists.includes(jj) ? rb * 0.5 : 0);
        if (score < bestScore) {
          bestScore = score;
          best = { a: { balloon: src.id, node: i }, b: { balloon: b.id, node: jj } };
        }
      }
    }
  }
  return best;
}

export type JoinResult = { result: 'joined'; join: Join } | { result: 'popped'; popped: Balloon } | { result: 'ignored' };

function isEnd(b: Balloon, index: number): boolean {
  return index === 0 || index === b.nodes.length - 1;
}

/** Twists two spots together. Each spot gets a twist (ends don't need one); a twist can pop its balloon. */
export function join(scene: Scene, a: JoinEnd, b: JoinEnd): JoinResult {
  const ba = findBalloon(scene, a.balloon);
  const bb = findBalloon(scene, b.balloon);
  if (!ba || !bb || (a.balloon === b.balloon && a.node === b.node)) return { result: 'ignored' };
  const same = (x: JoinEnd, y: JoinEnd) => x.balloon === y.balloon && x.node === y.node;
  if (scene.joins.some((j) => (same(j.a, a) && same(j.b, b)) || (same(j.a, b) && same(j.b, a)))) return { result: 'ignored' };
  const snap = (bal: Balloon, e: JoinEnd, other: JoinEnd): void => {
    // Only when folding a balloon back onto itself; joining two balloons still pops when too close.
    if (a.balloon !== b.balloon || isEnd(bal, e.node) || bal.twists.includes(e.node)) return;
    const near = bal.twists.find((t) => Math.abs(t - e.node) < minSegment(bal.air));
    if (near === undefined) return;
    if (bal.id === other.balloon && Math.abs(near - other.node) < 6) return;
    e.node = near;
  };
  const ea = { ...a };
  const eb = { ...b };
  snap(ba, ea, eb);
  snap(bb, eb, ea);
  if (ea.balloon === eb.balloon && ea.node === eb.node) return { result: 'ignored' };
  a = ea;
  b = eb;
  const twistA = !isEnd(ba, a.node) && !ba.twists.includes(a.node);
  const twistB = !isEnd(bb, b.node) && !bb.twists.includes(b.node);
  if (twistA) {
    const r = addTwist(scene, ba.id, a.node, true);
    if (r === 'popped') return { result: 'popped', popped: ba };
  }
  if (twistB) {
    const r = addTwist(scene, bb.id, b.node, true);
    if (r === 'popped') {
      return { result: 'popped', popped: bb };
    }
  }
  const j: Join = { id: newId('j'), a: { ...a }, b: { ...b }, twistA, twistB };
  scene.joins.push(j);
  return { result: 'joined', join: j };
}

export type UntwistResult = { kind: 'join'; at: Vec } | { kind: 'twist'; at: Vec } | null;

/** Undoes the twist or join nearest a point (a double tap). */
export function untwistAt(scene: Scene, p: Vec, reach = 24): UntwistResult {
  let best: { d: number; apply: () => Vec; kind: 'join' | 'twist' } | null = null;
  for (const j of scene.joins) {
    const na = findBalloon(scene, j.a.balloon)?.nodes[j.a.node];
    const nb = findBalloon(scene, j.b.balloon)?.nodes[j.b.node];
    if (!na || !nb) continue;
    const m = { x: (na.x + nb.x) / 2, y: (na.y + nb.y) / 2 };
    const d = Math.hypot(m.x - p.x, m.y - p.y);
    if (d <= reach && (!best || d < best.d)) {
      best = {
        d: d - 2, // a join wins over its own twist
        kind: 'join',
        apply: () => {
          scene.joins = scene.joins.filter((x) => x.id !== j.id);
          if (j.twistA) removeTwistIfUnused(scene, j.a, j.id);
          if (j.twistB) removeTwistIfUnused(scene, j.b, j.id);
          return m;
        },
      };
    }
  }
  for (const b of scene.balloons) {
    for (const t of b.twists) {
      const n = b.nodes[t];
      const d = Math.hypot(n.x - p.x, n.y - p.y);
      if (d <= reach && (!best || d < best.d)) {
        best = {
          d,
          kind: 'twist',
          apply: () => {
            b.twists = b.twists.filter((x) => x !== t);
            // A join that sat on this twist can't hold without it.
            scene.joins = scene.joins.filter(
              (j) => !((j.a.balloon === b.id && j.a.node === t) || (j.b.balloon === b.id && j.b.node === t))
            );
            return { x: n.x, y: n.y };
          },
        };
      }
    }
  }
  if (!best) return null;
  return { kind: best.kind, at: best.apply() };
}

/** Balloons joined to this one, directly or through others. */
export function connected(scene: Scene, balloonId: string): Set<string> {
  const seen = new Set([balloonId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const j of scene.joins) {
      if (seen.has(j.a.balloon) !== seen.has(j.b.balloon)) {
        seen.add(j.a.balloon);
        seen.add(j.b.balloon);
        grew = true;
      }
    }
  }
  return seen;
}

// ---- Physics ----

export interface StepOptions {
  /** Nodes held by a finger: key balloonId:index to target spot. */
  pinned?: ReadonlyMap<string, Vec>;
  /** Balloons that don't move on their own (the one on the nozzle). */
  kinematic?: ReadonlySet<string>;
  /** Balloons that overlap others freely (the one being dragged), so it can be dropped onto them. */
  ghost?: ReadonlySet<string>;
  /** The balloon on the nozzle: its first two nodes stay fixed on the nozzle, and it leans upward at the right wall. */
  nozzle?: { id: string; at: Vec; dir: Vec } | null;
}

const DAMPING = 0.86;
const ITERATIONS = 6;
/** How far a held node follows the finger each constraint pass (less than 1 gives the pull some give). */
const GRAB_FOLLOW = 0.3;
/**
 * Upward lean of a balloon on the nozzle that reaches the right wall, as a share of gravity-like pull.
 * It's strongest near the wall and fades out over NOZZLE_LEAN_REACH, so the balloon turns up the wall.
 */
const NOZZLE_LEAN = 0.2;
const NOZZLE_LEAN_REACH = 40;

/**
 * Straightness of the bubbles between twists. Filled balloons are firm tubes; less air stays softer.
 * Was a flat 0.45 at every inflation.
 */
export function bendStiffness(air: number): number {
  const a = Math.min(Math.max(air, 0), 1);
  return 0.15 + 0.83 * a * a;
}
const CELL = 24;

export const pinKey = (balloonId: string, index: number) => balloonId + ':' + index;

/** One physics step. Returns how far the fastest node moved, so the app can tell when things settle. */
export function step(scene: Scene, options: StepOptions = {}): number {
  const pinned = options.pinned ?? new Map<string, Vec>();
  const kinematic = options.kinematic ?? new Set<string>();
  const onNozzle = options.nozzle ? findBalloon(scene, options.nozzle.id) : undefined;
  const nozzleHold = options.nozzle;
  const held = (b: Balloon, i: number) => Boolean(onNozzle && nozzleHold && b.id === onNozzle.id && i < 2);
  const holdNozzle = () => {
    if (!onNozzle || !nozzleHold || onNozzle.nodes.length < 2) return;
    const len = Math.hypot(nozzleHold.dir.x, nozzleHold.dir.y) || 1;
    const spots = [nozzleHold.at, { x: nozzleHold.at.x + (nozzleHold.dir.x / len) * NODE_SPACING, y: nozzleHold.at.y + (nozzleHold.dir.y / len) * NODE_SPACING }];
    spots.forEach((p, i) => {
      const n = onNozzle.nodes[i];
      n.x = p.x;
      n.y = p.y;
      n.px = p.x;
      n.py = p.y;
    });
  };
  const ghost = options.ghost ?? new Set<string>();
  let maxMove = 0;

  for (const b of scene.balloons) {
    if (kinematic.has(b.id)) continue;
    for (const n of b.nodes) {
      const vx = (n.x - n.px) * DAMPING;
      const vy = (n.y - n.py) * DAMPING;
      n.px = n.x;
      n.py = n.y;
      n.x += vx;
      n.y += vy;
    }
  }

  const byId = new Map(scene.balloons.map((b) => [b.id, b]));
  const free = (b: Balloon, i: number) => !kinematic.has(b.id) && !pinned.has(pinKey(b.id, i)) && !held(b, i);

  if (onNozzle) {
    // Lean upward where the balloon nears the right wall, so it turns up instead of buckling down.
    const r = radiusFor(onNozzle.air);
    const wall = WORLD.width - r;
    for (let i = 2; i < onNozzle.nodes.length; i++) {
      const n = onNozzle.nodes[i];
      const near = Math.min(1, Math.max(0, (n.x - (wall - NOZZLE_LEAN_REACH)) / NOZZLE_LEAN_REACH));
      if (near > 0) n.y -= NOZZLE_LEAN * near * near;
    }
  }
  holdNozzle();

  for (let it = 0; it < ITERATIONS; it++) {
    for (const b of scene.balloons) {
      if (kinematic.has(b.id)) continue;
      const nodes = b.nodes;
      const twistSet = new Set(b.twists);
      const bend = bendStiffness(b.air);
      for (let i = 0; i < nodes.length - 1; i++) relax(b, i, b, i + 1, NODE_SPACING, 1, free);
      // Bubbles stay straight; twists are hinges.
      for (let i = 1; i < nodes.length - 1; i++) {
        if (twistSet.has(i)) continue;
        relax(b, i - 1, b, i + 1, NODE_SPACING * 2, bend, free);
      }
      // Longer spans keep each bubble a firm, straight tube without stiffening the twist hinges.
      for (const span of [3, 4]) {
        for (let i = 0; i + span < nodes.length; i++) {
          let hinged = false;
          for (let k = i + 1; k < i + span; k++) if (twistSet.has(k)) hinged = true;
          if (!hinged) relax(b, i, b, i + span, NODE_SPACING * span, bend * 0.8 * Math.min(Math.max(b.air, 0), 1), free);
        }
      }
    }
    for (const j of scene.joins) {
      const ba = byId.get(j.a.balloon);
      const bb = byId.get(j.b.balloon);
      if (ba && bb && ba.nodes[j.a.node] && bb.nodes[j.b.node]) relax(ba, j.a.node, bb, j.b.node, 0, 1, free);
    }
    separate(scene, kinematic, ghost, pinned);
    holdNozzle();
    for (const [key, target] of pinned) {
      const cut = key.lastIndexOf(':');
      const b = byId.get(key.slice(0, cut));
      const n = b?.nodes[Number(key.slice(cut + 1))];
      if (n) {
        // Held nodes follow the finger with some give, so the rest of the balloon lags behind (inertia).
        n.x += (target.x - n.x) * GRAB_FOLLOW;
        n.y += (target.y - n.y) * GRAB_FOLLOW;
        n.px = n.x;
        n.py = n.y;
      }
    }
    for (const b of scene.balloons) {
      if (kinematic.has(b.id)) continue;
      const r = radiusFor(b.air);
      for (const n of b.nodes) {
        n.x = Math.min(WORLD.width - r, Math.max(r, n.x));
        n.y = Math.min(WORLD.height - r, Math.max(r, n.y));
      }
    }
  }

  for (const b of scene.balloons) {
    if (kinematic.has(b.id)) continue;
    for (const n of b.nodes) maxMove = Math.max(maxMove, Math.abs(n.x - n.px), Math.abs(n.y - n.py));
  }
  return maxMove;
}

function relax(
  ba: Balloon,
  ia: number,
  bb: Balloon,
  ib: number,
  rest: number,
  stiffness: number,
  free: (b: Balloon, i: number) => boolean
): void {
  const a = ba.nodes[ia];
  const b = bb.nodes[ib];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const fa = free(ba, ia);
  const fb = free(bb, ib);
  if ((!fa && !fb) || (d === 0 && rest > 0)) return;
  const diff = d === 0 ? 0 : ((d - rest) / d) * stiffness;
  const wa = fa && fb ? 0.5 : fa ? 1 : 0;
  const wb = fa && fb ? 0.5 : fb ? 1 : 0;
  a.x += dx * diff * wa;
  a.y += dy * diff * wa;
  b.x -= dx * diff * wb;
  b.y -= dy * diff * wb;
}

/** Soft push-apart between balloons (and far parts of the same balloon), with a spatial hash. */
function separate(scene: Scene, kinematic: ReadonlySet<string>, ghost: ReadonlySet<string>, pinned: ReadonlyMap<string, Vec>): void {
  const grid = new Map<string, { b: Balloon; i: number; r: number }[]>();
  for (const b of scene.balloons) {
    const r = radiusFor(b.air);
    b.nodes.forEach((n, i) => {
      const key = Math.floor(n.x / CELL) + ',' + Math.floor(n.y / CELL);
      let list = grid.get(key);
      if (!list) grid.set(key, (list = []));
      list.push({ b, i, r });
    });
  }
  // Spots near a join stay close on purpose.
  const nearJoin = new Set<string>();
  for (const j of scene.joins) {
    for (const end of [j.a, j.b]) for (let k = -3; k <= 3; k++) nearJoin.add(pinKey(end.balloon, end.node + k));
  }
  for (const [key, list] of grid) {
    const [cx, cy] = key.split(',').map(Number);
    for (let gx = cx - 1; gx <= cx + 1; gx++) {
      for (let gy = cy - 1; gy <= cy + 1; gy++) {
        const other = grid.get(gx + ',' + gy);
        if (!other) continue;
        for (const p of list) {
          for (const q of other) {
            if (p.b === q.b ? p.i >= q.i : p.b.id >= q.b.id) continue;
            if (p.b === q.b && Math.abs(p.i - q.i) < 4) continue;
            if (ghost.has(p.b.id) || ghost.has(q.b.id)) continue;
            if (nearJoin.has(pinKey(p.b.id, p.i)) && nearJoin.has(pinKey(q.b.id, q.i))) continue;
            const a = p.b.nodes[p.i];
            const c = q.b.nodes[q.i];
            const dx = c.x - a.x;
            const dy = c.y - a.y;
            const min = (p.r + q.r) * 0.85;
            const d2 = dx * dx + dy * dy;
            if (d2 >= min * min) continue;
            const d = Math.sqrt(d2) || 0.01;
            const push = ((min - d) / d) * 0.5;
            const fa = !kinematic.has(p.b.id) && !pinned.has(pinKey(p.b.id, p.i));
            const fc = !kinematic.has(q.b.id) && !pinned.has(pinKey(q.b.id, q.i));
            if (!fa && !fc) continue;
            const wa = fa && fc ? 0.5 : fa ? 1 : 0;
            const wc = fa && fc ? 0.5 : fc ? 1 : 0;
            const ox = d2 === 0 ? 0.01 : dx;
            a.x -= ox * push * wa * 0.5;
            a.y -= dy * push * wa * 0.5;
            c.x += ox * push * wc * 0.5;
            c.y += dy * push * wc * 0.5;
          }
        }
      }
    }
  }
}

// ---- Saving ----

export interface SavedBalloon {
  id: string;
  color: ColorId;
  air: number;
  /** Flat x, y list, rounded to one decimal. */
  points: number[];
  twists: number[];
}

export interface SavedScene {
  balloons: SavedBalloon[];
  joins: Join[];
}

const MAX_SAVED_NODES = 60;
const round1 = (n: number) => Math.round(n * 10) / 10;

export function serializeScene(scene: Scene): SavedScene {
  return {
    balloons: scene.balloons.map((b) => ({
      id: b.id,
      color: b.color,
      air: b.air,
      points: b.nodes.flatMap((n) => [round1(n.x), round1(n.y)]),
      twists: [...b.twists],
    })),
    joins: scene.joins.map((j) => ({ id: j.id, a: { ...j.a }, b: { ...j.b }, twistA: j.twistA, twistB: j.twistB })),
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const safeId = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v);

/** Rebuilds a saved scene from known fields only. Bad balloons and joins are dropped. */
export function sanitizeScene(raw: unknown): SavedScene {
  const out: SavedScene = { balloons: [], joins: [] };
  if (!isObj(raw)) return out;
  const seen = new Set<string>();
  if (Array.isArray(raw.balloons)) {
    for (const item of raw.balloons.slice(0, MAX_BALLOONS)) {
      if (!isObj(item) || !safeId(item.id) || seen.has(item.id) || !isColor(item.color)) continue;
      const air = typeof item.air === 'number' && Number.isFinite(item.air) ? Math.min(Math.max(item.air, MIN_AIR), POP_AIR - 0.01) : NaN;
      if (Number.isNaN(air) || !Array.isArray(item.points)) continue;
      const pts = item.points.slice(0, MAX_SAVED_NODES * 2);
      if (pts.length < 6 || pts.length % 2 !== 0 || !pts.every((n) => typeof n === 'number' && Number.isFinite(n))) continue;
      const nodes = pts.length / 2;
      const points = (pts as number[]).map((n, i) => round1(Math.min(Math.max(n, 0), i % 2 === 0 ? WORLD.width : WORLD.height)));
      const twists = Array.isArray(item.twists)
        ? [...new Set(item.twists.filter((t): t is number => Number.isInteger(t) && t >= 1 && t <= nodes - 2))].sort((a, b) => a - b)
        : [];
      seen.add(item.id);
      out.balloons.push({ id: item.id, color: item.color, air, points, twists });
    }
  }
  const sizes = new Map(out.balloons.map((b) => [b.id, b.points.length / 2]));
  const end = (v: unknown): JoinEnd | null =>
    isObj(v) && typeof v.balloon === 'string' && sizes.has(v.balloon) && Number.isInteger(v.node) && (v.node as number) >= 0 && (v.node as number) < (sizes.get(v.balloon) ?? 0)
      ? { balloon: v.balloon, node: v.node as number }
      : null;
  if (Array.isArray(raw.joins)) {
    for (const item of raw.joins.slice(0, MAX_BALLOONS * 4)) {
      if (!isObj(item) || !safeId(item.id)) continue;
      const a = end(item.a);
      const b = end(item.b);
      if (!a || !b) continue;
      out.joins.push({ id: item.id, a, b, twistA: item.twistA === true, twistB: item.twistB === true });
    }
  }
  return out;
}

export function sceneFromSaved(saved: SavedScene): Scene {
  return {
    balloons: saved.balloons.map((b) => {
      const nodes: Node[] = [];
      for (let i = 0; i < b.points.length; i += 2) nodes.push(node(b.points[i], b.points[i + 1]));
      return { id: b.id, color: b.color, air: b.air, nodes, twists: [...b.twists] };
    }),
    joins: saved.joins.map((j) => ({ ...j, a: { ...j.a }, b: { ...j.b } })),
  };
}

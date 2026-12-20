import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MAX_LENGTH,
  MIN_AIR,
  MIN_SEGMENT_NODES,
  NODE_SPACING,
  POP_AIR,
  WORLD,
  addTwist,
  bubbles,
  createBalloon,
  emptyScene,
  findBalloon,
  inflatedLength,
  findJoin,
  hitNode,
  isCrowded,
  join,
  bendStiffness,
  makeRoom,
  nodeCount,
  pinKey,
  popBalloon,
  pump,
  radiusFor,
  sanitizeScene,
  sceneFromSaved,
  serializeScene,
  slice,
  step,
  minSegment,
  untwistAt,
  type Scene,
  type Vec,
} from './balloon.ts';

import { STROKE_AIR, TAP_AIR } from './pump.ts';

const NOZZLE = { x: 80, y: 548 };
const RIGHT = { x: 1, y: 0 };

function sceneWith(...airs: number[]): Scene {
  const scene = emptyScene();
  airs.forEach((air, k) => scene.balloons.push(createBalloon('red', air, { x: 40, y: 80 + k * 60 }, RIGHT, 'b' + k)));
  return scene;
}

/**
 * A scene with one balloon laid straight along the diagonal, even when it's long enough to curve on the
 * nozzle: a full-length balloon no longer fits straight across the world.
 */
const DIAG = Math.SQRT1_2;
function straightScene(air: number): Scene {
  const scene = sceneWith(air);
  const b = scene.balloons[0];
  const span = (b.nodes.length - 1) * NODE_SPACING;
  const x0 = WORLD.width / 2 - (span / 2) * DIAG;
  const y0 = 300 + (span / 2) * DIAG;
  b.nodes = b.nodes.map((_, i) => {
    const x = x0 + i * NODE_SPACING * DIAG;
    const y = y0 - i * NODE_SPACING * DIAG;
    return { x, y, px: x, py: y };
  });
  return scene;
}

/** How far a node sits off the straight diagonal line through the balloon's two ends. */
function offLine(b: { nodes: { x: number; y: number }[] }, i: number): number {
  const a = b.nodes[0];
  const z = b.nodes[b.nodes.length - 1];
  const len = Math.hypot(z.x - a.x, z.y - a.y) || 1;
  return Math.abs((b.nodes[i].x - a.x) * (z.y - a.y) - (b.nodes[i].y - a.y) * (z.x - a.x)) / len;
}

test('pumping grows the balloon from the nozzle and lays out more nodes', () => {
  const scene = emptyScene();
  scene.balloons.push(createBalloon('blue', 0.05, NOZZLE, RIGHT, 'p'));
  const before = findBalloon(scene, 'p')!.nodes.length;
  for (let i = 0; i < 6; i++) assert.equal(pump(scene, 'p', 0.1, NOZZLE, RIGHT), 'inflated');
  const b = findBalloon(scene, 'p')!;
  assert.ok(b.nodes.length > before);
  assert.equal(b.nodes.length, nodeCount(b.air));
  assert.deepEqual({ x: b.nodes[0].x, y: b.nodes[0].y }, NOZZLE);
  assert.ok(radiusFor(0.65) > radiusFor(0.2));
});

test('full inflation keeps the length, and over-inflating pops the balloon', () => {
  const scene = emptyScene();
  scene.balloons.push(createBalloon('blue', 0.9, NOZZLE, RIGHT, 'p'));
  assert.equal(pump(scene, 'p', 0.1, NOZZLE, RIGHT), 'inflated');
  const full = findBalloon(scene, 'p')!.nodes.length;
  assert.equal(pump(scene, 'p', 0.1, NOZZLE, RIGHT), 'inflated');
  assert.equal(findBalloon(scene, 'p')!.nodes.length, full);
  assert.ok(radiusFor(1.1) > radiusFor(1));
  assert.equal(pump(scene, 'p', POP_AIR, NOZZLE, RIGHT), 'popped');
  assert.equal(scene.balloons.length, 0);
});

test('a slice line across a balloon twists it where the line crosses', () => {
  const scene = sceneWith(0.8);
  const b = scene.balloons[0];
  const x = b.nodes[10].x;
  const r = slice(scene, { x, y: 40 }, { x, y: 120 });
  assert.equal(r.twisted, 1);
  assert.deepEqual(b.twists, [10]);
  assert.equal(bubbles(b).length, 2);
  // A slice that misses does nothing.
  assert.equal(slice(scene, { x: 0, y: 300 }, { x: 400, y: 300 }).twisted, 0);
});

test('a twist too close to another twist on a big bubble snaps to the nearest valid spot', () => {
  const scene = sceneWith(0.6);
  const min = minSegment(0.6);
  assert.equal(addTwist(scene, 'b0', 10), 'twisted');
  assert.equal(addTwist(scene, 'b0', 11), 'twisted');
  assert.deepEqual(scene.balloons[0].twists, [10, 10 + min]);
  // From the other side of the twist, it snaps the other way.
  assert.equal(addTwist(scene, 'b0', 9), 'twisted');
  assert.deepEqual(scene.balloons[0].twists, [10 - min, 10, 10 + min]);
});

/** Twists a balloon every `gap` nodes along its length; returns how many twists held before one popped. */
function twistsHeld(air: number, gap: number): number {
  const scene = sceneWith(air);
  const n = scene.balloons[0].nodes.length;
  let held = 0;
  for (let i = gap; i <= n - 1 - gap; i += gap) {
    if (addTwist(scene, 'b0', i) !== 'twisted') break;
    held++;
  }
  return held;
}

test('a normally inflated balloon holds many well-spaced twists along its length without popping', () => {
  const scene = sceneWith(0.8);
  const n = scene.balloons[0].nodes.length;
  for (let i = 4; i <= n - 5; i += 4) assert.equal(addTwist(scene, 'b0', i), 'twisted', 'twist at ' + i);
  assert.ok(scene.balloons[0].twists.length >= 6, 'held ' + scene.balloons[0].twists.length);
});

test('twisting a segment that is already at the minimum size pops the balloon', () => {
  const scene = sceneWith(0.8);
  const min = minSegment(0.8);
  assert.equal(addTwist(scene, 'b0', 10), 'twisted');
  assert.equal(addTwist(scene, 'b0', 10 + min), 'twisted');
  // The bubble between 10 and 10 + min is exactly the minimum size.
  assert.equal(addTwist(scene, 'b0', 10 + Math.floor(min / 2) + 1), 'popped');
  assert.equal(scene.balloons.length, 0);
  // Twisting near an end on a big bubble snaps to the minimum instead of popping.
  const ends = sceneWith(0.8);
  assert.equal(addTwist(ends, 'b0', min - 1), 'twisted');
  assert.deepEqual(ends.balloons[0].twists, [min]);
});

test('slicing near the tied end of a fully pumped balloon snaps to the minimum instead of popping', () => {
  for (const air of [0.8, 1]) {
    const min = minSegment(air);
    for (const i of [1, 2, 3, 4]) {
      const scene = sceneWith(air);
      const n = scene.balloons[0].nodes.length;
      assert.equal(addTwist(scene, 'b0', i), 'twisted', air + ' at ' + i);
      assert.deepEqual(scene.balloons[0].twists, [Math.max(i, min)]);
      // Same at the other end.
      const other = sceneWith(air);
      assert.equal(addTwist(other, 'b0', n - 1 - i), 'twisted', air + ' at ' + (n - 1 - i));
      assert.deepEqual(other.balloons[0].twists, [Math.min(n - 1 - i, n - 1 - min)]);
    }
  }
  // The reported bug: slicing a full balloon where the white highlight starts (about node 4).
  const scene = emptyScene();
  scene.balloons.push(createBalloon('blue', 0.9, NOZZLE, RIGHT, 'p'));
  assert.equal(pump(scene, 'p', 0.1, NOZZLE, RIGHT), 'inflated');
  const b = findBalloon(scene, 'p')!;
  assert.ok(b.air >= 0.97);
  const x = b.nodes[4].x;
  assert.equal(slice(scene, { x, y: b.nodes[4].y - 40 }, { x, y: b.nodes[4].y + 40 }).popped.length, 0);
  assert.deepEqual(b.twists, [4]);
});

test('slicing a bubble that is already too small to split pops the balloon', () => {
  // Normal air: bubbles of 3 to 5 nodes.
  for (const size of [3, 4, 5]) {
    const scene = sceneWith(0.8);
    const min = minSegment(0.8);
    assert.ok(size < min * 2);
    assert.equal(addTwist(scene, 'b0', 10), 'twisted');
    assert.equal(addTwist(scene, 'b0', 10 + size), 'twisted');
    assert.equal(addTwist(scene, 'b0', 10 + Math.floor(size / 2)), 'popped', 'bubble of ' + size);
    assert.equal(scene.balloons.length, 0);
  }
  // Full air: bubbles of 4 to 7 nodes, including the end bubbles.
  for (const size of [4, 5, 6, 7]) {
    const scene = sceneWith(1);
    const min = minSegment(1);
    assert.ok(size < min * 2);
    const n = scene.balloons[0].nodes.length;
    assert.equal(addTwist(scene, 'b0', size), 'twisted');
    assert.equal(addTwist(scene, 'b0', Math.floor(size / 2)), 'popped', 'end bubble of ' + size);
    const far = sceneWith(1);
    assert.equal(addTwist(far, 'b0', n - 1 - size), 'twisted');
    assert.equal(addTwist(far, 'b0', n - 1 - Math.floor(size / 2)), 'popped', 'far end bubble of ' + size);
  }
  // A bubble exactly big enough to split holds one more twist, in its middle.
  const ok = sceneWith(1);
  const min = minSegment(1);
  assert.equal(addTwist(ok, 'b0', min * 2), 'twisted');
  assert.equal(addTwist(ok, 'b0', 1), 'twisted');
  assert.deepEqual(ok.balloons[0].twists, [min, min * 2]);
});

test("a twist that snaps onto a twist made by a join makes it the balloon's own twist", () => {
  const scene = sceneWith(0.8, 0.8);
  assert.equal(join(scene, { balloon: 'b0', node: 2 }, { balloon: 'b1', node: 10 }).result, 'joined');
  assert.deepEqual(scene.balloons[0].twists, [2]);
  assert.equal(scene.joins[0].twistA, true);
  // Node 2 is a join twist, so it doesn't bound bubbles; slicing at node 1 snaps to node 3.
  assert.equal(addTwist(scene, 'b0', 1), 'twisted');
  assert.deepEqual(scene.balloons[0].twists, [2, 3]);
  // A snap that lands on the join twist itself claims it as the balloon's own twist.
  const claim = sceneWith(0.8, 0.8);
  assert.equal(join(claim, { balloon: 'b0', node: 3 }, { balloon: 'b1', node: 10 }).result, 'joined');
  assert.equal(addTwist(claim, 'b0', 1), 'twisted');
  assert.deepEqual(claim.balloons[0].twists, [3]);
  assert.equal(claim.joins[0].twistA, false);
  // Undoing the join now keeps the twist the person made.
  const n = claim.balloons[0].nodes[3];
  assert.equal(untwistAt(claim, { x: n.x, y: (n.y + claim.balloons[1].nodes[10].y) / 2 }, 30)?.kind, 'join');
  assert.equal(claim.joins.length, 0);
  assert.deepEqual(claim.balloons[0].twists, [3]);
});

test('a fully inflated balloon is easier to pop from twists than a partially inflated one', () => {
  assert.equal(minSegment(1), 4);
  assert.equal(minSegment(0.8), 3);
  // A 6-node bubble can still be split at normal air, but at full air it's too small and pops.
  const partial = sceneWith(0.8);
  assert.equal(addTwist(partial, 'b0', 6), 'twisted');
  assert.equal(addTwist(partial, 'b0', 2), 'twisted');
  assert.deepEqual(partial.balloons[0].twists, [3, 6]);
  const full = sceneWith(1);
  assert.equal(addTwist(full, 'b0', 6), 'twisted');
  assert.equal(addTwist(full, 'b0', 2), 'popped');
  assert.equal(full.balloons.length, 0);
  assert.ok(twistsHeld(1, minSegment(1)) >= 3);
});

test('twisting the very ends or the same spot again is ignored', () => {
  const scene = sceneWith(0.6);
  const n = scene.balloons[0].nodes.length;
  assert.equal(addTwist(scene, 'b0', 0), 'ignored');
  assert.equal(addTwist(scene, 'b0', n - 1), 'ignored');
  assert.equal(addTwist(scene, 'b0', 8), 'twisted');
  assert.equal(addTwist(scene, 'b0', 8), 'ignored');
});

test('joining twists both balloons together, and untwisting the join undoes those twists', () => {
  const scene = sceneWith(0.6, 0.6);
  const r = join(scene, { balloon: 'b0', node: 6 }, { balloon: 'b1', node: 9 });
  assert.equal(r.result, 'joined');
  assert.deepEqual(scene.balloons[0].twists, [6]);
  assert.deepEqual(scene.balloons[1].twists, [9]);
  const a = scene.balloons[0].nodes[6];
  const u = untwistAt(scene, { x: a.x, y: (a.y + scene.balloons[1].nodes[9].y) / 2 }, 60);
  assert.equal(u?.kind, 'join');
  assert.equal(scene.joins.length, 0);
  assert.deepEqual(scene.balloons[0].twists, []);
  assert.deepEqual(scene.balloons[1].twists, []);
});

test('double tap near a plain twist undoes it', () => {
  const scene = sceneWith(0.6);
  addTwist(scene, 'b0', 7);
  const n = scene.balloons[0].nodes[7];
  assert.equal(untwistAt(scene, { x: n.x + 3, y: n.y + 3 })?.kind, 'twist');
  assert.deepEqual(scene.balloons[0].twists, []);
  assert.equal(untwistAt(scene, { x: 390, y: 590 }), null);
});

test('when a balloon pops, its joins go, and the others keep their joins with each other', () => {
  const scene = sceneWith(0.6, 0.6, 0.6);
  assert.equal(join(scene, { balloon: 'b0', node: 6 }, { balloon: 'b1', node: 6 }).result, 'joined');
  assert.equal(join(scene, { balloon: 'b1', node: 14 }, { balloon: 'b2', node: 10 }).result, 'joined');
  popBalloon(scene, 'b0');
  assert.deepEqual(scene.balloons.map((b) => b.id), ['b1', 'b2']);
  assert.equal(scene.joins.length, 1);
  assert.equal(scene.joins[0].a.balloon, 'b1');
  assert.equal(scene.joins[0].b.balloon, 'b2');
  // b1's twist for the popped join is undone, and its twist for b2 stays.
  assert.deepEqual(scene.balloons[0].twists, [14]);
  assert.deepEqual(scene.balloons[1].twists, [10]);
});

test('a join next to another twist never pops a balloon', () => {
  const scene = sceneWith(0.6, 0.6);
  addTwist(scene, 'b1', 9);
  const r = join(scene, { balloon: 'b0', node: 6 }, { balloon: 'b1', node: 10 });
  assert.equal(r.result, 'joined');
  assert.equal(scene.balloons.length, 2);
});

test('joining a balloon with 4 twists onto balloons with 3 or 4 twists pops neither', () => {
  for (const other of [3, 4]) {
    const scene = sceneWith(0.9, 0.9);
    for (const t of [6, 12, 18, 24]) assert.equal(addTwist(scene, 'b0', t), 'twisted');
    for (const t of [6, 12, 18, 24].slice(0, other)) assert.equal(addTwist(scene, 'b1', t), 'twisted');
    assert.equal(scene.balloons[0].twists.length, 4);
    assert.equal(scene.balloons[1].twists.length, other);
    for (const [i, j] of [[33, 30], [15, 30], [33, 15], [30, 9]]) {
      const r = join(scene, { balloon: 'b0', node: i }, { balloon: 'b1', node: j });
      assert.notEqual(r.result, 'popped', i + '-' + j);
    }
    assert.equal(scene.balloons.length, 2);
    // Chaining a third balloon with 4 twists on.
    scene.balloons.push(createBalloon('blue', 0.9, { x: 40, y: 220 }, RIGHT, 'b2'));
    for (const t of [6, 12, 18, 24]) assert.equal(addTwist(scene, 'b2', t), 'twisted');
    assert.equal(join(scene, { balloon: 'b2', node: 30 }, { balloon: 'b1', node: 15 }).result, 'joined');
    assert.equal(scene.balloons.length, 3);
    // Its own next twists still pop a balloon once its bubbles are at the minimum.
    const min = minSegment(0.9);
    const a = scene.balloons[0];
    const last = a.nodes.length - 1;
    // Twisting near the tied end makes a bubble at the minimum size there.
    assert.equal(addTwist(scene, 'b0', last - 1), 'twisted');
    assert.ok(a.twists.includes(last - min));
    // That end bubble is now too small to split, so twisting it pops.
    assert.equal(addTwist(scene, 'b0', last - 1), 'popped');
    assert.equal(scene.balloons.some((b) => b.id === 'b0'), false);
  }
});

test('dropping an end of a balloon onto one of its own twists makes a self-join that holds and can be undone', () => {
  const scene = sceneWith(0.9);
  for (const t of [8, 16, 24]) assert.equal(addTwist(scene, 'b0', t), 'twisted');
  const b = scene.balloons[0];
  const last = b.nodes.length - 1;
  // Fold the end bubble back so the end lies on twist 8.
  const m = b.nodes[24];
  for (let i = 25; i <= last; i++) {
    b.nodes[i].x = m.x - (i - 24) * 5;
    b.nodes[i].y = m.y - (i - 24) * 5;
  }
  const t8 = b.nodes[8];
  b.nodes[last].x = t8.x + 2;
  b.nodes[last].y = t8.y + 2;
  const c = findJoin(scene, 'b0', [24, last], { x: t8.x, y: t8.y });
  assert.ok(c);
  assert.deepEqual(c.b, { balloon: 'b0', node: 8 });
  assert.equal(join(scene, c.a, c.b).result, 'joined');
  assert.equal(scene.balloons.length, 1);
  assert.equal(scene.joins.length, 1);
  assert.deepEqual(b.twists, [8, 16, 24]);
  for (let k = 0; k < 120; k++) step(scene);
  assert.ok(Math.hypot(b.nodes[last].x - b.nodes[8].x, b.nodes[last].y - b.nodes[8].y) < 1);
  const saved = sanitizeScene(JSON.parse(JSON.stringify(serializeScene(scene))));
  assert.equal(saved.joins.length, 1);
  assert.equal(saved.joins[0].a.balloon, saved.joins[0].b.balloon);
  const u = untwistAt(scene, { x: b.nodes[8].x, y: b.nodes[8].y }, 30);
  assert.equal(u?.kind, 'join');
  assert.equal(scene.joins.length, 0);
  assert.deepEqual(b.twists, [8, 16, 24]);
});

test('a crowded workspace pops the most-inflated balloon when pumping, and pushes balloons near the nozzle', () => {
  const scene = emptyScene();
  for (let k = 0; k < 40; k++) scene.balloons.push(createBalloon('green', k === 7 ? 1.1 : 0.9, { x: 30, y: 20 + k * 14 }, RIGHT, 'c' + k));
  scene.balloons.push(createBalloon('blue', 0.3, NOZZLE, RIGHT, 'pump'));
  assert.ok(isCrowded(scene));
  const near = scene.balloons.find((b) => b.id === 'c37')!;
  const before = { x: near.nodes[3].px, y: near.nodes[3].py };
  const popped = makeRoom(scene, NOZZLE, 'pump');
  assert.equal(popped?.id, 'c7');
  assert.ok(findBalloon(scene, 'pump'));
  assert.notDeepEqual({ x: near.nodes[3].px, y: near.nodes[3].py }, before);
  // Not crowded: nothing pops.
  const calm = sceneWith(0.5, 0.5);
  assert.equal(isCrowded(calm), false);
  assert.equal(makeRoom(calm, NOZZLE), undefined);
  assert.equal(calm.balloons.length, 2);
});

test('physics keeps nodes spaced, in the world, and balloons apart', () => {
  const scene = emptyScene();
  scene.balloons.push(createBalloon('red', 0.5, { x: 100, y: 200 }, RIGHT, 'a'));
  scene.balloons.push(createBalloon('blue', 0.5, { x: 100, y: 204 }, RIGHT, 'b'));
  scene.balloons.push(createBalloon('blue', 0.5, { x: -40, y: 700 }, RIGHT, 'out'));
  for (let i = 0; i < 120; i++) step(scene);
  const [a, b, out] = scene.balloons;
  const gap = Math.abs(a.nodes[5].y - b.nodes[5].y);
  assert.ok(gap > radiusFor(0.5) * 1.4, 'pushed apart: ' + gap);
  for (let i = 0; i < a.nodes.length - 1; i++) {
    const d = Math.hypot(a.nodes[i + 1].x - a.nodes[i].x, a.nodes[i + 1].y - a.nodes[i].y);
    assert.ok(Math.abs(d - NODE_SPACING) < 1.5, 'spacing ' + d);
  }
  for (const n of out.nodes) assert.ok(n.x >= 0 && n.x <= WORLD.width && n.y >= 0 && n.y <= WORLD.height);
});

test('dragging a bubble moves it, and a joined balloon follows', () => {
  const scene = sceneWith(0.4, 0.4);
  join(scene, { balloon: 'b0', node: 0 }, { balloon: 'b1', node: 0 });
  const b0 = scene.balloons[0];
  const pinned = new Map(b0.nodes.map((n, i) => [pinKey('b0', i), { x: n.x + 60, y: n.y + 120 }]));
  for (let i = 0; i < 80; i++) step(scene, { pinned });
  const d = Math.hypot(b0.nodes[0].x - scene.balloons[1].nodes[0].x, b0.nodes[0].y - scene.balloons[1].nodes[0].y);
  assert.ok(d < 4, 'join holds: ' + d);
});

test('findJoin finds where a released bubble touches another balloon', () => {
  const scene = sceneWith(0.5, 0.5);
  const b1 = scene.balloons[1];
  // Drop b0 right across b1's middle.
  const b0 = scene.balloons[0];
  const target = b1.nodes[8];
  b0.nodes.forEach((n, i) => {
    n.x = target.x;
    n.y = target.y - 40 + i * NODE_SPACING;
  });
  const c = findJoin(scene, 'b0', [0, b0.nodes.length - 1], { x: target.x, y: target.y });
  assert.ok(c);
  assert.equal(c.b.balloon, 'b1');
  assert.ok(Math.abs(c.b.node - 8) <= 1);
  // Nothing nearby: no join.
  assert.equal(findJoin(scene, 'b1', [0, 2], { x: 0, y: 0 }), null);
});

test('hitNode finds the balloon under a point', () => {
  const scene = sceneWith(0.5);
  const n = scene.balloons[0].nodes[4];
  assert.equal(hitNode(scene, { x: n.x, y: n.y + 5 })?.node, 4);
  assert.equal(hitNode(scene, { x: 390, y: 590 }), null);
});

test('saved scenes round-trip, and sanitizing drops bad parts', () => {
  const scene = sceneWith(0.6, 0.6);
  addTwist(scene, 'b0', 5);
  join(scene, { balloon: 'b0', node: 10 }, { balloon: 'b1', node: 3 });
  const saved = serializeScene(scene);
  const again = sanitizeScene(JSON.parse(JSON.stringify(saved)));
  assert.deepEqual(again, saved);
  const restored = sceneFromSaved(again);
  assert.equal(restored.balloons[0].nodes.length, scene.balloons[0].nodes.length);
  const bad = sanitizeScene({
    balloons: [
      { id: 'ok', color: 'red', air: 9, points: [1, 2, 3, 4, 5, 6], twists: [1, 1, 0, 2, 'x'] },
      { id: 'bad color', color: 'black', air: 0.5, points: [1, 2, 3, 4, 5, 6] },
      { id: 'short', color: 'red', air: 0.5, points: [1, 2] },
      { id: 'ok', color: 'red', air: 0.5, points: [1, 2, 3, 4, 5, 6] },
      { id: 'nan', color: 'red', air: 0.5, points: [1, 2, 3, 4, 5, Number.NaN] },
    ],
    joins: [{ id: 'j1', a: { balloon: 'ok', node: 0 }, b: { balloon: 'gone', node: 0 } }, 'x'],
    extra: true,
  });
  assert.equal(bad.balloons.length, 1);
  assert.ok(bad.balloons[0].air < POP_AIR && bad.balloons[0].air >= MIN_AIR);
  assert.deepEqual(bad.balloons[0].twists, [1]);
  assert.deepEqual(bad.joins, []);
  assert.deepEqual(sanitizeScene(null), { balloons: [], joins: [] });
});

test('filled balloons are much stiffer between twists than before, and twists stay hinges', () => {
  assert.ok(bendStiffness(1) > 0.45 * 2, 'full bend ' + bendStiffness(1));
  assert.ok(bendStiffness(0.4) < bendStiffness(1), 'less air stays softer');
  // Bend a straight balloon into an arc, hold its ends, and see how much bend is left after a short while.
  const arcLeft = (air: number) => {
    const scene = straightScene(air);
    const b = scene.balloons[0];
    const n = b.nodes.length;
    for (let i = 0; i < n; i++) {
      // Push sideways, perpendicular to the diagonal.
      const d = 40 * Math.sin((Math.PI * i) / (n - 1));
      b.nodes[i].x += d * DIAG;
      b.nodes[i].y += d * DIAG;
      b.nodes[i].px = b.nodes[i].x;
      b.nodes[i].py = b.nodes[i].y;
    }
    const pins = new Map([
      [pinKey('b0', 0), { x: b.nodes[0].x, y: b.nodes[0].y }],
      [pinKey('b0', n - 1), { x: b.nodes[n - 1].x, y: b.nodes[n - 1].y }],
    ]);
    for (let k = 0; k < 45; k++) step(scene, { pinned: pins });
    return Math.max(...b.nodes.map((_, i) => offLine(b, i)));
  };
  // The full balloon straightens most of the bend; the longer it is, the longer that takes.
  assert.ok(arcLeft(1) < 15, 'full arc left ' + arcLeft(1));
  // The same length at less air keeps more of the bend, so less air stays softer.
  const bentLeft = (air: number, nodes: number) => {
    const scene = straightScene(air);
    const b = scene.balloons[0];
    b.nodes = b.nodes.slice(0, nodes);
    const n = b.nodes.length;
    for (let i = 0; i < n; i++) {
      const d = 40 * Math.sin((Math.PI * i) / (n - 1));
      b.nodes[i].x += d * DIAG;
      b.nodes[i].y += d * DIAG;
      b.nodes[i].px = b.nodes[i].x;
      b.nodes[i].py = b.nodes[i].y;
    }
    const pins = new Map([
      [pinKey('b0', 0), { x: b.nodes[0].x, y: b.nodes[0].y }],
      [pinKey('b0', n - 1), { x: b.nodes[n - 1].x, y: b.nodes[n - 1].y }],
    ]);
    // Early on, while both are still straightening.
    for (let k = 0; k < 10; k++) step(scene, { pinned: pins });
    return Math.max(...b.nodes.map((_, i) => offLine(b, i)));
  };
  const count = nodeCount(0.5);
  assert.ok(bentLeft(0.5, count) > bentLeft(1, count), 'same length: ' + bentLeft(0.5, count) + ' vs ' + bentLeft(1, count));

  // A twisted balloon folded 90 degrees at its twist keeps the fold.
  const scene = straightScene(1);
  const b = scene.balloons[0];
  const n = b.nodes.length;
  const mid = Math.floor(n / 2);
  assert.equal(addTwist(scene, 'b0', mid), 'twisted');
  const m = { x: b.nodes[mid].x, y: b.nodes[mid].y };
  for (let i = mid + 1; i < n; i++) {
    // Turn the second half 90 degrees at the twist.
    const d = (i - mid) * NODE_SPACING;
    b.nodes[i].x = m.x - d * DIAG;
    b.nodes[i].y = m.y - d * DIAG;
    b.nodes[i].px = b.nodes[i].x;
    b.nodes[i].py = b.nodes[i].y;
  }
  const fold = () => {
    const v1 = { x: b.nodes[mid].x - b.nodes[mid - 3].x, y: b.nodes[mid].y - b.nodes[mid - 3].y };
    const v2 = { x: b.nodes[mid + 3].x - b.nodes[mid].x, y: b.nodes[mid + 3].y - b.nodes[mid].y };
    return Math.abs(Math.atan2(v1.x * v2.y - v1.y * v2.x, v1.x * v2.x + v1.y * v2.y));
  };
  for (let k = 0; k < 240; k++) step(scene);
  assert.ok(fold() > Math.PI / 3, 'fold left ' + fold());
});

test('pulling one end moves the grabbed end well before the far end follows', () => {
  const scene = straightScene(1);
  const b = scene.balloons[0];
  const g = b.nodes.length - 1;
  const before = b.nodes.map((q) => ({ x: q.x, y: q.y }));
  // Pull the end sideways, perpendicular to the diagonal, so it isn't pulled into a wall.
  const pins = new Map([[pinKey('b0', g), { x: before[g].x + 80 * DIAG, y: before[g].y + 80 * DIAG }]]);
  step(scene, { pinned: pins });
  const moved = (i: number) => Math.hypot(b.nodes[i].x - before[i].x, b.nodes[i].y - before[i].y);
  assert.ok(moved(g) > 40, 'grabbed moved ' + moved(g));
  assert.ok(moved(0) < moved(g) * 0.1, 'far end moved ' + moved(0));
  for (let k = 0; k < 3; k++) step(scene, { pinned: pins });
  assert.ok(moved(0) < moved(g) * 0.5, 'far end moved ' + moved(0) + ' vs ' + moved(g));
});

/** Pumps a balloon on the nozzle tap by tap, letting the physics run between taps, as in play. */
function pumpOnNozzle(stepsPerTap = 40): { scene: Scene; opt: { nozzle: { id: string; at: Vec; dir: Vec } } } {
  const scene = emptyScene();
  scene.balloons.push(createBalloon('blue', 0.03, NOZZLE, RIGHT, 'p'));
  const opt = { nozzle: { id: 'p', at: NOZZLE, dir: RIGHT } };
  while (findBalloon(scene, 'p')!.air < 1) {
    assert.equal(pump(scene, 'p', TAP_AIR, NOZZLE, RIGHT), 'inflated');
    for (let k = 0; k < stepsPerTap; k++) step(scene, opt);
  }
  for (let k = 0; k < 300; k++) step(scene, opt);
  return { scene, opt };
}

function inBounds(b: { air: number; nodes: { x: number; y: number }[] }): void {
  const r = radiusFor(b.air);
  for (const n of b.nodes) {
    assert.ok(n.x >= r - 0.01 && n.x <= WORLD.width - r + 0.01, 'x ' + n.x);
    assert.ok(n.y >= r - 0.01 && n.y <= WORLD.height - r + 0.01, 'y ' + n.y);
  }
}

test('a full balloon is about 400 long, and on the nozzle the walls and bends curve it up the right edge', () => {
  assert.ok(inflatedLength(1) >= 390);
  const { scene } = pumpOnNozzle();
  const b = findBalloon(scene, 'p')!;
  assert.equal(b.nodes.length, nodeCount(1));
  let length = 0;
  for (let i = 1; i < b.nodes.length; i++) length += Math.hypot(b.nodes[i].x - b.nodes[i - 1].x, b.nodes[i].y - b.nodes[i - 1].y);
  assert.ok(length >= 380, 'length ' + length);
  inBounds(b);
  // The nozzle end stays on the nozzle, pointing right.
  assert.ok(Math.hypot(b.nodes[0].x - NOZZLE.x, b.nodes[0].y - NOZZLE.y) < 0.01);
  assert.ok(Math.abs(b.nodes[1].x - (NOZZLE.x + NODE_SPACING)) < 0.01 && Math.abs(b.nodes[1].y - NOZZLE.y) < 0.01);
  const tip = b.nodes[b.nodes.length - 1];
  assert.ok(tip.y < NOZZLE.y - 40, 'tip curved up: ' + tip.y);
  assert.ok(tip.y < b.nodes[b.nodes.length - 4].y, 'the end runs upward');
  // It reached the right wall and turned up rather than buckling down toward the pump.
  assert.ok(Math.max(...b.nodes.map((n) => n.x)) > WORLD.width - 40, 'reached the right wall');
  assert.ok(Math.max(...b.nodes.map((n) => n.y)) < NOZZLE.y + 12, 'did not buckle down');
  // A shorter balloon still lies straight.
  const short = createBalloon('red', 0.5, NOZZLE, RIGHT, 's');
  assert.ok(short.nodes.every((n) => Math.abs(n.y - NOZZLE.y) < 0.01));
});

test('slowly pumping a full balloon on the nozzle also turns it up the right edge', () => {
  const scene = emptyScene();
  scene.balloons.push(createBalloon('blue', 0.03, NOZZLE, RIGHT, 'p'));
  const opt = { nozzle: { id: 'p', at: NOZZLE, dir: RIGHT } };
  while (findBalloon(scene, 'p')!.air < 1) {
    pump(scene, 'p', 0.004, NOZZLE, RIGHT);
    step(scene, opt);
    step(scene, opt);
  }
  for (let k = 0; k < 300; k++) step(scene, opt);
  const b = findBalloon(scene, 'p')!;
  inBounds(b);
  const tip = b.nodes[b.nodes.length - 1];
  assert.ok(tip.y < NOZZLE.y - 40, 'tip curved up: ' + tip.y);
  assert.ok(Math.max(...b.nodes.map((n) => n.y)) < NOZZLE.y + 12, 'did not buckle down');
});

test('a full balloon curved on the nozzle stays in bounds and settles gently after release', () => {
  const { scene } = pumpOnNozzle();
  const b = findBalloon(scene, 'p')!;
  const before = b.nodes.map((n) => ({ x: n.x, y: n.y }));
  for (let k = 0; k < 300; k++) {
    const moved = step(scene);
    assert.ok(moved < 3, 'no whip at step ' + k + ': ' + moved);
  }
  inBounds(b);
  const tip = b.nodes[b.nodes.length - 1];
  assert.ok(tip.y < NOZZLE.y - 40, 'still curved up: ' + tip.y);
  const shift = Math.max(...b.nodes.map((n, i) => Math.hypot(n.x - before[i].x, n.y - before[i].y)));
  assert.ok(shift < 30, 'settled near its pumped shape: ' + shift);
  let late = 0;
  for (let k = 0; k < 60; k++) late = Math.max(late, step(scene));
  assert.ok(late < 0.05, 'no jitter: ' + late);
});

test('saving and loading keeps every node of a nearly popped balloon', () => {
  const scene = emptyScene();
  scene.balloons.push(createBalloon('blue', 1.2, NOZZLE, RIGHT, 'p'));
  const b = scene.balloons[0];
  const saved = sanitizeScene(JSON.parse(JSON.stringify(serializeScene(scene))));
  assert.equal(saved.balloons.length, 1);
  assert.equal(saved.balloons[0].points.length / 2, b.nodes.length);
  assert.equal(sceneFromSaved(saved).balloons[0].nodes.length, b.nodes.length);
});

test('one pump adds about twice the smallest twist bubble, and reaches the least air to pull a balloon off', () => {
  assert.equal(TAP_AIR, 0.12);
  assert.equal(STROKE_AIR, TAP_AIR);
  assert.ok(TAP_AIR >= MIN_AIR);
  const added = TAP_AIR * MAX_LENGTH;
  assert.ok(Math.abs(added - 2 * MIN_SEGMENT_NODES * NODE_SPACING) < 0.01, 'added ' + added);
});

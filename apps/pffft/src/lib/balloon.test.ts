import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MIN_AIR,
  NODE_SPACING,
  POP_AIR,
  WORLD,
  addTwist,
  bubbles,
  createBalloon,
  emptyScene,
  findBalloon,
  findJoin,
  hitNode,
  isCrowded,
  join,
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
  twistLimit,
  untwistAt,
  type Scene,
} from './balloon.ts';

const NOZZLE = { x: 80, y: 548 };
const RIGHT = { x: 1, y: 0 };

function sceneWith(...airs: number[]): Scene {
  const scene = emptyScene();
  airs.forEach((air, k) => scene.balloons.push(createBalloon('red', air, { x: 40, y: 80 + k * 60 }, RIGHT, 'b' + k)));
  return scene;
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

test('twists too close together pop the balloon', () => {
  const scene = sceneWith(0.6);
  assert.equal(addTwist(scene, 'b0', 10), 'twisted');
  assert.equal(addTwist(scene, 'b0', 11), 'popped');
  assert.equal(scene.balloons.length, 0);
});

test('a fuller balloon takes fewer twists before it pops', () => {
  assert.ok(twistLimit(0.4) > twistLimit(1));
  const scene = sceneWith(1);
  const limit = twistLimit(1);
  for (let i = 0; i < limit; i++) assert.equal(addTwist(scene, 'b0', 4 + i * 5), 'twisted');
  assert.equal(addTwist(scene, 'b0', 4 + limit * 5), 'popped');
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

test('a join onto a spot too close to another twist pops that balloon instead', () => {
  const scene = sceneWith(0.6, 0.6);
  addTwist(scene, 'b1', 9);
  const r = join(scene, { balloon: 'b0', node: 6 }, { balloon: 'b1', node: 10 });
  assert.equal(r.result, 'popped');
  assert.equal(scene.joins.length, 0);
  assert.equal(findBalloon(scene, 'b1'), undefined);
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

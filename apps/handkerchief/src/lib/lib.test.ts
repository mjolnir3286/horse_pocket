import assert from 'node:assert/strict';
import { test } from 'node:test';
import { depthSort, footprint, nextRotation, project, resolveView, rotateBox, unprojectDelta, type Box } from './iso.ts';
import { moveOnFloor, moveOnWall, newRoom, presetTiles, PRESETS, setTile, wallsFor, findCustom, freeSpot } from './room.ts';
import { gridSnap, mirrorShape, simplify, smoothSegments, snapStroke, hitShape, type Pt } from './stroke.ts';
import { sanitizeData, sanitizeRoom, sanitizeShapes, type Item, type Pattern, type Prop, type Shape } from './data.ts';
import { exportCreation, exportRoom, importCreation, importRoom, keepInRooms, saveToCreations } from './share.ts';
import { PATTERNS, PROPS, resolvePiece } from './catalog.ts';
import { HANDKERCHIEF_ACHIEVEMENTS } from './achievements.ts';
import { blockGroups, spinAt, SPIN_MS } from './startBlock.ts';

const box = (x0: number, y0: number, x1: number, y1: number): Box => ({ x0, y0, x1, y1, z0: 0, z1: 1 });
const item = (ref: string, extra: Partial<Item> = {}): Item => ({ id: 'i-' + ref.replace(/\W/g, ''), ref, x: 1, y: 1, z: 0, rot: 0, scale: 1, layer: 0, ...extra });
const shape: Shape = { t: 'rect', pts: [10, 10, 90, 90], fill: '#eb7d34', stroke: null, w: 2 };
const rug: Pattern = { id: 'u-rug', kind: 'pattern', type: 'rug', name: 'My rug', bg: '#ffffff', shapes: [shape], rugShape: 'oval', w: 2, d: 2 };
const chair: Prop = { id: 'u-chair', kind: 'prop', name: 'My chair', category: 'furniture', placement: 'floor', w: 1, h: 1, front: [shape], back: null };

test('isometric projection: x runs down right, y down left, z up, and floor moves invert', () => {
  assert.ok(project(1, 0).x > 0 && project(1, 0).y > 0);
  assert.ok(project(0, 1).x < 0 && project(0, 1).y > 0);
  assert.ok(project(0, 0, 1).y < 0);
  const p = project(2.5, 0.75);
  const back = unprojectDelta(p.x, p.y);
  assert.ok(Math.abs(back.x - 2.5) < 1e-9 && Math.abs(back.y - 0.75) < 1e-9);
});

test('depth sorting paints far pieces first and stacked pieces bottom up', () => {
  const far = box(0, 0, 1, 1);
  const near = box(2, 2, 3, 3);
  assert.deepEqual(depthSort([near, far], (b) => b), [far, near]);
  // A long sofa behind a small stool that has a smaller center sum.
  const sofa = box(0, 0, 6, 1);
  const stool = box(0, 1, 1, 2);
  assert.deepEqual(depthSort([stool, sofa], (b) => b), [sofa, stool]);
  const lamp = { ...box(0.2, 0.2, 0.8, 0.8), z0: 1, z1: 2 };
  assert.deepEqual(depthSort([lamp, far], (b) => b), [far, lamp]);
});

test('4-way rotation: front faces +y, then +x, -y, -x, with mirrored pairs', () => {
  // A thin strip on the front edge of a 2 by 1 piece.
  const front = box(0, 0.9, 2, 1);
  assert.deepEqual(rotateBox(front, 2, 1, 1), box(0.9, 0, 1, 2));
  const backRight = rotateBox(front, 2, 1, 2);
  assert.ok(Math.abs(backRight.y0) < 1e-9 && Math.abs(backRight.y1 - 0.1) < 1e-9);
  assert.ok(Math.abs(rotateBox(front, 2, 1, 3).x0) < 1e-9);
  assert.deepEqual(footprint(2, 1, 1), { w: 1, d: 2 });
  assert.deepEqual([0, 1, 2, 3].map((r) => nextRotation(r, true)), [1, 2, 3, 0]);
  assert.deepEqual([0, 1].map((r) => nextRotation(r, false)), [1, 0]);
});

test('custom props use the back drawing only when they have one', () => {
  assert.deepEqual(resolveView(2, true), { view: 'back', mirrored: false });
  assert.deepEqual(resolveView(3, true), { view: 'back', mirrored: true });
  assert.deepEqual(resolveView(2, false), { view: 'front', mirrored: false });
  assert.deepEqual(resolveView(1, false), { view: 'front', mirrored: true });
  assert.equal(resolvePiece('u-chair', () => chair)?.size.fourWay, false);
  assert.equal(resolvePiece('u-chair', () => ({ ...chair, back: [shape] }))?.size.fourWay, true);
});

test('presets, the tile grid, and walls along the outer back edges', () => {
  const count = (tiles: string[]) => tiles.join('').split('1').length - 1;
  assert.deepEqual(PRESETS.map((p) => count(presetTiles(p.id))), [36, 40, 40, 29]);
  const square = wallsFor(presetTiles('square'));
  assert.equal(square.left.length, 6);
  assert.ok(square.left.every((w) => w.x === 0) && square.right.every((w) => w.y === 0));
  // Cutting the back corner steps both walls in.
  let tiles = presetTiles('square');
  tiles = setTile(tiles, 0, 0, false);
  assert.deepEqual(wallsFor(tiles).left[0], { y: 0, x: 1 });
  assert.deepEqual(wallsFor(tiles).right[0], { x: 0, y: 1 });
  // A hole in the middle adds no wall inside the room.
  assert.equal(wallsFor(setTile(presetTiles('square'), 3, 3, false)).left.length, 6);
  // The last tile stays.
  const one = setTile(Array.from({ length: 8 }, () => '00000000'), 2, 2, true);
  assert.equal(count(one), 1);
  assert.equal(setTile(one, 2, 2, false), one);
});

test('moving keeps pieces on the floor and on a wall', () => {
  const tiles = presetTiles('square');
  assert.deepEqual(moveOnFloor(tiles, item('c:sofa'), 2, 1, 2.1, 3.1), item('c:sofa', { x: 2, y: 3 }));
  assert.equal(moveOnFloor(tiles, item('c:sofa'), 2, 1, 7, 7).x, 1);
  const window = moveOnWall(tiles, item('c:classic-window'), 2, 1.4, 'right', 3, 9);
  assert.deepEqual([window.wall, window.x, window.y, window.z], ['right', 2, 0, 1.6]);
  assert.equal(moveOnWall(tiles, window, 2, 1.4, 'left', 20, 1), window);
  const spot = freeSpot(tiles, 2, 1, [box(2, 2, 4, 3)]);
  assert.ok(!(spot.x < 4 && 2 < spot.x + 2 && spot.y < 3 && 2 < spot.y + 1));
});

test('stroke smoothing drops jitter and keeps corners', () => {
  const jitter: Pt[] = Array.from({ length: 30 }, (_, i) => [i * 2, i % 2 ? 0.3 : 0]);
  assert.equal(simplify(jitter).length, 2);
  const corner: Pt[] = [[0, 0], [10, 0], [20, 0], [20, 10], [20, 20]];
  assert.deepEqual(simplify(corner), [[0, 0], [20, 0], [20, 20]]);
  assert.equal(smoothSegments(corner).length, 3);
});

test('shape snapping finds lines, circles, rectangles, and triangles', () => {
  const walk = (corners: Pt[], n = 12): Pt[] =>
    corners.slice(1).flatMap((b, k) => Array.from({ length: n }, (_, i): Pt => [corners[k][0] + ((b[0] - corners[k][0]) * i) / n, corners[k][1] + ((b[1] - corners[k][1]) * i) / n])).concat([corners[corners.length - 1]]);
  assert.equal(snapStroke(walk([[10, 10], [80, 40]])).t, 'line');
  assert.equal(snapStroke(walk([[10, 10], [70, 10], [70, 60], [10, 60], [10, 10]])).t, 'rect');
  assert.equal(snapStroke(walk([[50, 10], [85, 70], [15, 70], [50, 10]])).t, 'triangle');
  const circle: Pt[] = Array.from({ length: 40 }, (_, i) => [50 + 30 * Math.cos((i / 39) * Math.PI * 2), 50 + 30 * Math.sin((i / 39) * Math.PI * 2)]);
  assert.equal(snapStroke(circle).t, 'ellipse');
  assert.equal(snapStroke(walk([[10, 10], [30, 60], [50, 20], [80, 80]])).t, 'path');
});

test('mirroring, grid snap, and tapping shapes', () => {
  assert.deepEqual(mirrorShape(shape).pts, [10, 10, 90, 90]);
  assert.deepEqual(mirrorShape({ ...shape, pts: [0, 0, 20, 10] }).pts, [80, 0, 100, 10]);
  assert.deepEqual(gridSnap([12.4, 13]), [10, 15]);
  assert.equal(hitShape([shape], [50, 50]), 0);
  assert.equal(hitShape([{ ...shape, fill: null }], [50, 50]), -1);
  assert.equal(hitShape([{ ...shape, fill: null }], [50, 50], 3, true), 0);
});

function customRoom() {
  const room = newRoom('Den');
  room.items = [item('u-chair'), item('u-rug'), item('c:sofa')];
  room.wallL = 'u-paper';
  return room;
}
const paper: Pattern = { id: 'u-paper', kind: 'pattern', type: 'wallpaper', name: 'Paper', bg: '#000000', shapes: [] };

test('a room file carries its custom pieces, which stay with the imported room until Save to Creations', () => {
  const library = [chair, rug, paper, { ...chair, id: 'u-unused' }];
  const text = exportRoom(customRoom(), library);
  assert.deepEqual(JSON.parse(text).room.custom.map((c: { id: string }) => c.id).sort(), ['u-chair', 'u-paper', 'u-rug']);
  const imported = importRoom(text)!;
  assert.equal(imported.custom.length, 3);
  // Fresh ids, and every reference follows.
  assert.ok(imported.custom.every((c) => !library.some((l) => l.id === c.id)));
  for (const i of imported.items.filter((i) => !i.ref.startsWith('c:'))) assert.ok(findCustom(imported, [], i.ref));
  assert.ok(findCustom(imported, [], imported.wallL));
  // Nothing was added to Creations.
  const id = imported.items[0].ref;
  assert.equal(findCustom(null, library, id), null);
  const kept = saveToCreations(imported, library, id);
  assert.equal(kept.library.length, library.length + 1);
  assert.ok(findCustom(null, kept.library, id));
  assert.equal(kept.room.custom.length, 2);
  // Exporting the imported room still bundles everything it uses.
  assert.equal(JSON.parse(exportRoom(kept.room, kept.library)).room.custom.length, 3);
});

test('deleting a creation leaves it in the rooms that use it', () => {
  const [room] = keepInRooms([customRoom()], chair);
  assert.deepEqual(room.custom, [chair]);
  assert.deepEqual(keepInRooms([newRoom('Plain')], chair)[0].custom, []);
});

test('creation files round trip with a new id, and bad files are refused', () => {
  const copy = importCreation(exportCreation(chair))!;
  assert.notEqual(copy.id, chair.id);
  assert.deepEqual({ ...copy, id: chair.id }, chair);
  assert.equal(importCreation('nope'), null);
  assert.equal(importCreation(exportRoom(newRoom('x'), [])), null);
  assert.equal(importCreation('{"format":"handkerchief-creation","version":1,"__proto__":{},"creation":{}}'), null);
  assert.equal(importRoom(exportCreation(chair)), null);
});

test('sanitizers rebuild from known fields', () => {
  const room = sanitizeRoom({ ...newRoom('R'), extra: 1, items: [{ ...item('c:sofa'), x: 1e9, rot: 7, evil: true }] })!;
  assert.ok(!('extra' in room));
  assert.equal(room.items[0].rot, 3);
  assert.equal(room.items[0].x, 8);
  assert.ok(!('evil' in room.items[0]));
  assert.deepEqual(sanitizeShapes([{ t: 'rect', pts: [1, 2, 3, 4], fill: 'url(x)', w: 2 }])[0].fill, null);
  assert.equal(sanitizeData({ rooms: 1 }), null);
  const data = sanitizeData({ settings: { music: false }, rooms: [room], creations: [chair, { ...chair, id: 'c:sofa' }] })!;
  assert.equal(data.settings.music, false);
  assert.equal(data.creations.length, 1);
});

test('the built-in catalog is complete and well formed', () => {
  const of = (type: string) => PATTERNS.filter((p) => p.type === type).length;
  assert.deepEqual([of('wallpaper'), of('flooring'), of('rug'), PROPS.length], [8, 6, 5, 24]);
  const ids = [...PATTERNS, ...PROPS].map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every((id) => id.startsWith('c:')));
  for (const p of PROPS) assert.ok(p.placement === 'wall' ? p.art?.length : p.parts?.length, p.id);
  for (const p of PATTERNS) assert.equal(sanitizeShapes(p.shapes).length, p.shapes.length, p.id);
});

test('the start block spins once and settles', () => {
  assert.equal(spinAt(-1).angle, 0);
  assert.equal(spinAt(SPIN_MS).angle, 0);
  assert.ok(Math.abs(spinAt(SPIN_MS / 2).angle - Math.PI) < 1e-9);
  assert.ok(blockGroups().length > 3);
});

test('achievement hints are short and unique', () => {
  assert.equal(new Set(HANDKERCHIEF_ACHIEVEMENTS.map((a) => a.id)).size, HANDKERCHIEF_ACHIEVEMENTS.length);
  for (const a of HANDKERCHIEF_ACHIEVEMENTS) assert.ok(a.hint.length < 40 && !a.hint.startsWith('You'), a.id);
});

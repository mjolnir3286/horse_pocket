import assert from 'node:assert/strict';
import { test } from 'node:test';
import { depthSort, screenOverlap, footprint, nextRotation, project, resolveView, rotateBox, unprojectDelta, type Box } from './iso.ts';
import { keepOnFloor, moveOnFloor, moveOnWall, newRoom, onFloor, presetTiles, PRESETS, setTile, wallsFor, findCustom, freeSpot } from './room.ts';
import { gridSnap, mirrorShape, simplify, smoothSegments, snapStroke, hitShape, type Pt } from './stroke.ts';
import { sanitizeData, sanitizeRoom, sanitizeShapes, type Item, type Pattern, type Prop, type Shape } from './data.ts';
import { exportCreation, deleteCreation, exportRoom, importCreation, importRoom, saveToCreations } from './share.ts';
import { PATTERNS, PROPS, resolvePiece } from './catalog.ts';
import { HANDKERCHIEF_ACHIEVEMENTS } from './achievements.ts';
import { blockScene, facing, fadeAt, FADE_MS, FIRST_BACKDROP, FLOOR_OUTLINE, spinAt, SPIN_MS, tapBackdrop } from './startBlock.ts';
import { blockFaces, blockTop, STARTERS, turnedBoxes } from './blocks.ts';
import { floorSpan, pieceFor, roomScene, type SceneEntry } from './scene.ts';
import { rugTrim, shapesBounds } from './stroke.ts';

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
  const sofaSpan = { x0: 0, y0: 0, x1: 2, y1: 1 };
  assert.deepEqual(moveOnFloor(tiles, item('c:sofa'), sofaSpan, 2.1, 3.1), item('c:sofa', { x: 2, y: 3 }));
  // Pushed past the far corner, the sofa stops flush with both edges.
  assert.deepEqual(moveOnFloor(tiles, item('c:sofa'), sofaSpan, 7, 7), item('c:sofa', { x: 4, y: 5 }));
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
});

test('the start wallpaper changes only on a tap, and fades to the next one', () => {
  assert.equal(fadeAt(FIRST_BACKDROP, 0), 1);
  assert.deepEqual([FIRST_BACKDROP.from, FIRST_BACKDROP.to], [0, 0]);
  const tapped = tapBackdrop(FIRST_BACKDROP, 1000, 3);
  assert.deepEqual([tapped.from, tapped.to], [0, 1]);
  assert.equal(fadeAt(tapped, 1000), 0);
  assert.equal(fadeAt(tapped, 1000 + FADE_MS / 2), 0.5);
  assert.equal(fadeAt(tapped, 1e9), 1);
  assert.equal(tapped.to, 1);
  assert.equal(tapBackdrop(tapBackdrop(tapped, 2000, 3), 3000, 3).to, 0);
});

test('the start block is one L floor and two walls, with only faces toward the viewer at every angle', () => {
  assert.equal(FLOOR_OUTLINE.length, 6);
  for (let angle = 0; angle < Math.PI * 2; angle += 0.05) {
    const faces = blockScene(angle);
    assert.ok(faces.every((f) => facing(f.normal, angle)));
    const top = faces.filter((f) => f.part === 'floorTop');
    assert.equal(top.length, 1);
    assert.equal(top[0].pts.length, 6);
    // A wall seen from inside is behind the floor, one seen from outside is in front.
    const at = faces.indexOf(top[0]);
    for (const [part, behind] of [['leftWall', Math.sin(angle) > 0], ['rightWall', Math.cos(angle) > 0]] as const) {
      faces.forEach((f, i) => f.part === part && assert.equal(i < at, behind, part + ' at ' + angle));
    }
  }
});

const place = (ref: string, x: number, y: number, extra: Partial<Item> = {}): Item => item(ref, { id: 'i-' + ref.slice(2) + x + y, x, y, ...extra });

/** Every pair that shares screen and is wholly separated must paint the far one first. */
function assertDepthOrder(entries: SceneEntry[]) {
  const far = (a: Box, b: Box) => a.x1 <= b.x0 + 1e-6 || a.y1 <= b.y0 + 1e-6 || a.z1 <= b.z0 + 1e-6;
  entries.forEach((later, j) => {
    for (const earlier of entries.slice(0, j)) {
      const a = later.box;
      const b = earlier.box;
      assert.ok(!(screenOverlap(a, b) && far(a, b) && !far(b, a)), JSON.stringify([earlier.box, later.box]));
    }
  });
}

test('a C-shaped room cuts low the walls that would hide floor, and paints walls and pieces far to near', () => {
  let tiles = presetTiles('square');
  for (const [x, y] of [[0, 2], [1, 2], [0, 3], [1, 3]]) tiles = setTile(tiles, x, y, false);
  const walls = wallsFor(tiles);
  assert.deepEqual(walls.lowLeft, [{ y: 2, x: 2 }, { y: 3, x: 2 }]);
  assert.deepEqual(walls.left.map((w) => w.y), [0, 1, 4, 5]);
  assert.ok(walls.right.every((w) => w.y === 0) && walls.lowRight.length === 0);
  const room = { ...newRoom('C'), tiles, items: [place('c:armchair', 2, 2), place('c:stool', 0, 1), place('c:dresser', 0, 4), place('c:clock', 0, 4.5, { wall: 'left', z: 1 })] };
  const { entries } = roomScene(room, []);
  assertDepthOrder(entries);
  assert.equal(entries.filter((e) => e.kind === 'wall').length, 12);
  const at = (test: (e: SceneEntry) => boolean) => entries.findIndex(test);
  const lowWall = at((e) => e.kind === 'wall' && e.wall === 'left' && e.x === 2 && e.y === 2);
  // The stool behind the low wall paints before it, the armchair in front of it after.
  assert.ok(at((e) => e.kind === 'item' && e.item.ref === 'c:stool') < lowWall);
  assert.ok(at((e) => e.kind === 'item' && e.item.ref === 'c:armchair') > lowWall);
  // No preset loses a wall.
  for (const p of PRESETS) assert.equal(wallsFor(presetTiles(p.id)).lowLeft.length, 0, p.id);
});

test('a sofa, bookshelf, coffee table, and a lamp on it paint in depth order', () => {
  const room = { ...newRoom('R'), items: [place('c:desk-lamp', 2.5, 2), place('c:coffee-table', 2, 2), place('c:bookshelf', 4, 0), place('c:sofa', 2, 0), place('c:armchair', 0, 2)] };
  const { entries } = roomScene(room, []);
  assertDepthOrder(entries);
  const order = entries.flatMap((e) => (e.kind === 'item' ? [e.item.ref] : []));
  assert.ok(order.indexOf('c:sofa') < order.indexOf('c:coffee-table'));
  assert.ok(order.indexOf('c:coffee-table') < order.indexOf('c:desk-lamp'));
  const lamp = entries.find((e) => e.kind === 'item' && e.item.ref === 'c:desk-lamp')!;
  assert.equal(lamp.box.z0, 0.48);
});

test('built-in solids never cut into each other, so every turn sorts cleanly', () => {
  const cuts = (a: Box, b: Box) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1e-6 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 1e-6 && Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) > 1e-6;
  for (const piece of PROPS) {
    const boxes = (piece.parts ?? []).flatMap((p) => (p.p === 'box' ? [{ x0: p.x, y0: p.y, z0: p.z, x1: p.x + p.w, y1: p.y + p.d, z1: p.z + p.h }] : []));
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => assert.ok(!cuts(a, b), piece.id + ' ' + JSON.stringify([a, b]))));
    for (let rot = 0; rot < 4; rot++) {
      const sorted = depthSort(boxes.map((b) => rotateBox(b, piece.w, piece.d, rot)), (b) => b);
      sorted.forEach((later, j) => {
        for (const earlier of sorted.slice(0, j)) {
          const farther = later.x1 <= earlier.x0 + 1e-6 || later.y1 <= earlier.y0 + 1e-6 || later.z1 <= earlier.z0 + 1e-6;
          assert.ok(!(farther && screenOverlap(later, earlier)), piece.id + ' rot ' + rot);
        }
      });
    }
  }
});

const table = STARTERS.find((s) => s.name === 'Table')!;
const built: Prop = { id: 'u-table', kind: 'prop', name: 'My table', category: 'furniture', placement: 'floor', w: table.w, d: table.d, h: 0.6, front: [], back: null, blocks: table.blocks };

test('a built piece is cleaned up, turns four ways, holds tabletop pieces, and travels in files', () => {
  assert.deepEqual(sanitizeData({ rooms: [], creations: [built] })!.creations, [built]);
  const wild = sanitizeData({ rooms: [], creations: [{ ...built, w: 1, d: 1, blocks: [{ x: 9, y: -4, z: 2.9, w: 9, d: 0, h: 1, color: 'red', extra: 1 }, null] }] })!.creations[0] as Prop;
  assert.deepEqual(wild.blocks, [{ x: 0, y: 0, z: 2, w: 1, d: 0.05, h: 1, color: '#a96f42' }]);
  assert.equal(wild.h, 3);
  const size = resolvePiece(built.id, () => built)!.size;
  assert.deepEqual([size.w, size.d, size.h, size.fourWay, size.top], [2, 1, 0.6, true, 0.6]);
  assert.equal(blockTop({ ...built, category: 'decor' }), undefined);
  for (let rot = 0; rot < 4; rot++) {
    const fp = footprint(built.w, built.d!, rot);
    const boxes = turnedBoxes(built.blocks!, built.w, built.d!, rot);
    assert.ok(boxes.every((b) => b.x0 >= -1e-9 && b.y0 >= -1e-9 && b.x1 <= fp.w + 1e-9 && b.y1 <= fp.d + 1e-9));
    assert.ok(blockFaces(boxes).length > 0);
  }
  const copy = importCreation(exportCreation(built))!;
  assert.deepEqual({ ...copy, id: built.id }, built);
  const room = importRoom(exportRoom({ ...newRoom('R'), items: [item(built.id)] }, [built]))!;
  assert.equal((room.custom[0] as Prop).blocks!.length, table.blocks.length);
});

test('blocks that cut into each other show only their outer faces', () => {
  const box = (x0: number, x1: number, color: string) => ({ x0, y0: 0, z0: 0, x1, y1: 1, z1: 1, color });
  const faces = blockFaces([box(0, 2, '#000000'), box(1, 3, '#ffffff')]);
  // Three cells in a row: each shows its front and top, and only the last one its end.
  assert.equal(faces.filter((f) => f.side === 'x').length, 1);
  assert.equal(faces.filter((f) => f.side === 'y').length, 3);
  assert.equal(faces.find((f) => f.side === 'x')!.color, '#ffffff');
  // A floor piece drawn in 0.1.0 still loads.
  assert.equal((sanitizeData({ rooms: [], creations: [chair] })!.creations[0] as Prop).front.length, 1);
});

test('rugs are see-through unless a background was picked', () => {
  const load = (p: object) => (sanitizeData({ rooms: [], creations: [p] })!.creations[0] as Pattern).bg;
  assert.equal(load({ ...rug, bg: null }), null);
  assert.equal(load({ ...rug, bg: '#f3e6cc' }), null);
  assert.equal(load({ ...rug, bg: '#f3e6cc', fill: true }), '#f3e6cc');
  assert.equal(load({ ...rug, bg: '#123456' }), '#123456');
  assert.equal(load({ ...rug, type: 'flooring', bg: '#f3e6cc' }), '#f3e6cc');
  assert.equal((importCreation(exportCreation({ ...rug, bg: null })) as Pattern).bg, null);
});

test('deleting a creation clears it from every room, Undo restores it, and files stay whole', () => {
  const floorPaper: Pattern = { id: 'u-floor', kind: 'pattern', type: 'flooring', name: 'My floor', bg: '#000000', shapes: [] };
  const library = [paper, floorPaper, built];
  const room = { ...customRoom(), wallL: paper.id, wallR: paper.id, floor: floorPaper.id, items: [item('c:sofa'), item(built.id), item('c:stool')], custom: [] };
  // A room left holding its own copy, as 0.1.0 did on delete.
  const holder = { ...newRoom('Holder'), id: 'r-holder', wallL: paper.id, custom: [paper] };
  const start = { rooms: [room, holder], creations: library };

  let gone = deleteCreation(start, paper.id);
  assert.deepEqual(gone.data.creations, [floorPaper, built]);
  for (const r of gone.data.rooms) {
    assert.equal(r.wallL, 'c:warm-cream');
    assert.ok(!r.custom.some((c) => c.id === paper.id));
  }
  assert.equal(gone.data.rooms[0].wallR, 'c:warm-cream');
  assert.ok(!exportRoom(gone.data.rooms[0], gone.data.creations).includes(paper.id));
  assert.ok(!exportRoom(importRoom(exportRoom(gone.data.rooms[1], gone.data.creations))!, []).includes('My paper'));
  assert.deepEqual(gone.restore(gone.data), start);

  for (const id of [floorPaper.id, built.id]) {
    gone = deleteCreation(start, id);
    const out = gone.data.rooms[0];
    assert.ok(!JSON.stringify(out).includes(id));
    const back = importRoom(exportRoom(out, gone.data.creations))!;
    assert.equal(back.items.length, out.items.length);
    assert.deepEqual(gone.restore(gone.data), start);
  }
  assert.equal(deleteCreation(start, built.id).data.rooms[0].items.length, 2);
  // Undo keeps what changed afterwards.
  gone = deleteCreation(start, paper.id);
  const repainted = { ...gone.data, rooms: gone.data.rooms.map((r, i) => (i ? r : { ...r, wallL: 'c:night-sky' })) };
  const undone = gone.restore(repainted);
  assert.equal(undone.rooms[0].wallL, 'c:night-sky');
  assert.equal(undone.rooms[0].wallR, paper.id);
  // An exported room that still uses a creation carries it.
  assert.equal(importRoom(exportRoom(undone.rooms[0], undone.creations))!.custom.length, 3);
});

test('achievement hints are short and unique', () => {
  assert.equal(new Set(HANDKERCHIEF_ACHIEVEMENTS.map((a) => a.id)).size, HANDKERCHIEF_ACHIEVEMENTS.length);
  for (const a of HANDKERCHIEF_ACHIEVEMENTS) assert.ok(a.hint.length < 40 && !a.hint.startsWith('You'), a.id);
});

const spanOf = (room: ReturnType<typeof newRoom>, i: Item, library: readonly (Pattern | Prop)[] = []) => floorSpan(i, pieceFor(room, library, i.ref)!);
const covered = (tiles: readonly string[], i: Item, span: { x0: number; y0: number; x1: number; y1: number }) =>
  onFloor(tiles, i.x + span.x0, i.y + span.y0, i.x + span.x1, i.y + span.y1);

test('floor pieces stay wholly on floor tiles when dragged, turned, or scaled up against walls and notches', () => {
  const square = presetTiles('square');
  const room = { ...newRoom('R'), tiles: square };
  for (const start of [item('c:sofa'), item('c:sofa', { rot: 1 }), item('c:armchair'), item('c:sofa', { scale: 1.25 }), item('c:bed', { rot: 3, scale: 1.25 })]) {
    const span = spanOf(room, start);
    for (const [x, y] of [[-3, -3], [start.x, -3], [-3, start.y], [12, 12], [12, start.y], [start.x, 12], [-3, 12], [12, -3]]) {
      const moved = moveOnFloor(square, start, span, x, y);
      assert.ok(covered(square, moved, span), JSON.stringify([start, x, y, moved]));
    }
  }
  // Pushed against the back walls, a piece stops flush with them.
  const sofa = item('c:sofa', { x: 3, y: 1 });
  assert.equal(moveOnFloor(square, sofa, spanOf(room, sofa), 3, -2).y, 0);
  const chair = item('c:armchair', { x: 1, y: 2 });
  assert.equal(moveOnFloor(square, chair, spanOf(room, chair), -2, 2).x, 0);
  const big = item('c:sofa', { x: 3, y: 1, scale: 1.25 });
  const bigUp = moveOnFloor(square, big, spanOf(room, big), 3, -2);
  assert.ok(Math.abs(bigUp.y + spanOf(room, big).y0) < 1e-9);

  // Turning or growing a piece against a wall slides it back in.
  const turned = keepOnFloor(square, item('c:sofa', { x: 5, y: 0, rot: 1 }), spanOf(room, item('c:sofa', { rot: 1 })));
  assert.ok(covered(square, turned, spanOf(room, turned)));
  const grown = item('c:sofa', { x: 4, y: 0, scale: 1.25 });
  const fixed = keepOnFloor(square, grown, spanOf(room, grown));
  assert.ok(covered(square, fixed, spanOf(room, grown)));
  assert.equal(fixed.x + spanOf(room, grown).x1, 6);

  // Notched rooms: nothing lands in the missing corner.
  const ell = presetTiles('lshape');
  const lroom = { ...newRoom('L'), tiles: ell };
  const inL = item('c:sofa', { x: 1, y: 1 });
  for (const [x, y] of [[5, 5], [4.5, 4.5], [6, 3.5], [3.5, 6]]) {
    const moved = moveOnFloor(ell, inL, spanOf(lroom, inL), x, y);
    assert.ok(covered(ell, moved, spanOf(lroom, inL)), JSON.stringify([x, y, moved]));
  }
  const stuck = item('c:bed', { x: 3, y: 3.5, rot: 1 });
  const freed = keepOnFloor(ell, stuck, spanOf(lroom, stuck));
  assert.ok(covered(ell, freed, spanOf(lroom, stuck)));

  // A saved room with a piece hanging past a wall shows it pulled back in.
  const saved = { ...newRoom('R'), items: [item('c:sofa', { x: 3, y: -0.25 }), item('c:armchair', { x: -0.25, y: 2 })] };
  for (const e of roomScene(saved, []).entries) {
    if (e.kind === 'item') assert.ok(e.box.x0 >= -1e-9 && e.box.y0 >= -1e-9 && e.box.x1 <= 6 + 1e-9 && e.box.y1 <= 6 + 1e-9, JSON.stringify(e.box));
  }
});

test('back walls always paint before pieces flush against them', () => {
  const cases: Item[][] = [
    [item('c:sofa', { x: 3, y: 0 })],
    [item('c:sofa', { x: 3.5, y: 0 })],
    [item('c:sofa', { x: 3, y: 0, rot: 1 })],
    [item('c:armchair', { x: 0, y: 2 })],
    [item('c:armchair', { x: 0, y: 0 })],
    [item('c:sofa', { x: 2, y: 0 }), item('c:armchair', { x: 0, y: 3 }), item('c:bookshelf', { x: 4, y: 0 })],
  ];
  for (const items of cases) {
    const { entries } = roomScene({ ...newRoom('R'), items }, []);
    assertDepthOrder(entries);
    entries.forEach((e, i) => {
      if (e.kind !== 'item') return;
      entries.forEach((w, j) => {
        if (w.kind !== 'wall') return;
        const inFront = w.wall === 'left' ? e.box.x0 >= w.x - 1e-6 : e.box.y0 >= w.y - 1e-6;
        if (inFront && screenOverlap(w.box, e.box)) assert.ok(j < i, `${e.item.ref} painted before ${w.wall} wall ${w.x},${w.y}`);
      });
    });
  }
});

test('see-through rugs trim to their drawing, and rugs with a background keep the whole canvas', () => {
  const small: Shape = { t: 'rect', pts: [40, 35, 60, 65], fill: '#c9503e', stroke: '#3f6f8f', w: 2 };
  const b = shapesBounds([small], 3);
  assert.deepEqual(b, { x: 36, y: 31, w: 28, h: 38 });
  const clear: Pattern = { id: 'u-clear', kind: 'pattern', type: 'rug', name: 'Small', bg: null, shapes: [small], rugShape: 'rect', w: 3, d: 2 };
  const trim = rugTrim(clear);
  assert.ok(Math.abs(trim.w - 0.28) < 1e-9 && Math.abs(trim.h - 0.38) < 1e-9);
  assert.deepEqual(rugTrim({ ...clear, bg: '#f3e6cc' }), { x: 0, y: 0, w: 1, h: 1 });
  assert.deepEqual(rugTrim({ ...clear, shapes: [] }), { x: 0, y: 0, w: 1, h: 1 });
  const room = { ...newRoom('R'), items: [item('u-clear', { x: 1, y: 1 })] };
  const { rugs } = roomScene(room, [clear]);
  const box = rugs[0].box;
  assert.ok(Math.abs(box.x1 - box.x0 - 3 * 0.28) < 1e-9 && Math.abs(box.y1 - box.y0 - 2 * 0.38) < 1e-9, JSON.stringify(box));
  // The drawing stays where it was on the canvas: centered in the 3 by 2 footprint.
  assert.ok(Math.abs((box.x0 + box.x1) / 2 - 2.5) < 1e-9 && Math.abs((box.y0 + box.y1) / 2 - 2) < 1e-9);
  const turned = roomScene({ ...room, items: [item('u-clear', { x: 1, y: 1, rot: 1 })] }, [clear]).rugs[0].box;
  assert.ok(Math.abs(turned.x1 - turned.x0 - 2 * 0.38) < 1e-9 && Math.abs(turned.y1 - turned.y0 - 3 * 0.28) < 1e-9, JSON.stringify(turned));
  const solid = roomScene(room, [{ ...clear, bg: '#f3e6cc' }]).rugs[0].box;
  assert.ok(Math.abs(solid.x1 - solid.x0 - 3) < 1e-9 && Math.abs(solid.y1 - solid.y0 - 2) < 1e-9);
  // A 0.1.0 rug saved with the automatic cream background loads see-through, so it trims too.
  const old = sanitizeData({ rooms: [], creations: [{ ...clear, bg: '#f3e6cc' }], settings: {} }).creations[0] as Pattern;
  assert.ok(rugTrim(old).w < 1);
});

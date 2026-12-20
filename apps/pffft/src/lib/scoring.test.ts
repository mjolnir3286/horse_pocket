import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NODE_SPACING, createBalloon, emptyScene, type Scene } from './balloon.ts';
import { LEVELS, capsulesFor, inWorld, levelById, strokeLength } from './levels.ts';
import { MAX_BONUS, bonusFor, rasterize, scoreChallenge, starsFor } from './scoring.ts';
import { MAX_LENGTH } from './balloon.ts';

/** Lays full balloons along a level's strokes, like a perfect build. */
function buildAlong(level: (typeof LEVELS)[number], balloons = level.par): Scene {
  const scene = emptyScene();
  const pts: { x: number; y: number }[] = [];
  for (const s of level.strokes) {
    for (let i = 0; i < s.length - 1; i++) {
      const len = Math.hypot(s[i + 1].x - s[i].x, s[i + 1].y - s[i].y);
      const steps = Math.max(1, Math.round(len / NODE_SPACING));
      for (let k = 0; k <= steps; k++) pts.push({ x: s[i].x + ((s[i + 1].x - s[i].x) * k) / steps, y: s[i].y + ((s[i + 1].y - s[i].y) * k) / steps });
    }
  }
  const per = Math.ceil(pts.length / balloons);
  for (let k = 0; k < balloons; k++) {
    const chunk = pts.slice(k * per, (k + 1) * per);
    if (chunk.length < 3) continue;
    const b = createBalloon('red', 1, chunk[0], { x: 1, y: 0 }, 'b' + k);
    b.nodes = chunk.map((p) => ({ x: p.x, y: p.y, px: p.x, py: p.y }));
    scene.balloons.push(b);
  }
  return scene;
}

test('there are 8 to 10 levels with unique ids, inside the play area, that par balloons can cover', () => {
  assert.ok(LEVELS.length >= 8 && LEVELS.length <= 10);
  assert.equal(new Set(LEVELS.map((l) => l.id)).size, LEVELS.length);
  for (const l of LEVELS) {
    assert.ok(inWorld(l), l.id);
    assert.ok(strokeLength(l) <= l.par * MAX_LENGTH, l.id + ' ' + strokeLength(l));
    assert.ok(capsulesFor(l).length > 0);
  }
  assert.equal(levelById('dog')?.name, 'Dog');
});

test('a build along the silhouette scores three stars and the full bonus', () => {
  for (const l of LEVELS) {
    const s = scoreChallenge(l, buildAlong(l));
    assert.ok(s.match > 0.85, l.id + ' ' + s.match);
    assert.equal(s.stars, 3);
    assert.equal(s.bonus, MAX_BONUS);
    assert.equal(s.score, Math.round(s.match * 1000) + MAX_BONUS);
  }
});

test('covering the whole screen does not score well', () => {
  const l = LEVELS[0];
  const scene = emptyScene();
  for (let y = 15; y < 600; y += 18) {
    const b = createBalloon('blue', 1, { x: 10, y }, { x: 1, y: 0 }, 'w' + y);
    b.nodes = b.nodes.map((n) => ({ ...n, x: Math.min(n.x * 1.35, 390), px: Math.min(n.x * 1.35, 390) }));
    scene.balloons.push(b);
  }
  const s = scoreChallenge(l, scene);
  assert.ok(s.coverage > 0.9, 'covers it: ' + s.coverage);
  assert.ok(s.accuracy < 0.1, 'but spills: ' + s.accuracy);
  assert.equal(s.stars, 0);
  assert.equal(s.bonus, 0);
});

test('an empty build scores zero', () => {
  const s = scoreChallenge(LEVELS[1], emptyScene());
  assert.deepEqual([s.match, s.score, s.stars, s.balloons], [0, 0, 0, 0]);
});

test('fewer balloons earn a bigger bonus', () => {
  const l = levelById('crown')!;
  const par = scoreChallenge(l, buildAlong(l, 2));
  const extra = scoreChallenge(l, buildAlong(l, 3));
  const many = scoreChallenge(l, buildAlong(l, 5));
  assert.equal(par.bonus, MAX_BONUS);
  assert.equal(extra.bonus, MAX_BONUS / 2);
  assert.equal(many.bonus, 0);
  assert.ok(par.score > many.score);
  assert.equal(bonusFor(1, 2, 0.9), MAX_BONUS);
  assert.equal(bonusFor(1, 1, 0.2), 0);
  assert.equal(bonusFor(0, 1, 0.9), 0);
});

test('stars follow the match', () => {
  assert.deepEqual([0.2, 0.6, 0.75, 0.9].map(starsFor), [0, 1, 2, 3]);
});

test('rasterize marks the cells inside a capsule', () => {
  const g = rasterize([{ ax: 100, ay: 100, bx: 200, by: 100, r: 10 }]);
  const filled = g.reduce((a, b) => a + b, 0);
  // About 100 x 20 plus round ends, in 5 x 5 cells.
  assert.ok(filled > 80 && filled < 110, String(filled));
});

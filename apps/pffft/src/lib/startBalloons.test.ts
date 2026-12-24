import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MIN_HIT_RADIUS, floaterSpot, hitFloater, hitRadius, respawnFloater, type Floater } from './startBalloons.ts';

const W = 390;
const H = 740;

const balloon = (over: Partial<Floater> = {}): Floater => ({ x: 0.5, y: 0.5, size: 24, color: 0, speed: 16, sway: 0, phase: 0, depth: 1, ...over });

test('floaterSpot matches the drifting motion: balloons rise and wrap around', () => {
  const b = balloon({ speed: 20 });
  const a = floaterSpot(b, 0, W, H);
  const later = floaterSpot(b, 1, W, H);
  assert.ok(Math.abs(a.y - later.y - 20) < 1e-6, 'rises 20px per second');
  assert.equal(a.r, 24);
  // Over a long time the balloon stays within the loop.
  for (let t = 0; t < 400; t += 7.3) {
    const s = floaterSpot(b, t, W, H);
    assert.ok(s.y >= -60 - 1e-6 && s.y <= H + 100 + 1e-6, 'y ' + s.y);
  }
});

test('a tap on a balloon, or just beside it, hits it; a tap far away hits nothing', () => {
  const b = balloon();
  const s = floaterSpot(b, 2, W, H);
  assert.equal(hitFloater([b], s.x, s.y, 2, W, H), 0);
  assert.equal(hitFloater([b], s.x + b.size + 6, s.y, 2, W, H), 0, 'generous touch radius');
  assert.equal(hitFloater([b], s.x, s.y + hitRadius(s.r) + 2, 2, W, H), -1);
  assert.equal(hitFloater([b], s.x + 150, s.y + 150, 2, W, H), -1);
  assert.equal(hitFloater([], s.x, s.y, 2, W, H), -1);
});

test('small balloons still get a touch-friendly hit radius', () => {
  const small = balloon({ size: 16, depth: 0.55 });
  const s = floaterSpot(small, 0, W, H);
  assert.ok(s.r < MIN_HIT_RADIUS);
  assert.equal(hitRadius(s.r), MIN_HIT_RADIUS);
  assert.equal(hitFloater([small], s.x + MIN_HIT_RADIUS - 1, s.y, 0, W, H), 0);
});

test('overlapping balloons: the nearest center wins, and the top-most one on a tie', () => {
  const lower = balloon({ x: 0.4 });
  const upper = balloon({ x: 0.45 });
  const a = floaterSpot(lower, 1, W, H);
  const c = floaterSpot(upper, 1, W, H);
  assert.ok(Math.abs(c.x - a.x) < hitRadius(a.r), 'they overlap');
  assert.equal(hitFloater([lower, upper], a.x + 2, a.y, 1, W, H), 0);
  assert.equal(hitFloater([lower, upper], c.x - 2, c.y, 1, W, H), 1);
  // Same balloon twice: the tap is equally near both, so the one drawn on top (later) is picked.
  assert.equal(hitFloater([balloon(), balloon()], a.x + (c.x - a.x) / 2, a.y, 1, W, H), 1);
});

test('a popped balloon respawns below the bottom edge and floats back up', () => {
  for (const t of [0, 3, 12.5, 97]) {
    for (const speed of [10, 17, 24]) {
      const b = balloon({ speed, size: 30, depth: 0.95 });
      respawnFloater(b, t, H, 0.3);
      const s = floaterSpot(b, t, W, H);
      assert.ok(s.y - s.r > H, 'fully below the bottom: ' + s.y);
      assert.ok(s.y < H + 100, 'inside the loop, not wrapped to the top: ' + s.y);
      assert.ok(Math.abs(b.x - 0.3) < 1e-9);
      // It rises into view within a reasonable time and is not hittable right after respawning.
      assert.equal(hitFloater([b], s.x, H - 4, t, W, H), -1);
      let seen = false;
      for (let dt = 0; dt < 30; dt += 0.25) {
        const p = floaterSpot(b, t + dt, W, H);
        if (p.y > 0 && p.y < H) seen = true;
      }
      assert.ok(seen, 'comes back into view');
    }
  }
});

test('respawn keeps the horizontal spot when none is given, and clamps a new one on screen', () => {
  const b = balloon({ x: 0.42 });
  respawnFloater(b, 1, H);
  assert.equal(b.x, 0.42);
  respawnFloater(b, 1, H, 0);
  assert.equal(b.x, 0.04);
  respawnFloater(b, 1, H, 1);
  assert.equal(b.x, 0.96);
});

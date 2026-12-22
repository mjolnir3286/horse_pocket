import assert from 'node:assert/strict';
import { test } from 'node:test';
import { layoutGraph } from './graph.ts';

test('layout is deterministic, inside the square, and spreads people apart', () => {
  const ids = Array.from({ length: 12 }, (_, i) => 'p' + i);
  const links = ids.slice(1).map((id) => ({ a: 'p0', b: id }));
  const one = layoutGraph(ids, links, 1000, 70);
  const two = layoutGraph(ids, links, 1000, 70);
  assert.deepEqual([...one], [...two]);
  for (const p of one.values()) {
    assert.ok(p.x >= 69 && p.x <= 931 && p.y >= 69 && p.y <= 931, JSON.stringify(p));
  }
  const pts = [...one.values()];
  let closest = Infinity;
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) closest = Math.min(closest, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y));
  assert.ok(closest > 40, 'closest pair ' + closest);
});

test('empty and single layouts', () => {
  assert.equal(layoutGraph([], []).size, 0);
  assert.deepEqual(layoutGraph(['a'], [], 1000).get('a'), { x: 500, y: 500 });
});

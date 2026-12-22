import assert from 'node:assert/strict';
import { test } from 'node:test';
import { graphModel, layoutGraph } from './graph.ts';
import { ME_ID, blankPerson, matchesTag, type Person } from './people.ts';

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

const NOW = new Date(2026, 11, 21);
const person = (id: string, extra: Partial<Person> = {}): Person => ({ ...blankPerson(id, NOW), first: id, last: 'X', ...extra });

test('Me sits in the exact middle, with a line to everyone labeled by their relationship to the user', () => {
  const people = [
    person('a', { relationshipToMe: 'Wife', tags: ['Family'], links: [{ personId: 'b', relation: 'Child' }] }),
    person('b', { relationshipToMe: 'Son', tags: ['Family'], links: [{ personId: 'a', relation: 'Parent' }] }),
    person('c', { tags: ['Work'] }),
  ];
  const model = graphModel(people, ME_ID);
  assert.deepEqual(model.ids, [ME_ID, 'a', 'b', 'c']);
  assert.deepEqual(
    model.lines.map((l) => l.kind + ':' + l.a + '-' + l.b + ':' + l.label),
    ['me:' + ME_ID + '-a:Wife', 'me:' + ME_ID + '-b:Son', 'me:' + ME_ID + '-c:', 'person:a-b:Child · Parent']
  );
  // A blank relationship is only a faint hub line.
  assert.ok(model.layoutEdges[2].weight! < model.layoutEdges[0].weight!);
  const pos = layoutGraph(model.ids, model.layoutEdges, 800, 70, 100, { anchor: ME_ID });
  assert.deepEqual(pos.get(ME_ID), { x: 400, y: 400 });
  for (const [id, p] of pos) {
    assert.ok(p.x >= 69 && p.x <= 731 && p.y >= 69 && p.y <= 731, id + JSON.stringify(p));
    if (id !== ME_ID) assert.ok(Math.hypot(p.x - 400, p.y - 400) >= 99, id + ' too close to Me');
  }
  assert.deepEqual([...pos], [...layoutGraph(model.ids, model.layoutEdges, 800, 70, 100, { anchor: ME_ID })]);
});

test('tag filters keep Me in the middle and drop lines to people who are filtered out', () => {
  const people = [
    person('a', { tags: ['Family'], links: [{ personId: 'c', relation: 'Friend' }] }),
    person('b', { tags: ['Family'] }),
    person('c', { tags: ['Work'], links: [{ personId: 'a', relation: 'Friend' }] }),
  ];
  const shown = people.filter((p) => matchesTag(p, 'Family'));
  const model = graphModel(shown, ME_ID);
  assert.deepEqual(model.ids, [ME_ID, 'a', 'b']);
  assert.equal(model.lines.filter((l) => l.kind === 'person').length, 0);
  assert.deepEqual(layoutGraph(model.ids, model.layoutEdges, 600, 60, 90, { anchor: ME_ID }).get(ME_ID), { x: 300, y: 300 });
  // Only Me: still centered.
  assert.deepEqual(layoutGraph([ME_ID], [], 600, 60, 90, { anchor: ME_ID }).get(ME_ID), { x: 300, y: 300 });
});

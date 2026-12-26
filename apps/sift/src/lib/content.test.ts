import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { foldText, parseReference, refExists, validateBible, verseText, type BibleText, type TranslationId } from './bible.ts';
import { DAILY_VERSES, dailyVerse } from './daily.ts';
import { EMBLEMS } from './emblems.ts';
import { FIGURES, childrenOf, figureById } from './figures.ts';
import { LINEAGE, laneRows } from './lineage.ts';
import { ERAS } from './timeline.ts';

const load = (id: TranslationId): BibleText =>
  validateBible(JSON.parse(readFileSync(new URL(`../../public/data/${id}.json`, import.meta.url), 'utf8')), id)!;
const bibles = [load('web'), load('kjv')];

/** Every reference must parse and exist in both translations. */
const checkRef = (where: string, text: string) => {
  const ref = parseReference(text);
  assert.ok(ref, `${where}: "${text}" doesn't parse`);
  for (const b of bibles) assert.ok(refExists(b, ref), `${where}: "${text}" isn't in ${b.id}`);
};

test('every figure reference exists, ids are unique, and parents are known', () => {
  const ids = new Set<string>();
  for (const f of FIGURES) {
    assert.ok(!ids.has(f.id), `duplicate id ${f.id}`);
    ids.add(f.id);
    assert.ok(f.refs.length > 0, f.id);
    for (const r of f.refs) checkRef(f.id, r);
  }
  for (const f of FIGURES) for (const p of f.parents ?? []) assert.ok(ids.has(p), `${f.id} parent ${p}`);
  assert.deepEqual(childrenOf('jesse').map((f) => f.id), ['david']);
});

test('every timeline event has a known emblem and references that exist', () => {
  assert.equal(ERAS.length, 8);
  const ids = new Set<string>();
  for (const era of ERAS) {
    assert.ok(era.emblem in EMBLEMS, era.id);
    assert.ok(era.events.length >= 4, era.id);
    for (const e of era.events) {
      assert.ok(!ids.has(e.id), `duplicate event ${e.id}`);
      ids.add(e.id);
      assert.ok(e.emblem in EMBLEMS, `${e.id} emblem ${e.emblem}`);
      for (const r of e.refs) checkRef(e.id, r);
    }
  }
});

test('lineage lanes use known people, and descent rows put children below parents', () => {
  for (const group of LINEAGE) {
    for (const lane of group.lanes) {
      for (const id of lane.ids) assert.ok(figureById(id), `${group.id}: ${id}`);
      const rows = laneRows(lane);
      assert.equal(rows.flat().length, lane.ids.length, group.id);
      if (lane.kind !== 'descent') continue;
      const rowOf = new Map(rows.flatMap((r, i) => r.map((f) => [f.id, i] as const)));
      for (const f of rows.flat()) {
        for (const p of f.parents ?? []) if (rowOf.has(p)) assert.ok(rowOf.get(p)! < rowOf.get(f.id)!, `${f.id} below ${p}`);
      }
    }
  }
  const adam = laneRows(LINEAGE[0].lanes[0]);
  assert.deepEqual(adam[0].map((f) => f.id), ['adam', 'eve']);
  assert.deepEqual(adam[adam.length - 1].map((f) => f.id), ['noah']);
});

test('each daily verse exists in both translations and its word is in the WEB text', () => {
  for (const d of DAILY_VERSES) {
    checkRef('daily', d.ref);
    assert.ok(figureById(d.figure), d.figure);
    const text = foldText(verseText(bibles[0], parseReference(d.ref)!));
    assert.ok(text.includes(d.check), `${d.ref}: "${d.check}" not in "${text}"`);
  }
});

test('daily verse references are unique and cover a leap year without repeating', () => {
  const refs = DAILY_VERSES.map((d) => d.ref);
  assert.equal(new Set(refs).size, refs.length);
  assert.ok(DAILY_VERSES.length >= 366, `only ${DAILY_VERSES.length} daily verses`);
  // 2028 is a leap year: 366 consecutive days from Jan 1 through Dec 31.
  const seen = new Set<string>();
  for (let i = 0; i < 366; i++) {
    seen.add(dailyVerse(new Date(Date.UTC(2028, 0, 1 + i)).toISOString().slice(0, 10)).ref);
  }
  assert.equal(seen.size, 366);
});

test('the daily pick depends only on the date and changes day to day', () => {
  assert.deepEqual(dailyVerse('2026-12-20'), dailyVerse('2026-12-20'));
  const week = ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26'].map((d) => dailyVerse(d).ref);
  assert.equal(new Set(week).size, 7);
  // Every verse comes up once before any repeats.
  const n = DAILY_VERSES.length;
  const seen = new Set<string>();
  for (let i = 0; i < n; i++) seen.add(dailyVerse(new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10)).ref);
  assert.equal(seen.size, new Set(DAILY_VERSES.map((d) => d.ref)).size);
});

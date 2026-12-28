import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as a from './actions.ts';
import { GENRE_IDS, type Genre } from './config.ts';
import { decodeSave, encodeSave } from './data.ts';
import { appRates } from './economy.ts';
import { catchUp, isViral, moveMarket, refreshMarket, tick } from './engine.ts';
import { foundStudio, newGame } from './state.ts';
import type { GameState } from './types.ts';

const HOUR = 3600_000;
const MIN = 60_000;
const T0 = new Date(2026, 0, 10, 8).getTime();
const emblem = { shape: 0, frame: 0, glyph: 0, color: 0, back: 9 };

/** A studio with one app of each genre, all equally hyped. */
function allGenres(): GameState {
  const s = newGame(T0);
  foundStudio(s, 'Test Labs', emblem, () => 0);
  s.tutorial = -1;
  s.hw.slots = 11;
  for (const genre of GENRE_IDS) {
    while (a.pressEnter(s, 0, T0));
    assert.ok(a.shipApp(s, { name: genre, genre, accent: 0, emblem }, T0, () => 0));
  }
  s.market.viral = { day: '2026-01-10', genre: 'tool', start: T0 + 100 * HOUR, end: T0 + 101 * HOUR };
  return s;
}

const seq = (values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length]!;
};

test('every genre earns the same and cools the same', () => {
  const s = allGenres();
  assert.equal(s.apps.length, 6);
  const rates = s.apps.map((app) => appRates(s, app, T0));
  for (const r of rates) {
    assert.ok(Math.abs(r.clicks - rates[0]!.clicks) < 1e-9);
    assert.ok(Math.abs(r.shares - rates[0]!.shares) < 1e-9);
  }
  // Security no longer swings over time.
  const later = s.apps.map((app) => appRates(s, app, T0 + 31_000));
  for (const r of later) assert.ok(Math.abs(r.clicks - rates[0]!.clicks) < 1e-9);
  for (const app of s.apps) app.hype = 1;
  tick(s, 7 * 3600, T0, { offline: true });
  for (const app of s.apps) assert.ok(Math.abs(app.hype - 0.5) < 1e-9, app.genre + ' ' + app.hype);
});

test('a small move returns to 1.0 after it expires, and fade follows it', () => {
  const s = allGenres();
  s.market.nextShift = T0;
  // check due, start a move, pick first free genre, size roll 2/3 (15%), up, duration roll 0.5 (20 min)
  moveMarket(s, T0 + 1, seq([0.1, 0, 2 / 3, 0.9, 0.5, 0.99]));
  assert.equal(s.market.moves.length, 1);
  const mv = s.market.moves[0]!;
  assert.ok(Math.abs(Math.abs(mv.factor - 1) - 0.15) < 1e-9, String(mv.factor));
  assert.ok(mv.until - (T0 + 1) >= 10 * MIN && mv.until - (T0 + 1) <= 30 * MIN);
  assert.equal(s.market.demand[mv.genre], mv.factor);
  for (const g of GENRE_IDS) if (g !== mv.genre) assert.equal(s.market.demand[g], 1);

  const moved = s.apps.find((x) => x.genre === mv.genre)!;
  const plain = s.apps.find((x) => x.genre !== mv.genre)!;
  moved.hype = 1;
  plain.hype = 1;
  tick(s, 3600, T0 + 2, { offline: true });
  const dropMoved = 1 - moved.hype;
  const dropPlain = 1 - plain.hype;
  // Up means slower fade, down means faster, by the same percentage.
  const ratio = Math.log(moved.hype) / Math.log(plain.hype);
  assert.ok(Math.abs(ratio - (2 - mv.factor)) < 1e-6, `${ratio} vs ${2 - mv.factor}`);
  assert.ok(mv.factor > 1 ? dropMoved < dropPlain : dropMoved > dropPlain);

  refreshMarket(s, mv.until + 1);
  assert.equal(s.market.moves.length, 0);
  assert.equal(s.market.demand[mv.genre], 1);
});

test('one viral hour per local day, shown as 2x with slow fade', () => {
  const s = allGenres();
  s.market.viral = { day: '', genre: 'tool', start: 0, end: 0 };
  refreshMarket(s, T0, () => 0.5);
  const v = { ...s.market.viral };
  assert.equal(v.day, '2026-01-10');
  assert.equal(v.end - v.start, HOUR);
  assert.ok(v.start >= T0 && v.start < new Date(2026, 0, 11).getTime());
  // Reloading keeps the same schedule.
  const loaded = decodeSave(encodeSave(s))!;
  refreshMarket(loaded, T0 + 5 * MIN, () => 0.1);
  assert.deepEqual(loaded.market.viral, v);

  const g = v.genre as Genre;
  refreshMarket(s, v.start + MIN);
  assert.ok(isViral(s, g, v.start + MIN));
  assert.equal(s.market.demand[g], 2);
  const app = s.apps.find((x) => x.genre === g)!;
  const other = s.apps.find((x) => x.genre !== g)!;
  assert.ok(Math.abs(appRates(s, app, v.start + MIN).clicks / appRates(s, other, v.start + MIN).clicks - 2) < 1e-9);
  app.hype = 1;
  other.hype = 1;
  tick(s, 3600, v.start + MIN, { offline: true });
  const ratio = Math.log(app.hype) / Math.log(other.hype);
  assert.ok(Math.abs(ratio - 0.1) < 1e-6, String(ratio));

  refreshMarket(s, v.end + 1);
  assert.equal(s.market.demand[g], 1);
  assert.deepEqual(s.market.viral, v, 'no second viral the same day');
  refreshMarket(s, new Date(2026, 0, 11, 0, 1).getTime(), () => 0.3);
  assert.equal(s.market.viral.day, '2026-01-11');
});

test('offline catch-up includes a viral hour that happened while away', () => {
  const make = () => {
    const s = allGenres();
    s.clicks = 0;
    s.tokens = 1e9;
    s.market.viral = { day: '2026-01-10', genre: 'arcade', start: T0 + HOUR, end: T0 + 2 * HOUR };
    s.lastSeen = T0;
    s.maxSeen = T0;
    return s;
  };
  const withViral = make();
  const without = make();
  without.market.viral = { day: '2026-01-10', genre: 'arcade', start: T0 + 50 * HOUR, end: T0 + 51 * HOUR };
  catchUp(withViral, T0 + 3 * HOUR);
  catchUp(without, T0 + 3 * HOUR);
  assert.ok(withViral.clicks > without.clicks * 1.05, `${withViral.clicks} vs ${without.clicks}`);
  const hv = withViral.apps.find((x) => x.genre === 'arcade')!.hype;
  const hw = without.apps.find((x) => x.genre === 'arcade')!.hype;
  assert.ok(hv > hw, `${hv} vs ${hw}`);
});

test('an old save with random-walk demand loads with every genre at 1.0', () => {
  const s = allGenres();
  const old = JSON.parse(JSON.stringify(s));
  delete old.market.moves;
  delete old.market.viral;
  old.market.demand = { tool: 0.75, personal: 1.5, educational: 1.2, creative: 0.9, security: 1.1, arcade: 1.4 };
  const json = JSON.stringify({ ...old, pipeline: 3 });
  let binary = '';
  for (const byte of new TextEncoder().encode(json)) binary += String.fromCharCode(byte);
  const body = btoa(binary);
  let h = 0x811c9dc5;
  for (const ch of 'vibeco:' + body) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193); }
  const loaded = decodeSave(`VC1.${body}.${(h >>> 0).toString(16).padStart(8, '0')}`);
  assert.ok(loaded);
  for (const g of GENRE_IDS) assert.equal(loaded.market.demand[g], 1);
  assert.deepEqual(loaded.market.moves, []);
  assert.equal(loaded.apps.length, 6);
});

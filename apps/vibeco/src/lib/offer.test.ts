import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as a from './actions.ts';
import { offerStars } from './economy.ts';
import { catchUp as catchUpSafe, tick } from './engine.ts';
import { foundStudio, newGame } from './state.ts';
import type { GameState } from './types.ts';

const T0 = new Date(2026, 0, 10, 12).getTime();
const HOUR = 3600_000;
const emblem = { shape: 0, frame: 0, glyph: 0, color: 0, back: 9 };

function studio(): GameState {
  const s = newGame(T0);
  foundStudio(s, 'Test Labs', emblem, () => 0);
  while (a.pressEnter(s, 0, T0));
  a.shipApp(s, { name: 'BitCalc', genre: 'tool', accent: 0, emblem }, T0, () => 0);
  s.tutorial = -1;
  return s;
}

/** All 12 slots filled, every app on the given edition. */
function full(edition: number): GameState {
  const s = studio();
  s.hw.slots = 11;
  for (let i = 2; i <= 12; i++) s.apps.push({ ...s.apps[0]!, id: 'app' + i, edition });
  s.apps[0]!.edition = edition;
  return s;
}

test('no offer with a huge run score until all 12 slots are filled and on BitSoft 98 or later', () => {
  const rich = (s: GameState) => {
    s.runClicks = 1e12;
    s.runShares = 1e12;
    tick(s, 1, T0, { offline: true });
    return s.prestige.offer;
  };
  const three = studio();
  three.hw.slots = 2;
  three.apps.push({ ...three.apps[0]!, id: 'app2', edition: 1 }, { ...three.apps[0]!, id: 'app3', edition: 1 });
  three.apps[0]!.edition = 1;
  assert.equal(rich(three), null, 'three apps on 98 is not enough');
  const eleven = full(1);
  eleven.apps.pop();
  assert.equal(rich(eleven), null, 'eleven apps is not enough');
  const oneOld = full(1);
  oneOld.apps[5]!.edition = 0;
  assert.equal(rich(oneOld), null, 'one app still on 88');
  const allNew = full(0);
  assert.equal(rich(allNew), null, 'all on 88');
});

test('an offer appears once all 12 apps are on BitSoft 98 or later, worth at least the base Stars', () => {
  const s = full(1);
  s.apps[3]!.edition = 3;
  s.runClicks = 10;
  tick(s, 1, T0, { offline: true });
  assert.equal(s.prestige.offer, 10);
  assert.equal(offerStars(s), 10, 'never below the base');
  s.runClicks = 360_000;
  assert.equal(offerStars(s), 20, 'still scales with run score');
});

test('a pending early offer is withdrawn without touching banked Stars', () => {
  const s = studio();
  s.prestige.offer = 15;
  s.prestige.stars = 7;
  s.prestige.lifetime = 15;
  s.prestige.perms.base = 2;
  tick(s, 1, T0, { offline: true });
  assert.equal(s.prestige.offer, null);
  assert.equal(s.prestige.stars, 7);
  assert.equal(s.prestige.lifetime, 15);
  assert.equal(s.prestige.perms.base, 2);
  const ok = full(1);
  ok.prestige.offer = 15;
  tick(ok, 1, T0, { offline: true });
  assert.equal(ok.prestige.offer, 15, 'a pending offer that meets the milestone stays');
});

test('after an accepted reset the same milestone gates the next run, and requests wait 2 to 48 hours', () => {
  const s = full(1);
  tick(s, 1, T0, { offline: true });
  assert.ok(s.prestige.offer);
  const next = a.acceptOffer(s, T0);
  next.studio = { name: 'Again', emblem, tagline: '' };
  next.runClicks = 1e12;
  tick(next, 1, T0, { offline: true });
  assert.equal(next.prestige.offer, null, 'fresh run has no apps');
  next.hw.slots = 11;
  next.apps = full(1).apps;
  tick(next, 1, T0, { offline: true });
  assert.ok(next.prestige.offer);
  assert.ok(next.prestige.offer! >= 30, 'round 1 base');

  a.declineOffer(next);
  assert.ok(a.requestOffer(next, T0, () => 0));
  assert.equal(next.prestige.requestAt, T0 + 2 * HOUR);
  tick(next, 1, T0 + 2 * HOUR - 1000, { offline: true });
  assert.equal(next.prestige.offer, null, 'never before 2 hours');
  const away = catchUpSafe(next, T0 + 2 * HOUR + 1000);
  void away;
  assert.ok(next.prestige.offer, 'arrives after the wait, also while away');

  const late = full(1);
  tick(late, 1, T0, { offline: true });
  a.declineOffer(late);
  a.requestOffer(late, T0, () => 0.999999);
  assert.ok(late.prestige.requestAt! <= T0 + 48 * HOUR && late.prestige.requestAt! > T0 + 47 * HOUR);
});


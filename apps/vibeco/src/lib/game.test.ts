import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as a from './actions.ts';
import { earnedIds } from './achievements.ts';
import { HW_DEFS, HW_KEYS, STAGE_TOTAL } from './config.ts';
import { decodeSave, encodeSave, sanitizeData } from './data.ts';
import { bucketTotal, hwCost, offlineCapHours, tankSize, totalRates } from './economy.ts';
import { chatEgg, isGibberish, isHorsePocket, realApp, sendChat } from './eggs.ts';
import { advance, catchUp, checkIn, moveMarket, tick } from './engine.ts';
import { foundStudio, newGame } from './state.ts';
import { advanceTutorial } from './tutorial.ts';
import type { GameState } from './types.ts';

const T0 = new Date(2026, 0, 10, 12).getTime();
const HOUR = 3600_000;
const emblem = { shape: 0, frame: 0, glyph: 0, color: 0, back: 9 };
const input = { name: 'BitCalc', genre: 'tool' as const, accent: 0, emblem };

function founded(): GameState {
  const s = newGame(T0);
  foundStudio(s, 'Test Labs', emblem, () => 0);
  return s;
}
/** A studio with its first app shipped and Byte on CI 1. */
function shipped(): GameState {
  const s = founded();
  while (a.pressEnter(s, 0));
  assert.ok(a.shipApp(s, input, T0, () => 0));
  s.tutorial = -1;
  assert.ok(a.toggleAssign(s, 0, 0));
  return s;
}

test('the first app is built by hand in under 120 presses, then Byte joins', () => {
  const s = founded();
  let taps = 0;
  while (a.pressEnter(s, 0)) taps++;
  assert.ok(taps > 40 && taps < 120, String(taps));
  assert.equal(s.newWork, STAGE_TOTAL);
  a.shipApp(s, input, T0);
  assert.equal(s.bots[0]?.name, 'Byte');
  assert.equal(s.unread, 1);
  assert.equal(s.newWork, 0);
  // One slot only, so CI 1 moves on to the app's next edition.
  assert.equal(s.cis[0]!.target, 'app1');
});

test('bots run automated stages only and burn Tokens as they go', () => {
  const s = shipped();
  tick(s, 100_000, T0, { offline: true, noIncome: true });
  assert.equal(Math.round(s.apps[0]!.work), 400, 'stops after Write Code (10 units x 40)');
  const tokens = s.tokens;
  tick(s, 60, T0, { offline: true, noIncome: true });
  assert.ok(s.tokens >= tokens, 'a paused bot burns nothing');
  s.clicks = 40;
  assert.ok(a.buyAutomation(s));
  tick(s, 60, T0, { offline: true });
  assert.ok(s.apps[0]!.work > 400);
});

test('progress stays on the app when CIs are retargeted, and CIs stack into one bucket', () => {
  const s = shipped();
  s.hw.slots = 1;
  s.shares = 1e6;
  assert.ok(a.buyHardware(s, 'parallel'));
  assert.ok(a.buyHardware(s, 'seats'));
  tick(s, 100, T0, { offline: true });
  const kept = s.apps[0]!.work;
  assert.ok(kept > 0);
  assert.ok(a.retarget(s, 0, 'new'));
  tick(s, 10, T0, { offline: true });
  assert.equal(s.apps[0]!.work, kept);
  assert.ok(s.newWork > 0);
  assert.ok(a.retarget(s, 0, 'app1'));
  assert.ok(a.retarget(s, 1, 'app1'));
  assert.ok(a.toggleAssign(s, 1, 1));
  const before = s.apps[0]!.work;
  tick(s, 10, T0, { offline: true });
  assert.ok(Math.abs(s.apps[0]!.work - before - 2 * 0.5 * 0.7 * 10) < 0.01, 'two CIs, two bots, one bucket');
});

test('an edition update needs a full bucket', () => {
  const s = shipped();
  assert.equal(a.updateApp(s, 'app1'), false);
  s.apps[0]!.work = bucketTotal(s, 'app1');
  assert.ok(a.updateApp(s, 'app1'));
  assert.equal(s.apps[0]!.edition, 1);
  assert.equal(s.apps[0]!.work, 0);
  assert.equal(s.unlocks.maxEdition, 1);
});

test('catch-up is capped at 12h, or 24h with the upgrade', () => {
  const s = shipped();
  const short = structuredClone(s);
  const twelve = catchUp(s, T0 + 48 * HOUR)!;
  assert.equal(twelve.capped, true);
  const exact = catchUp(short, T0 + 12 * HOUR)!;
  assert.ok(Math.abs(twelve.clicks - exact.clicks) / exact.clicks < 0.01);
  const longer = shipped();
  longer.prestige.perms.offline = 4;
  assert.equal(offlineCapHours(longer), 24);
  assert.ok(catchUp(longer, T0 + 48 * HOUR)!.clicks > twelve.clicks);
});

test('offline bots stop when the Token tank empties', () => {
  const s = shipped();
  s.automation = 8;
  s.tokens = 20;
  const summary = catchUp(s, T0 + 6 * HOUR)!;
  assert.equal(summary.outOfTokens, true);
  // 20 tokens plus a few minutes of regen at 0.2 a second, at 0.35 work a second.
  assert.ok(s.apps[0]!.work < 80, String(s.apps[0]!.work));
  assert.ok(s.tokens > 100, 'the tank refills afterwards');
  assert.ok(s.tokens <= tankSize(s));
});

test('a clock set backwards earns nothing, even after setting it forward and back', () => {
  const s = shipped();
  advance(s, T0 + 5 * HOUR);
  const clicks = s.clicks;
  assert.equal(advance(s, T0), null);
  assert.equal(s.clicks, clicks);
  advance(s, T0 + 5 * HOUR);
  assert.equal(s.clicks, clicks, 'time already counted is not counted again');
  advance(s, T0 + 6 * HOUR);
  assert.ok(s.clicks > clicks);
});

test('check-in pays once a day, cycles over seven days and ignores a clock set back', () => {
  const s = shipped();
  s.tokens = 0;
  assert.equal(checkIn(s, T0), 100);
  assert.equal(checkIn(s, T0 + HOUR), 0);
  assert.equal(checkIn(s, T0 - 48 * HOUR), 0);
  assert.equal(checkIn(s, T0 + 96 * HOUR), 150, 'a missed day does not reset the streak');
  s.checkin.streak = 7;
  s.tokens = 0;
  assert.equal(checkIn(s, T0 + 120 * HOUR), 100);
});

test('cash-in prices climb through the day and reset the next', () => {
  const s = shipped();
  s.tokens = 0;
  s.clicks = 1000;
  assert.ok(a.cashIn(s, 'clicks', T0));
  assert.ok(a.cashIn(s, 'clicks', T0));
  assert.equal(Math.round(1000 - s.clicks), 80 + 92);
  const left = s.clicks;
  assert.ok(a.cashIn(s, 'clicks', T0 + 24 * HOUR));
  assert.equal(left - s.clicks, 80);
});

test('the Token Value blip only opens for someone there to see it', () => {
  const s = shipped();
  moveMarket(s, T0, () => 0);
  const due = s.market.blipAt;
  assert.ok(due >= T0 + 8 * HOUR);
  moveMarket(s, due + HOUR, () => 0);
  assert.ok(s.market.blipUntil <= due + HOUR, 'missed');
  const again = s.market.blipAt;
  moveMarket(s, again + 1000, () => 0.5);
  assert.ok(s.market.blipUntil > again && s.market.blipValue > 1);
  for (const d of Object.values(s.market.demand)) assert.ok(d >= 0.75 && d <= 1.5);
});

test('every hardware upgrade stops at its global cap', () => {
  const s = shipped();
  s.shares = 1e15;
  for (const key of HW_KEYS) {
    while (a.buyHardware(s, key));
    assert.equal(s.hw[key], HW_DEFS[key].max, key);
    assert.equal(hwCost(s, key), null);
  }
  assert.equal(s.cis.length, 4);
  assert.equal(s.bots.length, 8);
  // Cooling slows by half at most and never stops.
  const hype = s.apps[0]!.hype;
  tick(s, 3600, T0, { offline: true });
  assert.ok(s.apps[0]!.hype < hype);
});

test('Node Links cap how many bots share a CI', () => {
  const s = shipped();
  s.shares = 1e9;
  a.buyHardware(s, 'seats');
  a.buyHardware(s, 'seats');
  assert.ok(a.toggleAssign(s, 1, 0), 'a single-bot CI swaps');
  assert.equal(s.bots[0]!.ci, null);
  a.buyHardware(s, 'nodes');
  assert.ok(a.toggleAssign(s, 0, 0));
  assert.equal(a.toggleAssign(s, 2, 0), false);
});

test('retraining costs Tokens and pauses the bot, also while away', () => {
  const s = shipped();
  s.clicks = s.shares = 1000;
  assert.ok(a.trainSkill(s, 0, 'front'));
  assert.equal(a.trainSkill(s, 0, 'build'), false);
  assert.ok(a.retrain(s, 0, 'build', T0));
  assert.equal(s.tokens, 200);
  tick(s, 60, T0, { offline: true });
  assert.equal(s.apps[0]!.work, 0);
  catchUp(s, T0 + 4 * HOUR);
  assert.ok(s.apps[0]!.work > 0);
});

test('bugs earn one free boost', () => {
  const s = shipped();
  assert.equal(a.squashBug(s, 'app1', 0), false);
  assert.equal(a.squashBug(s, 'app1', 0), false);
  a.squashBug(s, 'app1', 1);
  assert.equal(a.squashBug(s, 'app1', 2), true);
  s.clicks = s.shares = 0;
  const before = totalRates(s, T0).clicks;
  assert.ok(a.boostApp(s, 'app1', T0));
  assert.equal(totalRates(s, T0).clicks, before * 2);
  assert.equal(a.boostApp(s, 'app1', T0), false);
});

test('Easter eggs trigger from chat and names', () => {
  assert.equal(chatEgg('Roll a die'), 'die');
  assert.equal(chatEgg('Horse Pocket!'), 'neigh');
  assert.equal(chatEgg('sudo make me a sandwich'), 'sudo');
  assert.equal(chatEgg('qwrtpsdf'), 'encrypted');
  assert.equal(chatEgg('nice work on the build'), null);
  assert.equal(isGibberish('strengths and rhythms'), false);
  assert.equal(isGibberish('42'), false);
  assert.equal(realApp('Pffft!'), 'pffft');
  assert.equal(realApp('constructor'), null);
  assert.ok(isHorsePocket('horse  pocket'));
  const s = shipped();
  assert.equal(sendChat(s, 'roll a die', T0, () => 0.5), 'die');
  assert.match(s.chat.at(-1)!.text, /🎲 [1-6]/);
  assert.equal(sendChat(s, 'roll a die', T0, () => 0.5), null, 'only found once');
  sendChat(s, 'Horse Pocket', T0, () => 0);
  assert.equal(s.chat.at(-1)!.text, 'Neigh!');
});

test('the save round-trips and rejects tampering', () => {
  const s = shipped();
  s.studio!.name = 'Ünïcode 🐴';
  const blob = encodeSave(s);
  assert.deepEqual(decodeSave(blob), JSON.parse(JSON.stringify(s)));
  assert.deepEqual(sanitizeData({ save: blob })?.apps, s.apps);
  assert.equal(decodeSave(blob.slice(0, 20) + (blob[20] === 'A' ? 'B' : 'A') + blob.slice(21)), null);
  assert.equal(decodeSave('VC1.e30.00000000'), null);
  assert.equal(sanitizeData(null), null);
});

test('loading clamps values the game would never allow', () => {
  const s = shipped();
  s.hw.stars = 9999;
  s.hw.seats = 9999;
  s.tokens = -5;
  s.clicks = Number.NaN;
  s.apps = [...s.apps, ...s.apps];
  s.prestige.stars = 500;
  const loaded = decodeSave(encodeSave(s))!;
  assert.equal(loaded.hw.stars, HW_DEFS.stars.max);
  assert.equal(loaded.hw.seats, HW_DEFS.seats.max);
  assert.equal(loaded.tokens, 0);
  assert.equal(loaded.clicks, 0);
  assert.equal(loaded.apps.length, 1);
  assert.equal(loaded.prestige.stars, 0);
});

test('Acquisition: offer, decline, request, and a reset that keeps what it should', () => {
  const s = shipped();
  s.hw.slots = 2;
  s.apps.push({ ...s.apps[0]!, id: 'app2' }, { ...s.apps[0]!, id: 'app3' });
  s.runClicks = 100_000;
  tick(s, 1, T0, { offline: true });
  assert.ok(s.prestige.offer);
  a.declineOffer(s);
  tick(s, 1, T0, { offline: true });
  assert.equal(s.prestige.offer, null);
  assert.ok(a.requestOffer(s, T0, () => 0));
  tick(s, 1, T0 + 29 * 60_000, { offline: true });
  assert.equal(s.prestige.offer, null);
  tick(s, 1, T0 + 31 * 60_000, { offline: true });
  assert.ok(s.prestige.offer);
  a.findEgg(s, 'die');
  s.unlocks.maxEdition = 2;
  s.unlocks.crt = 'amber';
  s.prestige.perms.base = 1;
  const next = a.acceptOffer(s, T0);
  assert.equal(next.apps.length, 0);
  assert.equal(next.studio, null);
  assert.equal(next.hw.slots, 0);
  assert.ok(next.prestige.stars > 0 && next.prestige.round === 1);
  assert.equal(next.prestige.perms.base, 1);
  assert.deepEqual(next.unlocks, s.unlocks);
  assert.ok(a.buyPerm(next, 'ceiling'));
  // Achievements live in their own store; the reset state never asks to remove one.
  assert.ok(earnedIds(next).includes('acquired'));
});

test('the tutorial follows what the player has done', () => {
  const s = founded();
  const ui = { tab: 'portal', upgradeTab: 'hardware', selectedBot: null as number | null };
  advanceTutorial(s, ui);
  assert.equal(s.tutorial, 0);
  advanceTutorial(s, { ...ui, tab: 'terminal' });
  assert.equal(s.tutorial, 1);
  while (a.pressEnter(s, 0));
  advanceTutorial(s, ui);
  assert.equal(s.tutorial, 2);
  a.shipApp(s, input, T0);
  advanceTutorial(s, ui);
  assert.equal(s.tutorial, 3);
  s.tutorial = 4;
  a.toggleAssign(s, 0, 0);
  advanceTutorial(s, ui);
  assert.equal(s.tutorial, 7);
  s.clicks = 40;
  a.buyAutomation(s);
  advanceTutorial(s, ui);
  assert.equal(s.tutorial, -1);
});

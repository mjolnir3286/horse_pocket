import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as a from './actions.ts';
import { emptyBars, feed, fillRates, fullBars, isComplete, overall, stageCaps, unitsToFinish } from './cascade.ts';
import { devEnabled, devOffer, devShip, devWarp } from './dev.ts';
import { earnedIds } from './achievements.ts';
import { HW_DEFS, HW_KEYS, STAGE_BAR_MAX, STAGES, TAP_WORK } from './config.ts';
import { decodeSave, encodeSave, sanitizeData } from './data.ts';
import { boostLength, bucketCaps, bucketCycles, bucketDone, bucketFraction, coolingMultiplier, crewInput, hwCost, offlineCapHours, stageCost, stageGains, tankSize, tokenValue, totalRates } from './economy.ts';
import { chatEgg, isGibberish, isHorsePocket, realApp, sendChat } from './eggs.ts';
import { advance, botStatus, catchUp, checkIn, moveMarket, tick } from './engine.ts';
import { foundStudio, newGame } from './state.ts';
import { advanceTutorial } from './tutorial.ts';
import type { GameState } from './types.ts';

const T0 = new Date(2026, 0, 10, 12).getTime();
const HOUR = 3600_000;
const emblem = { shape: 0, frame: 0, glyph: 0, color: 0, back: 9 };
const input = { name: 'BitCalc', genre: 'tool' as const, accent: 0, emblem };
const near = (actual: number, expected: number, message?: string) => assert.ok(Math.abs(actual - expected) < 1e-6, message ?? `${actual} != ${expected}`);
const fill = (s: GameState, id: string) => { const app = s.apps.find((x) => x.id === id)!; app.bars = fullBars(); app.cycles = bucketCycles(s, id); };

function founded(): GameState {
  const s = newGame(T0);
  foundStudio(s, 'Test Labs', emblem, () => 0);
  return s;
}
/** A studio with its first app shipped and Byte on CI 1. */
function shipped(): GameState {
  const s = founded();
  while (a.pressEnter(s, 0, T0));
  assert.ok(a.shipApp(s, input, T0, () => 0));
  s.tutorial = -1;
  assert.ok(a.toggleAssign(s, 0, 0));
  return s;
}

test('the first app takes ~1 minute of ENTER outside the tutorial, filling all eight bars, then Byte joins', () => {
  const s = founded();
  s.tutorial = -1; // Outside the tutorial: 1 cycle at starting weights (Debug 0.35 -> 286 taps).
  const moved = new Set<number>();
  let taps = 0;
  while (a.pressEnter(s, 0, T0)) {
    taps++;
    s.newBars.forEach((v, i) => v > 0 && moved.add(i));
  }
  assert.equal(TAP_WORK, 1);
  assert.equal(taps, Math.ceil(STAGE_BAR_MAX / 0.35));
  assert.equal(moved.size, STAGES.length);
  assert.equal(s.newCycles, 1);
  assert.deepEqual(s.newBars, fullBars());
  a.shipApp(s, input, T0);
  assert.equal(s.bots[0]?.name, 'Byte');
  assert.equal(s.unread, 1);
  assert.deepEqual(s.newBars, emptyBars());
  assert.equal(s.newCycles, 0);
  // One slot only, so CI 1 moves on to the app's next edition.
  assert.equal(s.cis[0]!.target, 'app1');
});

test('all eight stage bars run from 0 to 100', () => {
  const caps = stageCaps();
  assert.equal(caps.length, STAGES.length);
  assert.ok(caps.every((c) => c === STAGE_BAR_MAX));
});

test('parallel stages fill together, clamp at 100, and complete a cycle when all 8 hit 100', () => {
  const gains = [1, 0.7, 0.9, 0.6, 0.9, 0.45, 0.35, 0.55];
  const bars = emptyBars();
  const r1 = feed(bars, 0, 2, gains, 100);
  assert.equal(r1.used, 100);
  assert.equal(r1.cycles, 0);
  assert.equal(bars[0], 100);
  assert.ok(bars[6]! < 100);
  assert.equal(isComplete(r1.cycles, 2), false);
  // Remaining units for cycle 1 + full cycle 2
  const rem = unitsToFinish(bars, r1.cycles, 2, gains);
  const r2 = feed(bars, r1.cycles, 2, gains, rem + 50);
  near(r2.used, rem);
  assert.equal(r2.cycles, 2);
  assert.equal(isComplete(r2.cycles, 2), true);
  assert.deepEqual(bars, fullBars());
  near(overall(bars, r2.cycles, 2), 1);
});

test('one big pour and many small ones land in the same place', () => {
  const gains = [1.3, 1.1, 1, 1.7, 1, 1.2, 0.5, 1.05];
  const whole = emptyBars();
  const bits = emptyBars();
  const rw = feed(whole, 0, 10, gains, 500);
  let cb = 0;
  for (let i = 0; i < 5000; i++) cb = feed(bits, cb, 10, gains, 0.1).cycles;
  assert.equal(cb, rw.cycles);
  whole.forEach((v, i) => near(bits[i]!, v, 'bar ' + i));
});

test('a build stops at full and reports only the work it used', () => {
  const gains = [1, 0.8, 0.9, 0.6, 0.9, 0.5, 0.4, 0.6];
  const need = unitsToFinish(emptyBars(), 0, 3, gains);
  const bars = emptyBars();
  const r1 = feed(bars, 0, 3, gains, need * 0.999);
  assert.equal(isComplete(r1.cycles, 3), false);
  const r2 = feed(bars, r1.cycles, 3, gains, 1e9);
  near(r2.used, need * 0.001);
  assert.equal(r2.cycles, 3);
  assert.deepEqual(bars, fullBars());
  assert.equal(feed(bars, r2.cycles, 3, gains, 5).used, 0);
});

test('stage upgrades raise each stage weight toward 1.00, and AGENTS.md adds to crew output', () => {
  const s = shipped();
  s.stageLevels = [1, 40, 40, 40, 40, 40, 40, 40];
  // 40 * 0.0025 = +0.10 weight per stage, capped at 1.00
  stageGains(s, s.bots).forEach((g, i) => near(g, Math.min(1, STAGES[i]!.weight + s.stageLevels[i]! * 0.0025)));
  s.clicks = s.shares = 1e6;
  s.hw.nodes = 1;
  s.hw.seats = 1;
  s.bots.push({ name: 'Pip', tier: 0, ci: 0, skill: 'build', skillLevel: 2, retrainUntil: 0 });
  // AGENTS.md raises what a stacked crew types.
  const before = crewInput(s, s.bots);
  s.agents = 5;
  assert.ok(crewInput(s, s.bots) > before);
});

test('a high-rate crew fills many cycles in one tick', () => {
  const s = shipped();
  s.bots[0]!.tier = 3;
  s.hw.clock = 100;
  s.hw.tokenLimit = 60;
  s.tokens = 9000;
  const total = bucketCycles(s, 'app1');
  const gains = stageGains(s, s.bots);
  assert.ok(fillRates(crewInput(s, s.bots), gains)[0]! > 0);
  const expected = emptyBars();
  const exp = feed(expected, 0, total, gains, crewInput(s, s.bots) * 60);
  tick(s, 60, T0, { offline: true, noIncome: true });
  assert.equal(s.apps[0]!.cycles, exp.cycles);
  assert.ok(exp.cycles >= 1, 'filled at least one cycle in 60s');
  s.apps[0]!.bars.forEach((v, i) => near(v, expected[i]!, 'bar ' + i));
});

test('bots drive the whole pipeline without any unlock, burning Tokens, and never pause', () => {
  const s = shipped();
  s.tokens = 400;
  tick(s, 600, T0, { offline: true, noIncome: true });
  assert.ok(s.apps[0]!.bars.slice(1).some((v) => v > 0), 'work rippled past Write Code');
  assert.ok(s.tokens < 400);
  assert.equal(botStatus(s, 0, T0).label, 'Working');
  s.hw.clock = s.hw.cache = s.hw.bus = s.hw.api = 100;
  s.bots[0]!.tier = 3;
  s.tokens = 1e5;
  tick(s, 100_000, T0, { offline: true, noIncome: true });
  assert.ok(bucketDone(s, 'app1'));
  assert.equal(botStatus(s, 0, T0).label, 'Done');
  const tokens = s.tokens;
  tick(s, 60, T0, { offline: true, noIncome: true });
  assert.ok(s.tokens >= tokens, 'a finished build burns nothing');
});

test('progress stays on the app when CIs are retargeted, and CIs stack into one bucket', () => {
  const s = shipped();
  s.hw.slots = 1;
  s.shares = 1e6;
  assert.ok(a.buyHardware(s, 'parallel'));
  assert.ok(a.buyHardware(s, 'seats'));
  tick(s, 100, T0, { offline: true });
  const kept = [...s.apps[0]!.bars];
  assert.ok(bucketFraction(s, 'app1') > 0);
  assert.ok(a.retarget(s, 0, 'new'));
  tick(s, 10, T0, { offline: true });
  assert.deepEqual(s.apps[0]!.bars, kept);
  assert.ok(bucketFraction(s, 'new') > 0);
  assert.ok(a.retarget(s, 0, 'app1'));
  assert.ok(a.retarget(s, 1, 'app1'));
  assert.ok(a.toggleAssign(s, 1, 1));
  const total = bucketCycles(s, 'app1');
  const gains = stageGains(s, [s.bots[0]!]);
  const expected = [...s.apps[0]!.bars];
  let expCycles = s.apps[0]!.cycles;
  // Two Free bots, 10 seconds each: 4 work per second per bot.
  expCycles = feed(expected, expCycles, total, gains, 40).cycles;
  expCycles = feed(expected, expCycles, total, gains, 40).cycles;
  tick(s, 10, T0, { offline: true });
  assert.equal(s.apps[0]!.cycles, expCycles);
  s.apps[0]!.bars.forEach((v, i) => near(v, expected[i]!, 'two CIs, two bots, one bucket'));
});

test('an edition update needs a full bucket', () => {
  const s = shipped();
  assert.equal(a.updateApp(s, 'app1'), false);
  fill(s, 'app1');
  assert.ok(a.updateApp(s, 'app1'));
  assert.equal(s.apps[0]!.edition, 1);
  assert.deepEqual(s.apps[0]!.bars, emptyBars());
  assert.equal(s.unlocks.maxEdition, 1);
});

test('catch-up is capped at 12h, or 24h with the upgrade', () => {
  const s = shipped();
  // Keep the daily viral hour out of this comparison; it is random and tested separately.
  s.market.viral = { day: '2026-01-20', genre: 'tool', start: 0, end: 0 };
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
  s.tokens = 20;
  const summary = catchUp(s, T0 + 6 * HOUR)!;
  assert.equal(summary.outOfTokens, true);
  // 20 tokens plus a few minutes of regen at 0.2 a second, at 1.4 work a second.
  assert.ok(bucketFraction(s, 'app1') < 0.03, String(bucketFraction(s, 'app1')));
  assert.equal(s.tokens, 0, 'no trickle refills the tank between daily resets');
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
  assert.equal(Math.round(1000 - s.clicks), 240 + 276);
  const left = s.clicks;
  assert.ok(a.cashIn(s, 'clicks', T0 + 24 * HOUR));
  assert.equal(left - s.clicks, 240);
});

test('the Token Value blip only opens for someone there to see it', () => {
  const s = shipped();
  moveMarket(s, T0, () => 0);
  const due = s.market.blipAt;
  assert.equal(due, T0 + 6 * 60_000);
  moveMarket(s, due + HOUR, () => 0);
  assert.ok(s.market.blipUntil <= due + HOUR, 'missed');
  const again = s.market.blipAt;
  moveMarket(s, again + 1000, () => 0.5);
  assert.equal(s.market.blipUntil, again + 1000 + 67_500);
  assert.equal(tokenValue(s, again + 2000), 1.38);
  assert.equal(tokenValue(s, again + 100_000), 1);
  for (const d of Object.values(s.market.demand)) assert.ok(d >= 0.75 && d <= 1.5);
});

test('a blip scheduled hours out by an older save is brought closer', () => {
  const s = shipped();
  s.market.blipAt = T0 + 10 * HOUR;
  moveMarket(s, T0, () => 0);
  assert.equal(s.market.blipAt, T0 + 6 * 60_000);
});

test('three bots and three app slots are out of reach in the first fifteen minutes', () => {
  // A generous case: the best Share app from the first second, and as much again from a second one.
  const s = founded();
  while (a.pressEnter(s, 0, T0));
  assert.ok(a.shipApp(s, { ...input, genre: 'arcade' }, T0, () => 0));
  const shares = s.shares + totalRates(s, T0).shares * 900 * 2;
  const cost = (key: 'slots' | 'seats', steps: number) => Array.from({ length: steps }, (_, i) => hwCost(s, key, i)!).reduce((x, y) => x + y, 0);
  assert.ok(shares < cost('slots', 2), 'third app slot: ' + shares);
  assert.ok(shares < cost('seats', 2), 'third bot: ' + shares);
  assert.ok(shares > cost('slots', 1), 'but a second app is within reach');
});

test('Clicks buy a first pipeline upgrade at once and keep buying', () => {
  const s = shipped();
  assert.ok(s.clicks >= stageCost(0, 0) * 10);
  assert.ok(totalRates(s, T0).clicks > stageCost(0, 10) / 5);
  assert.ok(totalRates(s, T0).clicks > 9 * totalRates(s, T0).shares);
});

test('every hardware upgrade stops at its global cap', () => {
  const s = shipped();
  s.stageLevels = [130, 130, 130, 130, 130, 130, 130, 130];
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
  assert.ok(a.buyHardware(s, 'parallel'));
  assert.ok(a.buyHardware(s, 'seats'));
  assert.ok(a.toggleAssign(s, 1, 0), 'a single-bot CI swaps');
  assert.equal(s.bots[0]!.ci, null);
  assert.ok(a.buyHardware(s, 'nodes'));
  assert.ok(a.buyHardware(s, 'seats'));
  assert.ok(a.toggleAssign(s, 0, 0));
  assert.equal(a.toggleAssign(s, 2, 0), false);
});

test('retraining costs Tokens and pauses the bot, also while away', () => {
  const s = shipped();
  s.stageLevels = [60, 60, 60, 60, 60, 60, 60, 60];
  s.clicks = s.shares = 1000;
  assert.ok(a.trainSkill(s, 0, 'front'));
  assert.equal(a.trainSkill(s, 0, 'build'), false);
  assert.ok(a.retrain(s, 0, 'build', T0));
  assert.equal(s.tokens, 350); // 400 - 50
  tick(s, 60, T0, { offline: true });
  assert.deepEqual(s.apps[0]!.bars, emptyBars());
  catchUp(s, T0 + 4 * HOUR);
  assert.ok(bucketFraction(s, 'app1') > 0);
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

test('a plain chat message gets a reply that is not the previous reply', () => {
  const s = shipped();
  const seen = new Set<string>();
  let last = '';
  for (let i = 0; i < 80; i++) {
    sendChat(s, 'how is the build going', T0, () => (i * 0.37) % 1);
    const reply = s.chat.at(-1)!.text;
    assert.notEqual(reply, last);
    seen.add(reply);
    last = reply;
  }
  assert.ok(seen.size > 7, 'replies use more than the original handful');
});

test('the save round-trips and rejects tampering', () => {
  const s = shipped();
  s.studio!.name = 'Ünïcode 🐴';
  const blob = encodeSave(s);
  // Chat and the Terminal log aren't saved, so they come back empty.
  // Loading a save past the tutorial grants the free second App Slot.
  assert.deepEqual(decodeSave(blob), { ...JSON.parse(JSON.stringify(s)), chat: [], log: [], hw: { ...s.hw, slots: Math.max(1, s.hw.slots) } });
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
  s.hw.slots = 11;
  for (let i = 2; i <= 12; i++) s.apps.push({ ...s.apps[0]!, id: 'app' + i, edition: 1 });
  s.apps[0]!.edition = 1;
  s.runClicks = 100_000;
  s.runShares = 0;
  tick(s, 1, T0, { offline: true });
  assert.ok(s.prestige.offer);
  a.declineOffer(s);
  tick(s, 1, T0, { offline: true });
  assert.equal(s.prestige.offer, null);
  assert.ok(a.requestOffer(s, T0, () => 0));
  tick(s, 1, T0 + 119 * 60_000, { offline: true });
  assert.equal(s.prestige.offer, null);
  tick(s, 1, T0 + 121 * 60_000, { offline: true });
  assert.ok(s.prestige.offer);
  a.findEgg(s, 'die');
  s.unlocks.maxEdition = 2;
  s.unlocks.crt = 'amber';
  s.prestige.perms.base = 1;
  const next = a.acceptOffer(s, T0);
  assert.equal(next.apps.length, 0);
  assert.equal(next.studio, null);
  assert.equal(next.hw.slots, 1); // A new run starts past the tutorial, so it has the free second App Slot.
  assert.ok(next.prestige.stars > 0 && next.prestige.round === 1);
  assert.equal(next.prestige.perms.base, 1);
  assert.deepEqual(next.unlocks, s.unlocks);
  assert.ok(a.buyPerm(next, 'ceiling'));
  // Achievements live in their own store; the reset state never asks to remove one.
  assert.ok(earnedIds(next).includes('acquired'));
});

test('during the tutorial, the first app takes one ENTER per stage, then normal costs apply', () => {
  const s = founded();
  const ui = { tab: 'terminal', upgradeTab: 'hardware', selectedBot: null as number | null };
  let taps = 0;
  while (a.pressEnter(s, 0, T0)) {
    taps++;
    assert.ok(taps <= STAGES.length);
  }
  assert.equal(taps, STAGES.length);
  assert.ok(bucketDone(s, 'new'));
  advanceTutorial(s, ui);
  assert.equal(s.tutorial, 2);
  a.shipApp(s, input, T0);
  advanceTutorial(s, ui);
  assert.equal(s.tutorial, 3);
  // The next build (the first app's update, since there is one slot) uses the normal costs.
  assert.equal(s.cis[0]!.target, 'app1');
  taps = 0;
  for (let i = 0; i < 1000 && a.pressEnter(s, 0, T0); i++) taps++;
  assert.equal(taps, 1000);
  assert.ok(!bucketDone(s, 'app1'));

  // Skipping the tutorial keeps the normal first-app cost.
  const skipped = founded();
  skipped.tutorial = -1;
  taps = 0;
  while (a.pressEnter(skipped, 0, T0)) taps++;
  assert.ok(taps > STAGES.length, String(taps));

  // A save partway through the tutorial's first app moves forward one stage per ENTER.
  const mid = founded();
  mid.tutorial = -1;
  for (let i = 0; i < 20; i++) a.pressEnter(mid, 0, T0);
  mid.tutorial = 1;
  const before = mid.newBars.reduce((sum, v, i) => sum + v * 10 ** i, 0);
  taps = 0;
  while (a.pressEnter(mid, 0, T0)) taps++;
  assert.ok(taps <= STAGES.length, String(taps));
  assert.ok(before > 0);
});

test('the tutorial follows what the player has done', () => {
  const s = founded();
  const ui = { tab: 'portal', upgradeTab: 'hardware', selectedBot: null as number | null };
  advanceTutorial(s, ui);
  assert.equal(s.tutorial, 0);
  advanceTutorial(s, { ...ui, tab: 'terminal' });
  assert.equal(s.tutorial, 1);
  while (a.pressEnter(s, 0, T0));
  advanceTutorial(s, ui);
  assert.equal(s.tutorial, 2);
  a.shipApp(s, input, T0);
  advanceTutorial(s, ui);
  assert.equal(s.tutorial, 3);
  s.tutorial = 4;
  a.toggleAssign(s, 0, 0);
  advanceTutorial(s, ui);
  assert.equal(s.tutorial, 7);
  assert.ok(a.buyStage(s, 0));
  advanceTutorial(s, ui);
  assert.equal(s.tutorial, -1);
});

/** A save as version 1 wrote it: one work number per build, and bought automation. */
function versionOne(change: (old: Record<string, unknown> & { apps: Record<string, unknown>[] }) => void): string {
  const old = JSON.parse(JSON.stringify(shipped()));
  delete old.newBars;
  for (const app of old.apps) delete app.bars;
  old.newWork = 0;
  old.apps[0].work = 0;
  old.automation = 1;
  change(old);
  return encodeSave(old as GameState);
}

test('a version 1 save keeps its progress and gets its automation Clicks back', () => {
  const blob = versionOne((old) => {
    old.apps[0]!.work = 63 * 40 * 0.5;
    old.automation = 3;
    old.clicks = 10;
    old.tutorial = 9;
  });
  const s = decodeSave(blob)!;
  near(overall(s.apps[0]!.bars, s.apps[0]!.cycles, bucketCycles(s, 'app1')), 0.5);
  assert.deepEqual(s.newBars, emptyBars());
  assert.equal(s.clicks, 10 + 40 + 150);
  assert.equal(s.tutorial, -1);
  assert.equal('automation' in s, false);
  // Loading the new save again changes nothing.
  assert.deepEqual(decodeSave(encodeSave(s)), JSON.parse(JSON.stringify(s)));
});

test('a finished version 1 build loads ready to update', () => {
  const s = decodeSave(versionOne((old) => (old.apps[0]!.work = 63 * 40)))!;
  assert.ok(bucketDone(s, 'app1'));
  assert.ok(a.updateApp(s, 'app1'));
});

test('saved bars are clamped to their caps', () => {
  const s = shipped();
  const origCaps = bucketCaps(s, 'app1');
  s.apps[0]!.bars = [origCaps[0]! + 999, -5, Number.NaN, 1, 1, 1, 1, 1];
  const loaded = decodeSave(encodeSave(s))!;
  const caps = bucketCaps(loaded, 'app1');
  assert.deepEqual(loaded.apps[0]!.bars.slice(0, 3), [caps[0], 0, 0]);
});

test('the dev shortcuts need ?dev=1 and drive the real game rules', () => {
  assert.ok(devEnabled('?dev=1'));
  for (const search of ['', '?dev=0', '?dev', '?developer=1']) assert.equal(devEnabled(search), false);
  const s = shipped();
  s.tokens = 400;
  const summary = devWarp(s, T0)!;
  assert.equal(summary.ms, 6 * HOUR);
  assert.ok(summary.clicks > 0);
  assert.equal(devShip(s, 0), 'updated');
  assert.equal(s.apps[0]!.edition, 1);
  devOffer(s);
  assert.ok(s.prestige.offer);
});

function reencode(state: unknown): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(state))) binary += String.fromCharCode(byte);
  const body = btoa(binary);
  let h = 0x811c9dc5;
  const salted = 'vibeco:' + body;
  for (let i = 0; i < salted.length; i++) {
    h ^= salted.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `VC1.${body}.${(h >>> 0).toString(16).padStart(8, '0')}`;
}

test('an older Ratings save copies its level onto both Ratings and Embeds', () => {
  const s = founded();
  s.hw.stars = 7;
  s.hw.embeds = 2;
  const raw = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(encodeSave(s).split('.')[1]!), (c) => c.charCodeAt(0))));
  delete raw.hw.embeds;
  const loaded = decodeSave(reencode(raw))!;
  assert.equal(loaded.hw.stars, 7);
  assert.equal(loaded.hw.embeds, 7);
  near(coolingMultiplier(loaded), 1 - 0.025 * 7);
  near(boostLength(loaded), boostLength({ ...loaded, hw: { ...loaded.hw, embeds: 7 } }));

  const kept = founded();
  kept.hw.stars = 7;
  kept.hw.embeds = 2;
  const again = decodeSave(encodeSave(kept))!;
  assert.equal(again.hw.stars, 7);
  assert.equal(again.hw.embeds, 2);
});

test('Ratings only slows hype fade and Embeds only lengthens boosts', () => {
  const s = founded();
  s.hw.stars = 4;
  s.hw.embeds = 0;
  near(coolingMultiplier(s), 1 - 0.025 * 4);
  const baseBoost = boostLength({ ...s, hw: { ...s.hw, embeds: 0 } });
  near(boostLength(s), baseBoost);
  s.hw.embeds = 4;
  s.hw.stars = 0;
  near(coolingMultiplier(s), 1);
  near(boostLength(s), baseBoost * (1 + 0.025 * 4) / 1);
});

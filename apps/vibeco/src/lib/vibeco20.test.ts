import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as actions from './actions.ts';
import { ACHIEVEMENTS } from './achievements.ts';
import { STAGES } from './config.ts';
import { decodeSave, encodeSave, sanitizeState } from './data.ts';
import {
  atTokenCap, editionRecipe, formatHud, formatTimer, inputFactor, isPulsing, milestoneTokens, nextAppRecipe, offerStars, quoteSpeed, stageInputs, stageTimer, tokenCap,
} from './economy.ts';
import { EGG_IDS, chatEgg, sendChat } from './eggs.ts';
import { QUIPS } from './names.ts';
import { advance, chatter, postChat } from './engine.ts';
import { newGame } from './state.ts';
import { COSMETICS, isOwned, isUnlocked } from './unlocks.ts';

const rng = () => 0.5;
const newApp = { name: 'Test App', genre: 'tool' as const, emblem: { shape: 0, frame: 0, glyph: 0, color: 2, back: 9 } };
const game = () => {
  const s = newGame(Date.now());
  s.tutorial = -1;
  s.studio = { name: 'Test Studio', emblem: { shape: 0, frame: 0, glyph: 0, color: 0, back: 9 }, tagline: '' };
  return s;
};

test('sliding two-currency stage inputs', () => {
  const s = game();
  const inputs = (i: number) => stageInputs(s, i).map((x) => [x.index, x.amount]);
  assert.deepEqual(inputs(0), []);
  assert.deepEqual(inputs(1), [[0, 1]]);
  assert.deepEqual(inputs(2), [[0, 2], [1, 1]]);
  assert.deepEqual(inputs(3), [[1, 2], [2, 1]]);
  assert.deepEqual(inputs(4), [[2, 2], [3, 1]]);
  assert.deepEqual(inputs(5), [[3, 2], [4, 1]]);
  assert.deepEqual(STAGES.map((x) => x.base), [10, 30, 120, 480, 1800, 7200]);
});

test('tapping a stage consumes inputs at start and pays 2 at the end', () => {
  const s = game();
  s.cur[0] = 5;
  assert.equal(actions.tapStage(s, 1), 'started');
  assert.equal(s.cur[0], 4);
  s.lastSeen = 1000;
  advance(s, 1000 + 30_000, true, rng);
  assert.equal(s.cur[1], 2);
  assert.equal(actions.tapStage(s, 3), 'short');
});

test('speed upgrades are paid with the previous stage currency', () => {
  const s = game();
  s.cur[0] = 1000; // LOC
  assert.equal(actions.buySpeed(s, 1), true); // Commit costs 24 LOC
  assert.equal(s.cur[0], 976);
  assert.equal(s.speed[1], 1);
  s.cur[1] = 5; // Commits pay for Push
  assert.equal(actions.buySpeed(s, 2), true);
  assert.equal(s.cur[1], 0);
  s.cur[4] = 1; // Debugs pay for Release
  assert.equal(actions.buySpeed(s, 5), true);
  assert.equal(s.cur[4], 0);
  assert.equal(actions.buySpeed(s, 0), true); // Write Code pays LOC
});

test('milestone Token costs match the spec table and gate multi-buys', () => {
  const table = [
    [1, 3, 5, 8, 11, 15, 19, 23],
    [2, 6, 10, 16, 22, 29, 37, 45],
    [3, 8, 16, 24, 34, 44, 56, 68],
    [4, 11, 21, 32, 45, 59, 74, 91],
    [6, 17, 31, 48, 67, 88, 111, 136],
    [8, 23, 42, 64, 89, 118, 148, 181],
  ];
  table.forEach((row, i) => row.forEach((v, k) => assert.equal(milestoneTokens(i, 25 * (k + 1)), v)));
  assert.equal(milestoneTokens(0, 24), 0);
  const s = game();
  s.speed[0] = 24;
  s.cur[0] = 1e9;
  s.tokens = 0;
  s.settings.buyMult = 1;
  assert.equal(quoteSpeed(s, 0, 1).can, false);
  s.tokens = 1;
  assert.equal(actions.buySpeed(s, 0), true);
  assert.equal(s.tokens, 0);
  s.speed[0] = 23;
  s.tokens = 0;
  s.settings.buyMult = 5;
  assert.equal(quoteSpeed(s, 0, 5).can, false);
  s.settings.buyMult = 'max';
  const q = quoteSpeed(s, 0, 'max');
  assert.equal(q.count, 1);
});

test('pulsing starts below 0.25 s and pays continuously', () => {
  const s = game();
  assert.equal(isPulsing(s, 0), false);
  s.speed[0] = 39;
  assert.ok(stageTimer(s, 0) < 0.25);
  assert.equal(isPulsing(s, 0), true);
  s.bots[0]!.licensed = true;
  s.lastSeen = 0;
  advance(s, 1000, true, rng);
  assert.ok(s.cur[0] > 2);
  assert.equal(s.pulsed[0], true);
});

test('bot licenses, output and efficiency floor', () => {
  const s = game();
  assert.deepEqual(STAGES.map((x) => x.license), [40, 100, 220, 450, 900, 1800]);
  s.tokens = 39;
  assert.equal(actions.licenseBot(s, 0), false);
  s.tokens = 40;
  assert.equal(actions.licenseBot(s, 0), true);
  assert.equal(s.tokens, 0);
  s.bots[1]!.eff = 20;
  assert.equal(inputFactor(s, 1), 0.4);
  s.bots[1]!.eff = 10;
  assert.ok(Math.abs(inputFactor(s, 1) - 0.7) < 1e-9);
});

test('deployApp uses the chosen name, type, and emblem', () => {
  const s = game();
  s.cur[0] = 20;
  s.cur[1] = 4;
  const emblem = { shape: 1, frame: 2, glyph: 3, color: 4, back: 10 };
  const app = actions.deployApp(s, { name: '  Pocket Notes Extra Long  ', genre: 'arcade', emblem }, Date.now(), rng);
  assert.ok(app);
  assert.equal(app!.name, 'Pocket Notes Extra');
  assert.equal(app!.genre, 'arcade');
  assert.deepEqual(app!.emblem, emblem);
  assert.equal(app!.accent, 4);
  assert.equal(s.cur[0], 0);
  assert.equal(s.cur[1], 0);
});

test('app and edition recipes', () => {
  const s = game();
  assert.deepEqual(nextAppRecipe(s), { LOC: 20, Commits: 4 });
  s.cur[0] = 20;
  s.cur[1] = 4;
  const app = actions.deployApp(s, newApp, Date.now(), rng);
  assert.ok(app);
  assert.equal(s.apps.length, 1);
  assert.deepEqual(editionRecipe(0, 1), { LOC: 600, Commits: 120, Pushes: 200, Builds: 50 });
  assert.deepEqual(editionRecipe(0, 2), { LOC: 1800, Commits: 360, Builds: 300, Debugs: 60, Releases: 20 });
  assert.deepEqual(editionRecipe(0, 3), { LOC: 5400, Commits: 1080, Debugs: 400, Releases: 200 });
  assert.deepEqual(editionRecipe(11, 3), { Debugs: 400, Releases: 13500 });
  assert.deepEqual(editionRecipe(8, 1), { Pushes: 200, Builds: 50, Releases: 180 });
  s.apps = Array.from({ length: 12 }, (_, i) => ({ ...app!, id: 'a' + i }));
  assert.equal(nextAppRecipe(s), null);
});

test('Token daily cap and Collect All', () => {
  const s = game();
  s.cur[0] = 20;
  s.cur[1] = 4;
  const app = actions.deployApp(s, newApp, 0, rng)!;
  assert.equal(tokenCap(app), 720);
  app.pending = 719;
  s.lastSeen = 0;
  advance(s, 3_600_000, true, rng);
  assert.equal(s.apps[0]!.pending, 720);
  assert.equal(atTokenCap(s.apps[0]!), true);
  s.tokens = 6000;
  assert.equal(actions.buyCollectAll(s), true);
  assert.equal(s.tokens, 0);
  assert.equal(actions.collectAll(s), 720);
  assert.equal(s.tokens, 720);
});

test('Star bug spawns only during active play, once per day', () => {
  const s = game();
  s.cur[0] = 20;
  s.cur[1] = 4;
  actions.deployApp(s, newApp, Date.now(), rng);
  const t = new Date(2026, 11, 28, 10).getTime();
  s.lastSeen = t;
  advance(s, t + 1000, false, rng);
  assert.equal(s.apps.some((a) => a.starBug), false);
  advance(s, t + 2000, true, rng);
  assert.equal(s.apps.some((a) => a.starBug), false);
  assert.equal(s.starBugDelayMs, 0.5 * 60 * 60_000);
  s.lastSeen = t + 2000;
  advance(s, t + 2000 + s.starBugDelayMs, true, rng);
  assert.equal(s.apps.some((a) => a.starBug), true);
  const id = s.apps.find((a) => a.starBug)!.id;
  assert.equal(actions.tapStarBug(s, id), true);
  assert.equal(s.stars, 1);
  advance(s, t + 3000 + s.starBugDelayMs, true, rng);
  assert.equal(s.apps.some((a) => a.starBug), false);
});

test('Star bug delay counts only active play with a deployed app and survives reload', () => {
  const s = game();
  const t = new Date(2026, 11, 28, 10).getTime();
  s.lastSeen = t;
  advance(s, t + 1000, true, rng);
  assert.equal(s.starBugDelayDay, '');
  s.cur[0] = 20;
  s.cur[1] = 4;
  actions.deployApp(s, newApp, t, rng);
  s.lastSeen = t + 1000;
  advance(s, t + 2000, true, rng);
  const delay = s.starBugDelayMs;
  assert.equal(s.starBugDelayDay, '2026-12-28');
  assert.equal(s.starBugPlayMs, 1000);
  advance(s, t + 62_000, false, rng);
  assert.equal(s.starBugPlayMs, 1000);
  assert.equal(s.apps.some((a) => a.starBug), false);
  const back = decodeSave(encodeSave(s));
  assert.ok(back);
  assert.equal(back!.starBugDelayDay, '2026-12-28');
  assert.equal(back!.starBugDelayMs, delay);
  assert.equal(back!.starBugPlayMs, 1000);
  back!.lastSeen = t + 62_000;
  advance(back!, t + 62_000 + (delay - 1000), true, rng);
  assert.equal(back!.apps.some((a) => a.starBug), true);
  assert.equal(back!.starBugDay, '2026-12-28');
});

test('Star bug waits while an earlier Star bug is still on an app', () => {
  const s = game();
  s.cur[0] = 20;
  s.cur[1] = 4;
  actions.deployApp(s, newApp, Date.now(), rng);
  s.apps[0]!.starBug = true;
  s.starBugDay = '2026-12-27';
  const t = new Date(2026, 11, 28, 10).getTime();
  s.lastSeen = t;
  advance(s, t + 1000, true, () => 0);
  assert.equal(s.starBugDelayMs, 0);
  assert.equal(s.starBugDay, '2026-12-27');
  assert.equal(s.apps.filter((a) => a.starBug).length, 1);
  s.apps[0]!.starBug = false;
  advance(s, t + 2000, true, rng);
  assert.equal(s.apps.some((a) => a.starBug), true);
  assert.equal(s.starBugDay, '2026-12-28');
});

test('formatTimer carries 60 into the next unit', () => {
  assert.equal(formatTimer(0.005), '<0.01s');
  assert.equal(formatTimer(0.5), '0.50s');
  assert.equal(formatTimer(9.94), '9.9s');
  assert.equal(formatTimer(59.5), '1m0s');
  assert.equal(formatTimer(59), '59s');
  assert.equal(formatTimer(119.5), '2m0s');
  assert.equal(formatTimer(3599.5), '1h0m');
  assert.equal(formatTimer(3600), '1h0m');
  assert.equal(formatTimer(3660), '1h1m');
  assert.equal(formatTimer(7199), '2h0m');
});

test('buyout keeps each bot kudos day', () => {
  const s = game();
  const t = new Date(2026, 11, 28, 12).getTime();
  s.inbox.offer = { stars: 3, arrivedAt: t };
  s.bots[0]!.licensed = true;
  s.bots[0]!.kudosDay = '2026-12-28';
  s.bots[1]!.kudosDay = '2026-12-27';
  s.perks.autoCollect = true;
  s.autoCollectOn = true;
  assert.equal(actions.acceptBuyout(s, t), true);
  assert.equal(s.bots[0]!.licensed, false);
  assert.equal(s.bots[0]!.kudosDay, '2026-12-28');
  assert.equal(s.bots[1]!.kudosDay, '2026-12-27');
  assert.equal(s.autoCollectOn, false);
  s.bots[0]!.licensed = true;
  assert.equal(actions.kudos(s, 0, t), false);
});

test('buyout offers replace, expire after 6h, and reset only run progress', () => {
  const s = game();
  const t = new Date(2026, 11, 28, 21).getTime();
  s.apps = Array.from({ length: 10 }, (_, i) => ({ id: 'a' + i, name: 'App', genre: 'tool' as const, style: 0 as const, accent: 0, emblem: { shape: 0, frame: 0, glyph: 0, color: 0, back: 9 }, edition: 0, pending: 3, boostUntil: 0, boostBug: false, starBug: false }));
  s.lastSeen = t;
  for (let k = 1; k < 40 && !s.inbox.offer; k++) advance(s, t + k * 1000, true, Math.random);
  assert.ok(s.inbox.offer, 'offer arrives');
  assert.equal(s.inbox.offer!.stars, 10);
  const first = s.inbox.offer!.arrivedAt;
  s.inbox.offer = { stars: 7, arrivedAt: first };
  s.offers.delivered = 0;
  advance(s, first + 500, true, rng);
  assert.notEqual(s.inbox.offer?.stars, 7);
  advance(s, s.inbox.offer!.arrivedAt + 6 * 3_600_000 + 1, true, rng);
  assert.equal(s.inbox.offer, null);

  s.inbox.offer = { stars: 12, arrivedAt: t };
  s.stars = 5;
  s.perks.speed = 2;
  s.cosmetics.owned.push('crt-amber');
  s.eggs.found.push('die');
  s.tokens = 99;
  s.collectAll = true;
  s.speed[0] = 10;
  s.bots[0]!.licensed = true;
  assert.equal(actions.acceptBuyout(s, t), true);
  assert.equal(s.stars, 17);
  assert.equal(s.perks.speed, 2);
  assert.deepEqual(s.cosmetics.owned, ['crt-amber', 'crt-silver']);
  assert.deepEqual(s.eggs.found, ['die']);
  assert.equal(s.tokens, 0);
  assert.equal(s.collectAll, false);
  assert.equal(s.apps.length, 0);
  assert.equal(s.speed[0], 0);
  assert.equal(s.bots[0]!.licensed, false);
  assert.equal(s.lifetime.buyouts, 1);
});

test('offer value formula', () => {
  const s = game();
  s.apps = Array.from({ length: 12 }, (_, i) => ({ id: 'a' + i, name: 'App', genre: 'tool' as const, style: 0 as const, accent: 0, emblem: { shape: 0, frame: 0, glyph: 0, color: 0, back: 9 }, edition: 3, pending: 0, boostUntil: 0, boostBug: false, starBug: false }));
  assert.equal(offerStars(s), 48);
  s.perks.offer = 1;
  assert.equal(offerStars(s), 96);
  s.perks.offer = 10;
  assert.equal(offerStars(s), 576);
});

test('19 Easter eggs, claims award 1 Star once', () => {
  assert.equal(EGG_IDS.length, 19);
  assert.equal((EGG_IDS as readonly string[]).includes('ticker'), false);
  assert.equal(chatEgg('git push --force'), 'force-push');
  assert.equal(chatEgg('rm -rf *'), 'nice-try');
  assert.equal(chatEgg('RM -RF /'), 'nice-try');
  assert.equal(chatEgg('roll a die'), 'die');
  const s = game();
  for (const id of EGG_IDS) actions.findEgg(s, id);
  assert.equal(s.eggs.found.length, 19);
  assert.equal(actions.claimEgg(s, 'force-push'), true);
  assert.equal(actions.claimEgg(s, 'force-push'), false);
  assert.equal(s.stars, 1);
  sendChat(s, 'good bot', Date.now(), rng);
  assert.ok(s.chat.some((m) => m.text === 'beep ♥'));
});

test('save round trip and 3 slots keys', () => {
  const s = game();
  s.tokens = 123;
  s.speed[2] = 7;
  const back = decodeSave(encodeSave(s));
  assert.ok(back);
  assert.equal(back!.tokens, 123);
  assert.equal(back!.speed[2], 7);
  assert.equal(decodeSave('VC1.abc.def'), null);
  assert.equal(sanitizeState({}).cur.length, 6);
});

test('formatHud', () => {
  assert.equal(formatHud(999_999), '999,999');
  assert.equal(formatHud(1_000_000), '1.000M');
  assert.equal(formatHud(1_234_000_000), '1.234B');
  assert.equal(formatHud(12_345), '12,345');
});

test('achievements have no You in hints and cosmetics list matches the spec', () => {
  for (const a of ACHIEVEMENTS) assert.doesNotMatch(a.hint, /\bYou\b/);
  assert.equal(COSMETICS.length, 16);
  assert.equal(COSMETICS.filter((c) => c.id.startsWith('bg-')).length, 0);
});

test('chatter posts a random licensed bot quip only under its conditions', () => {
  const s = game();
  s.tutorial = -1;
  s.bots[0]!.licensed = true;
  const t = 1_000_000;
  const hit = () => 0;
  chatter(s, t, hit);
  assert.equal(s.chat.length, 1);
  assert.equal(s.chat[0]!.alert, true);
  assert.equal(s.chat[0]!.from, STAGES[0]!.bot);
  assert.equal(s.lastChatAt, t);
  assert.equal(s.unread, 1);
  chatter(s, t + 1000, hit);
  assert.equal(s.chat.length, 1);
  s.tutorial = 0;
  chatter(s, t + 200_000, hit);
  assert.equal(s.chat.length, 1);
  s.tutorial = -1;
  s.bots[0]!.licensed = false;
  chatter(s, t + 200_000, hit);
  assert.equal(s.chat.length, 1);
  s.bots[0]!.licensed = true;
  chatter(s, t + 200_000, () => 0.5);
  assert.equal(s.chat.length, 1);
  const again = game();
  again.tutorial = -1;
  again.bots[1]!.licensed = true;
  again.chat.push({ from: 'Pip', text: QUIPS[0]!, alert: true });
  again.lastChatAt = t;
  chatter(again, t + 5 * 60_000, hit);
  assert.equal(again.chat.length, 1);
  chatter(again, t + 20 * 60_000, hit);
  assert.equal(again.chat.length, 2);
});

test('postChat counts unread bot messages', () => {
  const s = game();
  postChat(s, 'You', 'hi');
  assert.equal(s.unread, 0);
  postChat(s, 'Byte', 'hello');
  assert.equal(s.unread, 1);
});

test('away summary records currency and token changes', () => {
  const s = game();
  s.tutorial = -1;
  s.cur[0] = 10;
  s.cur[1] = 4;
  actions.deployApp(s, newApp, 0, rng);
  s.bots[0]!.licensed = true;
  s.lastSeen = 0;
  const summary = advance(s, 10 * 60_000, false, rng);
  assert.ok(summary);
  assert.equal(summary!.currencies.length, 6);
  assert.ok(summary!.currencies.some((n) => Math.floor(n) !== 0) || Math.floor(summary!.tokens) > 0);
  assert.ok(summary!.tokens >= 0);
});

test('saved boosts cap, spend, and reset on buyout', () => {
  const s = game();
  s.cur[0] = 20;
  s.cur[1] = 4;
  const app = actions.deployApp(s, newApp, 0, rng)!;
  app.boostBug = true;
  assert.equal(actions.tapBoostBug(s, app.id), true);
  assert.equal(app.boostBug, false);
  assert.equal(app.boostUntil, 0);
  assert.equal(s.savedBoosts, 1);
  app.boostBug = true;
  actions.tapBoostBug(s, app.id);
  assert.equal(s.savedBoosts, 1);
  const now = 50_000;
  assert.equal(actions.boostApp(s, app.id, now), true);
  assert.equal(s.savedBoosts, 0);
  assert.equal(app.boostUntil, now + 15 * 60_000);
  assert.equal(actions.boostApp(s, app.id, now + 1), false);
  app.boostUntil = 0;
  app.freeBoost = true;
  s.savedBoosts = 1;
  assert.equal(actions.boostApp(s, app.id, now), true);
  assert.equal(app.freeBoost, false);
  assert.equal(s.savedBoosts, 1);
  s.nextBoostBugAt = 123;
  s.savedBoosts = 1;
  app.boostBug = false;
  s.lastSeen = now;
  advance(s, now + 1000, true, rng);
  assert.equal(s.nextBoostBugAt, 0);
  assert.equal(app.boostBug, false);
  s.inbox.offer = { stars: 1, arrivedAt: now };
  s.savedBoosts = 1;
  assert.equal(actions.acceptBuyout(s, now), true);
  assert.equal(s.savedBoosts, 0);
});

test('launch bugs earn a free boost and reset on a new edition', () => {
  const s = game();
  s.cur[0] = 20;
  s.cur[1] = 4;
  const app = actions.deployApp(s, newApp, 0, rng)!;
  assert.deepEqual(app.bugsFound, []);
  assert.equal(actions.squashBug(s, app.id, 0), false);
  assert.equal(actions.squashBug(s, app.id, 1), false);
  assert.equal(actions.squashBug(s, app.id, 2), true);
  assert.equal(app.freeBoost, true);
  app.bugsFound = [0];
  s.cur = [1e9, 1e9, 1e9, 1e9, 1e9, 1e9];
  assert.equal(actions.upgradeEdition(s, app.id), true);
  assert.deepEqual(app.bugsFound, []);
  assert.equal(app.freeBoost, true);
});

test('plain chat replies do not repeat the previous reply', () => {
  const s = game();
  s.bots[0]!.licensed = true;
  sendChat(s, 'hello there', Date.now(), () => 0);
  const first = s.bots[0]!.lastReply;
  assert.ok(first);
  sendChat(s, 'hello again', Date.now(), () => 0);
  assert.notEqual(s.bots[0]!.lastReply, first);
  const back = decodeSave(encodeSave(s));
  assert.equal(back!.bots[0]!.lastReply, s.bots[0]!.lastReply);
});

test('older 2.0 saves load the restored fields with defaults', () => {
  const s = game();
  s.cur[0] = 20;
  s.cur[1] = 4;
  actions.deployApp(s, newApp, 0, rng);
  const raw = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(encodeSave(s).split('.')[1]!), (c) => c.charCodeAt(0))));
  delete raw.savedBoosts;
  delete raw.unread;
  delete raw.lastChatAt;
  for (const app of raw.apps) {
    delete app.bugsFound;
    delete app.freeBoost;
  }
  const loaded = sanitizeState(raw);
  assert.equal(loaded.savedBoosts, 0);
  assert.equal(loaded.unread, 0);
  assert.equal(loaded.lastChatAt, 0);
  assert.deepEqual(loaded.apps[0]!.bugsFound, []);
  assert.equal(loaded.apps[0]!.freeBoost, false);
});

test('declineOffer clears the offer and leaves the offer schedule', () => {
  const s = game();
  const t = new Date(2026, 11, 28, 12).getTime();
  s.inbox.offer = { stars: 8, arrivedAt: t };
  s.offers = { day: '2026-12-28', times: [t, t + 3_600_000], delivered: 1 };
  const stars = s.stars;
  actions.declineOffer(s);
  assert.equal(s.inbox.offer, null);
  assert.equal(s.stars, stars);
  assert.deepEqual(s.offers, { day: '2026-12-28', times: [t, t + 3_600_000], delivered: 1 });
  assert.equal(s.apps.length, 0);
});

test('token bugs spawn on the 0.3.5 delay, including while away, and pay by edition', () => {
  const s = game();
  s.tutorial = -1;
  s.cur[0] = 20;
  s.cur[1] = 4;
  const app = actions.deployApp(s, newApp, 1_000_000, rng)!;
  assert.equal(app.tokenBugs, 0);
  assert.equal(app.nextTokenBugAt, 1_000_000 + Math.round(2.4 * 3600_000 * (0.5 + 0.5)));
  s.lastSeen = app.nextTokenBugAt - 1000;
  advance(s, app.nextTokenBugAt, false, rng);
  assert.equal(app.tokenBugs, 1);
  const before = s.tokens;
  assert.equal(actions.squashTokenBug(s, app.id, app.nextTokenBugAt, rng), 2);
  assert.equal(s.tokens, before + 2);
  assert.equal(app.tokenBugs, 0);
  app.edition = 3;
  app.tokenBugs = 1;
  assert.equal(actions.squashTokenBug(s, app.id, app.nextTokenBugAt, rng), 30);
  app.tokenBugs = 10;
  app.nextTokenBugAt = 0;
  s.lastSeen = 10_000_000;
  advance(s, 10_000_000 + 1000, true, rng);
  assert.equal(app.tokenBugs, 10);
  assert.equal(app.nextTokenBugAt, 0);
  assert.equal(actions.squashTokenBug(s, app.id, 20_000_000, rng), 30);
  assert.equal(app.tokenBugs, 9);
  assert.ok(app.nextTokenBugAt > 20_000_000);
});

test('older saves default token bugs to 0 and clamp the count', () => {
  const s = game();
  s.cur[0] = 20;
  s.cur[1] = 4;
  actions.deployApp(s, newApp, 0, rng);
  const raw = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(encodeSave(s).split('.')[1]!), (c) => c.charCodeAt(0))));
  delete raw.apps[0].tokenBugs;
  delete raw.apps[0].nextTokenBugAt;
  const loaded = sanitizeState(raw);
  assert.equal(loaded.apps[0]!.tokenBugs, 0);
  assert.equal(loaded.apps[0]!.nextTokenBugAt, 0);
  raw.apps[0].tokenBugs = 40;
  assert.equal(sanitizeState(raw).apps[0]!.tokenBugs, 10);
});

test('collecting an app moves only that app\'s waiting Tokens to the balance', () => {
  const s = game();
  s.apps = Array.from({ length: 2 }, (_, i) => ({ id: 'a' + i, name: 'App', genre: 'tool' as const, style: 0 as const, accent: 0, emblem: { shape: 0, frame: 0, glyph: 0, color: 0, back: 9 }, edition: 0, pending: 12 + i, boostUntil: 0, boostBug: false, starBug: false, bugsFound: [], freeBoost: false, tokenBugs: 0, nextTokenBugAt: 0 }));
  s.tokens = 5;
  assert.equal(actions.collectAppTokens(s, 'a0'), 12);
  assert.equal(s.tokens, 17);
  assert.equal(s.apps[0]!.pending, 0);
  assert.equal(s.apps[1]!.pending, 13);
  assert.equal(actions.collectAppTokens(s, 'a0'), 0);
  assert.equal(s.tokens, 17);
});

test('saves that still carry removed background cosmetics load and ignore them', () => {
  const s = newGame(Date.now());
  s.cosmetics.owned.push('bg-dusk', 'crt-amber');
  s.cosmetics.crt = 'amber';
  const [, body] = encodeSave(s).split('.');
  const raw = JSON.parse(Buffer.from(body!, 'base64').toString('utf8'));
  raw.cosmetics.bg = 'dusk';
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(raw))) binary += String.fromCharCode(byte);
  const next = btoa(binary);
  let h = 0x811c9dc5;
  const salted = 'vibeco:' + next;
  for (let i = 0; i < salted.length; i++) {
    h ^= salted.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  const loaded = decodeSave('VC2.' + next + '.' + (h >>> 0).toString(16).padStart(8, '0'));
  assert.ok(loaded);
  assert.equal(loaded.cosmetics.crt, 'amber');
  assert.ok(loaded.cosmetics.owned.includes('bg-dusk'));
  assert.equal('bg' in loaded.cosmetics, false);
});

const fakeApp = (i: number, colorTheme?: string) => ({
  id: 'a' + i, name: 'App', genre: 'tool' as const, style: 0 as const, accent: 0,
  emblem: { shape: 0, frame: 0, glyph: 0, color: 0, back: 9 }, edition: 0, pending: 0, boostUntil: 0, boostBug: false, starBug: false,
  ...(colorTheme ? { colorTheme } : {}),
});

test('deployed apps get unrevealed colors not held by another app, then any color', () => {
  const s = game();
  s.cur = [1e9, 1e9, 1e9, 1e9, 1e9, 1e9];
  const colors: string[] = [];
  for (let i = 0; i < 5; i++) colors.push(actions.deployApp(s, newApp, 0, () => 0)!.colorTheme);
  // Green is always revealed, so the first four picks come from amber, ice, paper, violet.
  assert.deepEqual(colors, ['amber', 'ice', 'paper', 'violet', 'green']);
  const fifth = actions.deployApp(s, newApp, 0, () => 0.99)!.colorTheme;
  assert.ok(['green', 'amber', 'ice', 'paper', 'violet'].includes(fifth));
  assert.equal(['silver', 'gold'].includes(fifth), false);
});

test('opening an app reveals its color, and revealed colors leave the deploy pool', () => {
  const s = game();
  s.apps = [fakeApp(1, 'ice')] as typeof s.apps;
  assert.equal(isUnlocked(s, 'crt-ice'), false);
  actions.revealAppColor(s, 'a1');
  assert.equal(isUnlocked(s, 'crt-ice'), true);
  assert.equal(s.cosmetics.owned.includes('crt-ice'), false);
  actions.revealAppColor(s, 'a1');
  assert.equal(s.cosmetics.unlocked.filter((id) => id === 'crt-ice').length, 1);
  s.apps = [fakeApp(2, 'green')] as typeof s.apps;
  actions.revealAppColor(s, 'a2');
  assert.equal(s.cosmetics.unlocked.includes('crt-green'), false);
});

test('apps keep their color through edition upgrades and saves', () => {
  const s = game();
  s.apps = [fakeApp(1, 'violet')] as typeof s.apps;
  s.cur = [1e9, 1e9, 1e9, 1e9, 1e9, 1e9];
  assert.equal(actions.upgradeEdition(s, 'a1'), true);
  assert.equal(s.apps[0]!.colorTheme, 'violet');
  const back = decodeSave(encodeSave(s))!;
  assert.equal(back.apps[0]!.colorTheme, 'violet');
});

test('older saves get distinct app colors in order, and invalid colors are replaced', () => {
  const s = game();
  const raw = JSON.parse(JSON.stringify(s));
  raw.apps = [fakeApp(1), fakeApp(2), fakeApp(3, 'amber'), fakeApp(4, 'gold'), fakeApp(5), fakeApp(6), fakeApp(7)];
  const loaded = sanitizeState(raw);
  assert.deepEqual(loaded.apps.map((a) => a.colorTheme), ['green', 'ice', 'amber', 'paper', 'violet', 'green', 'amber']);
});

test('Silver and Gold are awarded by buyouts, hidden before, and never auto-equipped', () => {
  const s = game();
  assert.equal(isOwned(s, 'crt-silver'), false);
  assert.equal(isUnlocked(s, 'crt-gold'), false);
  s.lifetime.buyouts = 1;
  const raw = JSON.parse(JSON.stringify(s));
  const loaded = sanitizeState(raw);
  assert.equal(isOwned(loaded, 'crt-silver'), true);
  assert.equal(isOwned(loaded, 'crt-gold'), false);
  assert.equal(loaded.cosmetics.crt, 'green');
  s.inbox.offer = { stars: 5, arrivedAt: Date.now() };
  s.lifetime.buyouts = 9;
  assert.equal(actions.acceptBuyout(s, Date.now()), true);
  assert.equal(s.lifetime.buyouts, 10);
  assert.equal(isOwned(s, 'crt-gold'), true);
  assert.equal(isOwned(s, 'crt-silver'), true);
  assert.equal(s.cosmetics.crt, 'green');
  const back = decodeSave(encodeSave(s))!;
  assert.equal(isOwned(back, 'crt-gold'), true);
});

test('colors unlocked or owned in older saves stay that way', () => {
  const s = game();
  s.cosmetics.unlocked.push('crt-violet');
  s.cosmetics.owned.push('crt-amber');
  const back = decodeSave(encodeSave(s))!;
  assert.equal(isUnlocked(back, 'crt-violet'), true);
  assert.equal(isOwned(back, 'crt-amber'), true);
});

test('an offer already in a save keeps its stored Stars', () => {
  const s = game();
  s.inbox.offer = { stars: 7, arrivedAt: Date.now() };
  s.perks.offer = 3;
  assert.equal(decodeSave(encodeSave(s))!.inbox.offer!.stars, 7);
});

test('new cosmetic prices and multiplier costs', () => {
  const price = (id: string) => COSMETICS.find((c) => c.id === id)!.price;
  assert.deepEqual(['crt-amber', 'crt-ice', 'crt-paper', 'crt-violet'].map(price), [50, 100, 200, 300]);
  assert.deepEqual(['visual-0', 'visual-1', 'visual-2', 'visual-3'].map(price), [50, 150, 300, 600]);
  assert.deepEqual(['sprite-1', 'sprite-2', 'sprite-3'].map(price), [50, 150, 400]);
});

test('a future lastSeen resets to now without offline gain and progress resumes', () => {
  for (const active of [true, false]) {
    const s = game();
    const now = new Date(2026, 11, 28, 10).getTime();
    s.lastSeen = now;
    actions.tapStage(s, 0);
    assert.equal(s.stages[0]!.running, true);
    s.lastSeen = now + 86_400_000;
    const cur = [...s.cur];
    const progress = s.stages.map((st) => st.progress);

    assert.equal(advance(s, now, active, rng), null);
    assert.equal(s.lastSeen, now);
    assert.deepEqual(s.cur, cur);
    assert.deepEqual(s.stages.map((st) => st.progress), progress);
    assert.equal(s.tokens, 0);
    assert.equal(s.lifetime.playMs, 0);

    advance(s, now + 1000, active, rng);
    assert.equal(s.lastSeen, now + 1000);
    assert.ok(s.cur[0]! > cur[0]! || s.stages[0]!.progress > progress[0]!);
  }
});

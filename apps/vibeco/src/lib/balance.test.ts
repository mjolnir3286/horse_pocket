import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as a from './actions.ts';
import { AGENTS_BONUS, BOOST_BUG_INTERVAL_MS, CPU_BONUS, HW_DEFS, NPU_BONUS, SHARE_BUG_CAP, SHARE_BUG_INTERVAL_MS, SHARE_BUG_REWARD, SKILL_BONUS, STACK_BONUS, STAGE_WEIGHT_STEP, STAGES, TAP_SHARE_MAX, TAP_SHARE_MIN, TOOL_BONUS, UNLOCK_GATES, UPDATE_TOKEN_SHARE } from './config.ts';
import { decodeSave, encodeSave } from './data.ts';
import {
  botBonus, botCapacity, bucketCaps, bucketCycles, crewInput, hasFreeBotSlot, hwCost, hwGate, stageGains, stageMultiplier, stageWeight, tankSize, tapWork, tierGate,
} from './economy.ts';
import { sendChat } from './eggs.ts';
import { tick } from './engine.ts';
import { foundStudio, newGame } from './state.ts';
import type { Bot, GameState } from './types.ts';

const T0 = new Date(2026, 0, 10, 12).getTime();
const emblem = { shape: 0, frame: 0, glyph: 0, color: 0, back: 9 };
const input = { name: 'BitCalc', genre: 'tool' as const, accent: 0, emblem };
const near = (actual: number, expected: number, message?: string) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, message ?? `${actual} != ${expected}`);

function shipped(): GameState {
  const s = newGame(T0);
  foundStudio(s, 'Test Labs', emblem, () => 0);
  while (a.pressEnter(s, 0, T0));
  a.shipApp(s, input, T0, () => 0);
  s.tutorial = -1;
  a.toggleAssign(s, 0, 0);
  return s;
}

test('additive percentage bonuses sum instead of multiplying, and prestige multiplies the total', () => {
  const s = shipped();
  s.stageLevels = [1, 120, 40, 160, 40, 220, 260, 180]; // all reach weight 1.00
  s.hw.clock = s.hw.cache = s.hw.bus = s.hw.api = 100;
  s.tools = { lint: 25, diff: 25, buildCache: 25, canary: 25 };
  s.hw.npu = 100;
  s.hw.vram = 25;
  s.hw.tops = 50;
  s.agents = 10;
  s.prestige.perms.base = 4; // x1.20

  const crew: Bot[] = [
    { name: 'Byte', tier: 3, ci: 0, skill: 'front', skillLevel: 5, retrainUntil: 0 },
    { name: 'Pip', tier: 3, ci: 0, skill: 'merge', skillLevel: 5, retrainUntil: 0 },
    { name: 'Nova', tier: 3, ci: 0, skill: 'build', skillLevel: 5, retrainUntil: 0 },
    { name: 'Juno', tier: 3, ci: 0, skill: 'ship', skillLevel: 5, retrainUntil: 0 },
  ];
  const cpuB = 100 * CPU_BONUS;
  const toolB = 25 * TOOL_BONUS;
  const skillB = 5 * SKILL_BONUS * (1 + 50 * 0.02);
  // Stage weight caps at 1.00; CPU, Dev Tool and Agent Skills sum additively per stage pair.
  stageGains(s, []).forEach((g, i) => {
    near(stageWeight(s, i), 1, 'weight ' + i);
    near(stageMultiplier(s, [], i), 1 + cpuB + toolB, 'mult ' + i);
    near(g, 1 + cpuB + toolB, 'stage ' + i);
  });
  stageGains(s, crew).forEach((g, i) => near(g, 1 + cpuB + toolB + skillB, 'crew stage ' + i));
  // Bot-only: 100 * 0.004 + 3 * (0.05 + 0.10) = 0.85 (+85%).
  near(botBonus(s, crew), 100 * NPU_BONUS + 3 * (STACK_BONUS + 10 * AGENTS_BONUS));
  // Tap work: 1 * 1.20 (stage bonuses act per stage, not on the input)
  near(tapWork(s), 1.2);
  // Crew work/s, cooldowns included: Cluster cooldown 0.08 halved by VRAM 25 -> duty 0.96 / 0.92
  near(crewInput(s, crew), 4 * 4.8 * 4 * (0.96 / 0.92) * (1 + botBonus(s, crew)) * 1.2);
});

test('taps grant +1 Click per tap and +1 Share after a random 4-20 taps, re-rolled each time', () => {
  const s = newGame(T0);
  foundStudio(s, 'Test Labs', emblem, () => 0);
  s.tutorial = -1;
  // rng = 0 -> rolls TAP_SHARE_MIN (4); rng = 0.999 -> rolls TAP_SHARE_MAX (20).
  s.nextTapShare = TAP_SHARE_MIN;
  for (let i = 0; i < TAP_SHARE_MIN; i++) assert.ok(a.pressEnter(s, 0, T0, false, () => 0.999));
  assert.equal(s.clicks, TAP_SHARE_MIN);
  assert.equal(s.shares, 1);
  assert.equal(s.tapCount, 0);
  assert.equal(s.nextTapShare, TAP_SHARE_MAX);
  for (let i = 0; i < TAP_SHARE_MAX; i++) assert.ok(a.pressEnter(s, 0, T0, false, () => 0));
  assert.equal(s.shares, 2);
  assert.equal(s.nextTapShare, TAP_SHARE_MIN);
  // Tap weight is 1 unit even on a large edition build.
  const s2 = shipped();
  const before = s2.apps[0]!.bars[0]!;
  assert.ok(a.pressEnter(s2, 0, T0));
  near(s2.apps[0]!.bars[0]! - before, 1);
});

test('manual update and Auto-Update both award 25% of the Token tank', () => {
  const s = shipped();
  s.apps[0]!.bars = [...bucketCaps(s, 'app1')];
  s.apps[0]!.cycles = bucketCycles(s, 'app1');
  const before = s.tokens;
  assert.ok(a.updateApp(s, 'app1'));
  near(s.tokens - before, tankSize(s) * UPDATE_TOKEN_SHARE);

  // Auto-Update also awards 25% of the tank.
  s.qol.autoUpdate = true;
  s.autoUpdateOn = true;
  s.apps[0]!.bars = [...bucketCaps(s, 'app1')];
  s.apps[0]!.cycles = bucketCycles(s, 'app1');
  const beforeAuto = s.tokens;
  tick(s, 1, T0, { rng: () => 0.5, noIncome: true, noBots: true });
  assert.equal(s.apps[0]!.edition, 2);
  near(s.tokens - beforeAuto, tankSize(s) * UPDATE_TOKEN_SHARE);
});

test('Spike Sniper is strictly a modifier of Auto Cash-In (full truth table)', () => {
  const runCase = (opts: { autoCashOn: boolean; sniperOwned: boolean; sniperOn: boolean; spike: boolean; tokens: number }) => {
    const s = shipped();
    s.clicks = 1e6;
    s.shares = 1e6;
    s.autoCashUnlocked = true;
    s.autoCashOn = opts.autoCashOn;
    s.qol.spikeSniper = opts.sniperOwned;
    s.spikeSniperOn = opts.sniperOn;
    s.tokens = opts.tokens;
    s.market.blipUntil = opts.spike ? T0 + 60_000 : 0;
    s.market.blipValue = opts.spike ? 1.35 : 1;
    tick(s, 1, T0, { rng: () => 0.5, noIncome: true, noBots: true });
    return s.tokens;
  };

  // Auto Cash-In OFF -> NEVER buys, even with Sniper on, during a spike, at 0 Tokens.
  assert.equal(runCase({ autoCashOn: false, sniperOwned: false, sniperOn: false, spike: false, tokens: 0 }), 0);
  assert.equal(runCase({ autoCashOn: false, sniperOwned: true, sniperOn: true, spike: true, tokens: 0 }), 0);

  // Auto Cash-In ON + Sniper OFF -> buys below 20% tank regardless of spike.
  assert.ok(runCase({ autoCashOn: true, sniperOwned: false, sniperOn: false, spike: false, tokens: 10 }) > 10);
  assert.ok(runCase({ autoCashOn: true, sniperOwned: true, sniperOn: false, spike: false, tokens: 10 }) > 10);

  // Auto Cash-In ON + Sniper ON + NO spike -> NEVER buys, even at 0 Tokens!
  assert.equal(runCase({ autoCashOn: true, sniperOwned: true, sniperOn: true, spike: false, tokens: 0 }), 0);
  assert.equal(runCase({ autoCashOn: true, sniperOwned: true, sniperOn: true, spike: false, tokens: 10 }), 10);

  // Auto Cash-In ON + Sniper ON + spike -> buys packs to fill the tank!
  const filled = runCase({ autoCashOn: true, sniperOwned: true, sniperOn: true, spike: true, tokens: 10 });
  assert.ok(filled >= 330 && filled <= 400, 'filled tank on spike: ' + filled);
});

test('horizontal order is Node Link -> Parallel CI -> Bot License, and licenses need a free CI slot', () => {
  const s = shipped();
  // Prices enforce Node Link < Parallel CI < Bot License at every wave.
  assert.ok(hwCost(s, 'nodes', 0)! < hwCost(s, 'parallel', 0)!);
  assert.ok(hwCost(s, 'parallel', 0)! < hwCost(s, 'seats', 0)!);
  assert.ok(hwCost(s, 'nodes', 1)! < hwCost(s, 'parallel', 1)!);
  assert.ok(hwCost(s, 'parallel', 1)! < hwCost(s, 'seats', 2)!);
  assert.ok(hwCost(s, 'nodes', 2)! < hwCost(s, 'parallel', 2)!);
  assert.ok(hwCost(s, 'parallel', 2)! < hwCost(s, 'seats', 4)!);

  // Node Link #1 is unlocked at stage 0 (no stage 60 gate).
  assert.equal(hwGate('nodes', 0), 0);
  assert.equal(hwGate('nodes', 1), UNLOCK_GATES.hardware.nodes2);
  assert.equal(hwGate('nodes', 2), UNLOCK_GATES.hardware.nodes3);

  // Initially 1 CI x 1 stack = 1 slot, 1 bot -> cannot buy a 2nd bot license.
  s.shares = 1e9;
  assert.equal(botCapacity(s), 1);
  assert.equal(hasFreeBotSlot(s), false);
  assert.equal(a.buyHardware(s, 'seats'), false);

  // Buying Node Link #1 opens a 2nd slot -> 2nd bot license succeeds, 3rd fails.
  assert.equal(a.buyHardware(s, 'nodes'), true);
  assert.equal(hasFreeBotSlot(s), true);
  assert.equal(a.buyHardware(s, 'seats'), true);
  assert.equal(hasFreeBotSlot(s), false);
  assert.equal(a.buyHardware(s, 'seats'), false);

  // Buying Parallel CI #1 raises capacity to 4 -> 2 more bot licenses succeed, 5th fails.
  assert.equal(a.buyHardware(s, 'parallel'), true);
  assert.equal(botCapacity(s), 4);
  assert.equal(a.buyHardware(s, 'seats'), true);
  assert.equal(a.buyHardware(s, 'seats'), true);
  assert.equal(a.buyHardware(s, 'seats'), false);
});

test('category unlock gates count total levels purchased within each upgrade category', () => {
  const s = shipped();
  s.clicks = s.shares = 1e12;
  assert.equal(a.buyTool(s, 'lint'), false);
  assert.equal(a.promoteBot(s, 0), false);
  assert.equal(a.buyHardware(s, 'npu'), false);
  assert.equal(a.buyHardware(s, 'vram'), false);
  assert.equal(a.buyHardware(s, 'tops'), false);
  assert.equal(a.buyAgents(s), false);

  // CI Pipeline category lock for Dev Tools
  s.stageLevels = [UNLOCK_GATES.pipeline.tools - 1, 0, 0, 0, 0, 0, 0, 0];
  assert.equal(a.buyTool(s, 'lint'), false);
  s.stageLevels[1] = 1;
  assert.equal(a.buyTool(s, 'lint'), true);

  // Hardware category locks for NPU/VRAM, Nodes #2, Nodes #3, TOPS
  assert.equal(a.buyHardware(s, 'nodes'), true); // #1 always unlocked
  assert.equal(a.buyHardware(s, 'nodes'), false, 'Nodes #2 needs hardware gate');
  s.hw.ads = UNLOCK_GATES.hardware.npu - 1; // +1 from nodes #1 = exact threshold
  assert.equal(a.buyHardware(s, 'npu'), true);
  assert.equal(a.buyHardware(s, 'vram'), true);
  s.hw.clock = UNLOCK_GATES.hardware.nodes2 - s.hw.ads - 3;
  assert.equal(a.buyHardware(s, 'nodes'), true);
  assert.equal(a.buyHardware(s, 'nodes'), false, 'Nodes #3 needs hardware gate');
  s.hw.cache = UNLOCK_GATES.hardware.nodes3;
  assert.equal(a.buyHardware(s, 'nodes'), true);
  assert.equal(a.buyHardware(s, 'tops'), true);
  assert.equal(HW_DEFS.nodes.max, 3);

  // AI Bots category locks for Pro, Super, Cluster, AGENTS.md
  s.bots[0]!.skill = 'front';
  s.bots[0]!.skillLevel = 5;
  assert.equal(a.promoteBot(s, 0), false, 'Pro needs bots gate');
  s.bots.push({ name: 'Pip', tier: 0, ci: null, skill: 'merge', skillLevel: 1, retrainUntil: 0 });
  assert.equal(a.promoteBot(s, 0), true);
  assert.equal(a.promoteBot(s, 0), false, 'Super needs bots gate');
  s.bots.push({ name: 'Nova', tier: 0, ci: null, skill: 'build', skillLevel: 5, retrainUntil: 0 });
  s.bots.push({ name: 'Juno', tier: 0, ci: null, skill: 'ship', skillLevel: 5, retrainUntil: 0 });
  assert.equal(a.promoteBot(s, 0), true);
  assert.equal(a.buyAgents(s), false);
  s.bots.push({ name: 'Rex', tier: 3, ci: null, skill: 'front', skillLevel: 5, retrainUntil: 0 });
  s.bots.push({ name: 'Zed', tier: 3, ci: null, skill: 'merge', skillLevel: 5, retrainUntil: 0 });
  assert.equal(tierGate(3), UNLOCK_GATES.bots.cluster);
  assert.equal(a.promoteBot(s, 0), true);
  assert.equal(a.buyAgents(s), true);
});

test('random Share bugs cap at 10 per app, pay flat edition Shares, and special boost bug grants saved free boosts', () => {
  const s = shipped();
  const app = s.apps[0]!;
  app.shareBugs = 0;
  app.nextShareBugAt = T0 + SHARE_BUG_INTERVAL_MS;
  // Advance 30 hours -> caps at 10 Share bugs
  tick(s, 30 * 3600, T0 + 30 * 3600_000, { rng: () => 0.5, offline: true, noIncome: true, noBots: true });
  assert.equal(app.shareBugs, SHARE_BUG_CAP);
  const before = s.shares;
  const reward = a.squashShareBug(s, app.id, T0 + 30 * 3600_000, () => 0.5);
  assert.equal(reward, SHARE_BUG_REWARD[0]);
  assert.equal(s.shares - before, SHARE_BUG_REWARD[0]);
  assert.equal(app.shareBugs, SHARE_BUG_CAP - 1);
  assert.ok(app.nextShareBugAt > T0 + 30 * 3600_000);

  // Special boost bug spawns, grants a saved boost (capped at 1 per shipped app), and boostApp uses it first.
  s.boostBugAppId = null;
  s.savedBoosts = 0;
  s.nextBoostBugAt = T0 + BOOST_BUG_INTERVAL_MS;
  tick(s, 1, T0 + BOOST_BUG_INTERVAL_MS + 1000, { rng: () => 0.5, offline: true, noIncome: true, noBots: true });
  assert.equal(s.boostBugAppId, app.id);
  assert.equal(a.squashBoostBug(s, app.id, T0 + BOOST_BUG_INTERVAL_MS + 1000, () => 0.5), true);
  assert.equal(s.savedBoosts, 1);
  assert.equal(s.boostBugAppId, null);
  assert.equal(s.nextBoostBugAt, 0, 'paused at saved-boost cap (1 per shipped app)');

  // Boost button uses saved boost before currency.
  s.clicks = 0;
  s.shares = 0;
  assert.equal(a.boostApp(s, app.id, T0 + BOOST_BUG_INTERVAL_MS + 2000), true);
  assert.equal(s.savedBoosts, 0);
  assert.ok(app.boostUntil > T0 + BOOST_BUG_INTERVAL_MS + 2000);
});

test('consolidated bulk multiplier applies to Dev Tools, AGENTS.md and Agent Skills', () => {
  const s = shipped();
  s.clicks = s.shares = 1e12;
  s.stageLevels = [UNLOCK_GATES.pipeline.tools, 0, 0, 0, 0, 0, 0, 0];
  assert.equal(a.buyTool(s, 'lint', 5), true);
  assert.equal(s.tools.lint, 5);
  assert.equal(a.trainSkill(s, 0, 'front', 5), true);
  assert.equal(s.bots[0]!.skillLevel, 5);
  s.bots.push({ name: 'Pip', tier: 3, ci: null, skill: 'merge', skillLevel: 5, retrainUntil: 0 });
  s.bots.push({ name: 'Nova', tier: 3, ci: null, skill: 'build', skillLevel: 5, retrainUntil: 0 });
  s.bots.push({ name: 'Juno', tier: 3, ci: null, skill: 'ship', skillLevel: 5, retrainUntil: 0 });
  assert.equal(a.buyAgents(s, 'max'), true);
  assert.equal(s.agents, 10);
});

test('each bot tracks its own last AI Chat reply and never repeats it, even across bots or save/load', () => {
  const s = shipped();
  s.shares = 1e9;
  assert.ok(a.buyHardware(s, 'nodes'));
  assert.ok(a.buyHardware(s, 'seats'));
  // Force alternating bots: Byte (0.0), Pip (0.9), Byte (0.0), Pip (0.9)...
  // with fixed reply index 0 so without lastReply tracking a bot would repeat immediately.
  const seq = [0.0, 0.0, 0.9, 0.0, 0.0, 0.0, 0.9, 0.0];
  let idx = 0;
  const rng = () => seq[idx++ % seq.length]!;

  sendChat(s, 'hi 1', T0, rng);
  const byteFirst = s.bots[0]!.lastReply!;
  assert.ok(byteFirst);

  sendChat(s, 'hi 2', T0, rng);
  const pipFirst = s.bots[1]!.lastReply!;
  assert.ok(pipFirst);

  // Simulate chat trim and save/load round-trip.
  s.chat = [];
  const loaded = decodeSave(encodeSave(s))!;
  assert.equal(loaded.bots[0]!.lastReply, byteFirst);
  assert.equal(loaded.bots[1]!.lastReply, pipFirst);

  // Byte replies again -> must not equal byteFirst!
  sendChat(loaded, 'hi 3', T0, rng);
  assert.notEqual(loaded.bots[0]!.lastReply, byteFirst);

  // Pip replies again -> must not equal pipFirst!
  sendChat(loaded, 'hi 4', T0, rng);
  assert.notEqual(loaded.bots[1]!.lastReply, pipFirst);
});

test('existing 0.3.2 saves load without losing bots, upgrades, or progress', () => {
  const s = shipped();
  // Simulate a 0.3.2 save: 2nd bot already owned on 1 CI with 0 Node Links, NPU owned below stage 80, no tapCount/lastReply.
  s.hw.seats = 1;
  s.bots.push({ name: 'Pip', tier: 1, ci: null, skill: 'front', skillLevel: 2, retrainUntil: 0 });
  s.hw.npu = 5;
  s.tools.lint = 3;
  const raw = JSON.parse(JSON.stringify(s));
  delete raw.tapCount;
  const loaded = decodeSave(encodeSave(raw))!;
  assert.equal(loaded.tapCount, 0);
  assert.equal(loaded.bots.length, 2, 'keeps existing idle bot');
  assert.equal(loaded.bots[1]!.tier, 1);
  assert.equal(loaded.bots[1]!.skillLevel, 2);
  assert.equal(loaded.hw.npu, 5);
  assert.equal(loaded.tools.lint, 3);
});

test('Agent Skills speed up only their own two stages, per level, and train without a stage gate', () => {
  const s = shipped();
  s.clicks = s.shares = 1e6;
  assert.equal(Math.min(...s.stageLevels), 0);
  assert.ok(a.trainSkill(s, 0, 'front'), 'skills train from the start');
  const bot = s.bots[0]!;
  const w = STAGES.map((st) => st.weight);
  const b1 = 1 + SKILL_BONUS;
  const b5 = 1 + 5 * SKILL_BONUS;
  assert.deepEqual(
    stageGains(s, [bot]).map((g) => +g.toFixed(4)),
    w.map((wt, i) => +(wt * (i === 0 || i === 1 ? b1 : 1)).toFixed(4)),
  );
  bot.skillLevel = 5;
  assert.deepEqual(
    stageGains(s, [bot]).map((g) => +g.toFixed(4)),
    w.map((wt, i) => +(wt * (i === 0 || i === 1 ? b5 : 1)).toFixed(4)),
  );
  bot.skill = 'ship';
  assert.deepEqual(
    stageGains(s, [bot]).map((g) => +g.toFixed(4)),
    w.map((wt, i) => +(wt * (i === 4 || i === 7 ? b5 : 1)).toFixed(4)),
  );
  near(tapWork(s), 1);
  // Sanity: STAGE_WEIGHT_STEP is positive
  assert.ok(STAGE_WEIGHT_STEP > 0);
});

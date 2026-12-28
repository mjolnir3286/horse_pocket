import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as a from './actions.ts';
import { emptyBars, feed, fullBars, overall, unitsPerCycle } from './cascade.ts';
import { BOT_COLORS, CPU_BONUS, EDITION_CYCLES, NEW_APP_CYCLES, SKILL_BONUS, STAGE_BAR_MAX, STAGE_WEIGHT_STEP, STAGES, stageMaxLevel, TOOL_BONUS, LOG_LIMIT } from './config.ts';
import { decodeSave, encodeSave } from './data.ts';
import { bucketCycles, bucketFraction, stageMultiplier, stageWeight } from './economy.ts';
import { logLine } from './engine.ts';
import { foundStudio, newGame } from './state.ts';
import { advanceTutorial, aimAtNewApp, grantTutorialSlot } from './tutorial.ts';
import { BOT_LOG_LINES, LOG_THROTTLE_MS, logBotBurst, logUserTap, USER_LOG_LINES } from './terminalLog.ts';
import type { Bot, GameState } from './types.ts';

const T0 = new Date(2026, 0, 10, 12).getTime();
const emblem = { shape: 0, frame: 0, glyph: 0, color: 0, back: 9 };
const near = (a: number, b: number, msg?: string, eps = 1e-6) =>
  assert.ok(Math.abs(a - b) < eps, msg ?? `${a} != ${b}`);

function setup(): GameState {
  const s = newGame(T0);
  foundStudio(s, 'Cycle Labs', emblem, () => 0);
  s.tutorial = -1;
  return s;
}

test('starting stage weights match spec and cap cleanly at 1.00', () => {
  assert.deepEqual(
    STAGES.map((st) => st.weight),
    [1.0, 0.7, 0.9, 0.6, 0.9, 0.45, 0.35, 0.55],
  );
  const s = setup();
  for (let i = 0; i < STAGES.length; i++) {
    near(stageWeight(s, i), STAGES[i]!.weight);
    const max = stageMaxLevel(i);
    s.stageLevels[i] = max;
    near(stageWeight(s, i), 1.0);
    s.stageLevels[i] = max + 50;
    near(stageWeight(s, i), 1.0);
  }
  // Debug (0.35) takes 260 levels of +0.0025 to reach 1.00.
  assert.equal(stageMaxLevel(6), 260);
  assert.equal(STAGE_WEIGHT_STEP, 0.0025);
});

test('multi-cycle feed carries overflow into the next cycle and stops cleanly at N', () => {
  const gains = STAGES.map((st) => st.weight);
  const upc = unitsPerCycle(gains);
  near(upc, STAGE_BAR_MAX / 0.35);

  const bars = emptyBars();
  // Feed 2.5 cycles into a 4-cycle build
  const r1 = feed(bars, 0, 4, gains, upc * 2.5);
  assert.equal(r1.cycles, 2);
  near(r1.used, upc * 2.5);
  near(bars[6]!, 50, 'Debug bar halfway through cycle 3');
  assert.ok(overall(bars, r1.cycles, 4) > 0.5 && overall(bars, r1.cycles, 4) < 0.75);

  // Feed 10 cycles worth — should stop at 4 cycles and report exact remaining units used
  const r2 = feed(bars, r1.cycles, 4, gains, upc * 10);
  assert.equal(r2.cycles, 4);
  near(r2.used, upc * 1.5, 'exact remaining units', 1e-4);
  assert.deepEqual(bars, fullBars());
  assert.equal(overall(bars, r2.cycles, 4), 1);
});

test('CPU, Dev Tool, and Agent Skill upgrades affect ONLY their own two stages', () => {
  // CPU pairs: clock -> [0,1], cache -> [2,3], bus -> [5,6], api -> [4,7]
  const cpuPairs: [keyof GameState['hw'], [number, number]][] = [
    ['clock', [0, 1]],
    ['cache', [2, 3]],
    ['bus', [5, 6]],
    ['api', [4, 7]],
  ];
  for (const [key, pair] of cpuPairs) {
    const s = setup();
    s.hw[key] = 10;
    for (let i = 0; i < STAGES.length; i++) {
      const expected = pair.includes(i) ? 1 + 10 * CPU_BONUS : 1;
      near(stageMultiplier(s, [], i), expected, `CPU ${key} stage ${i}`);
    }
  }

  // Dev Tool pairs: lint -> [0,1], diff -> [2,3], buildCache -> [5,6], canary -> [4,7]
  const toolPairs: [keyof GameState['tools'], [number, number]][] = [
    ['lint', [0, 1]],
    ['diff', [2, 3]],
    ['buildCache', [5, 6]],
    ['canary', [4, 7]],
  ];
  for (const [key, pair] of toolPairs) {
    const s = setup();
    s.tools[key] = 10;
    for (let i = 0; i < STAGES.length; i++) {
      const expected = pair.includes(i) ? 1 + 10 * TOOL_BONUS : 1;
      near(stageMultiplier(s, [], i), expected, `Tool ${key} stage ${i}`);
    }
  }

  // Agent Skill pairs: front -> [0,1], merge -> [2,3], build -> [5,6], ship -> [4,7]
  const skillPairs: [Bot['skill'], [number, number]][] = [
    ['front', [0, 1]],
    ['merge', [2, 3]],
    ['build', [5, 6]],
    ['ship', [4, 7]],
  ];
  for (const [skill, pair] of skillPairs) {
    const s = setup();
    const bot: Bot = { name: 'Byte', tier: 0, ci: 0, skill, skillLevel: 4, retrainUntil: 0 };
    for (let i = 0; i < STAGES.length; i++) {
      const expected = pair.includes(i) ? 1 + 4 * SKILL_BONUS : 1;
      near(stageMultiplier(s, [bot], i), expected, `Skill ${skill} stage ${i}`);
    }
  }
});

test('tutorial 9-tap first app finishes unchanged, unlocks 2nd slot, and retargets CI 1 to new', () => {
  const s = newGame(T0);
  foundStudio(s, 'Tut Labs', emblem, () => 0);
  const ui = { tab: 'terminal', upgradeTab: 'pipeline', selectedBot: null };
  // 8 ENTER taps fill the 8 stages during tutorial steps 0..1 (+ 1 tap to ship = 9 taps total)
  let taps = 0;
  while (s.tutorial <= 1 && taps < 20) {
    a.pressEnter(s, 0, T0 + taps * 500);
    advanceTutorial(s, ui);
    taps++;
  }
  assert.equal(taps, 8);
  assert.equal(s.newCycles, bucketCycles(s, 'new'));
  assert.deepEqual(s.newBars, fullBars());
  assert.ok(a.shipApp(s, { name: 'First', genre: 'tool', accent: 0, emblem }, T0 + 5000));
  advanceTutorial(s, ui);
  // Walk the remaining tutorial steps through buy-code (step 9)
  while (s.tutorial >= 0) {
    if (s.tutorial === 6) { a.toggleAssign(s, 0, 0); advanceTutorial(s, ui); }
    else if (s.tutorial === 9) { s.clicks = 1000; a.buyStage(s, 0); advanceTutorial(s, ui); grantTutorialSlot(s); aimAtNewApp(s); }
    else s.tutorial += 1;
  }
  assert.equal(s.hw.slots, 1); // 2 total slots (base 1 + 1 free)
  assert.equal(s.cis[0]!.target, 'new');
});

test('terminal log pools have 30 user & 30 bot lines and throttle to ~3 lines/s', () => {
  assert.equal(USER_LOG_LINES.length, 30);
  assert.equal(BOT_LOG_LINES.length, 30);
  assert.ok(USER_LOG_LINES.every((l) => l.length > 0));
  assert.ok(BOT_LOG_LINES.every((l) => l.length > 0));
  assert.ok(BOT_COLORS.length >= 8);

  const s = setup();
  s.log = [];
  logUserTap(s, T0, () => 0);
  assert.equal(s.log.length, 1);
  // Within throttle window -> suppressed
  logUserTap(s, T0 + LOG_THROTTLE_MS - 10, () => 0.5);
  assert.equal(s.log.length, 1);
  // After throttle window -> emitted
  logBotBurst(s, 'Byte', T0 + LOG_THROTTLE_MS, () => 0);
  assert.equal(s.log.length, 2);
  assert.ok(s.log[1]!.startsWith('Byte: '));
});

test('pipeline 5 round-trip preserves bars, cycles, and clamped stage levels', () => {
  const s = setup();
  s.apps = [{
    id: 'app1', name: 'App1', genre: 'tool', style: 0, accent: 0, emblem, edition: 0,
    bars: [80, 56, 72, 48, 72, 36, 28, 44], cycles: 123,
    hype: 1, boostUntil: 0, freeBoost: false, bugsFound: [], shareBugs: 0, nextShareBugAt: 0,
  }];
  s.nextAppId = 2;
  s.newCycles = 12;
  s.newBars = [50, 35, 45, 30, 45, 22.5, 17.5, 27.5];
  s.stageLevels = [99, 10, 10, 10, 10, 10, 10, 10];
  const loaded = decodeSave(encodeSave(s))!;
  assert.equal(loaded.apps[0]!.cycles, 123);
  assert.deepEqual(loaded.apps[0]!.bars, s.apps[0]!.bars);
  assert.equal(loaded.newCycles, 12);
  assert.equal(loaded.stageLevels[0], stageMaxLevel(0));
  near(bucketFraction(loaded, 'app1'), bucketFraction(s, 'app1'));
  assert.equal(NEW_APP_CYCLES.length, 12);
  assert.equal(EDITION_CYCLES.length, 3);
});

test('terminal log keeps only LOG_LIMIT lines, the number visible on a phone', () => {
  assert.equal(LOG_LIMIT, 15);
  const s = setup();
  s.log = [];
  for (let i = 0; i < 40; i++) logUserTap(s, T0 + i * LOG_THROTTLE_MS, () => 0);
  assert.equal(s.log.length, LOG_LIMIT);
  for (let i = 0; i < 40; i++) logLine(s, 'line ' + i);
  assert.equal(s.log.length, LOG_LIMIT);
  assert.equal(s.log.at(-1), 'line 39');
});

test('the terminal log is not saved, and an older save that carries one loads with an empty log and keeps its progress', () => {
  const s = setup();
  s.clicks = 4321;
  s.log = ['git status --short', 'Byte: refactoring auth module…'];
  const blob = encodeSave(s);
  const json = JSON.parse(Buffer.from(blob.split('.')[1]!, 'base64').toString()) as Record<string, unknown>;
  assert.ok(!('log' in json), 'log left out of the save');
  const loaded = decodeSave(blob)!;
  assert.deepEqual(loaded.log, []);
  assert.equal(loaded.clicks, 4321);
  // An older save that still carries a log loads fine, ignores the log and keeps everything else.
  json.log = ['old line 1', 'old line 2'];
  const body = Buffer.from(JSON.stringify(json)).toString('base64');
  let h = 0x811c9dc5;
  for (const ch of 'vibeco:' + body) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193); }
  const fromOld = decodeSave(`VC1.${body}.${(h >>> 0).toString(16).padStart(8, '0')}`);
  assert.ok(fromOld);
  assert.deepEqual(fromOld.log, []);
  assert.equal(fromOld.clicks, 4321);
  assert.equal(fromOld.studio?.name, loaded.studio?.name);
  assert.deepEqual(fromOld.stageLevels, loaded.stageLevels);
});

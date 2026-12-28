import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as a from './actions.ts';
import { overall } from './cascade.ts';
import { decodeSave, encodeSave } from './data.ts';
import { appSlots, bucketCycles, bucketFraction, hwCost } from './economy.ts';
import { aimAtNewApp, advanceTutorial, grantTutorialSlot } from './tutorial.ts';
import { foundStudio, newGame } from './state.ts';
import type { GameState } from './types.ts';

const T0 = new Date(2026, 0, 10, 12).getTime();
const emblem = { shape: 0, frame: 0, glyph: 0, color: 0, back: 9 };
const input = { name: 'BitCalc', genre: 'tool' as const, accent: 0, emblem };

function founded(): GameState {
  const s = newGame(T0);
  foundStudio(s, 'Test Labs', emblem, () => 0);
  return s;
}

/** Plays the tutorial the way the app does: each action advances it, and the end grants the second slot. */
function playTutorial(skip = false): GameState {
  const s = founded();
  const ui = { tab: 'terminal', upgradeTab: 'pipeline', selectedBot: 0 as number | null };
  const step = (change: (s: GameState) => unknown) => {
    const inTutorial = s.tutorial >= 0;
    change(s);
    if (inTutorial) advanceTutorial(s, ui);
    grantTutorialSlot(s);
    if (inTutorial && s.tutorial < 0) aimAtNewApp(s);
  };
  let guard = 0;
  while (s.tutorial >= 0 && guard++ < 100) {
    if (skip && s.tutorial >= 3) { step((x) => (x.tutorial = -1)); break; }
    if (s.tutorial <= 1) step((x) => a.pressEnter(x, 0, T0));
    else if (s.tutorial === 2) step((x) => a.shipApp(x, input, T0));
    else if (s.tutorial === 6) step((x) => a.toggleAssign(x, 0, 0));
    else if (s.tutorial === 9) step((x) => a.buyStage(x, 0));
    else step((x) => (x.tutorial += 1));
  }
  return s;
}

test('after the tutorial the studio has 2 App Slots and CI 1 builds a new \'88 app that moves within a few taps', () => {
  for (const skip of [false, true]) {
    const s = playTutorial(skip);
    assert.equal(s.tutorial, -1);
    assert.equal(s.apps.length, 1);
    assert.equal(appSlots(s), 2);
    assert.equal(s.cis[0]!.target, 'new');
    assert.ok(bucketCycles(s, 'new') > 1);
    for (let i = 0; i < 5; i++) assert.ok(a.pressEnter(s, 0, T0));
    assert.ok(s.newBars[0]! >= 5, 'Write Code bar visibly moves after 5 taps');
    assert.ok(bucketFraction(s, 'new') > 0);
  }
});

test('the App Slots upgrade starts at slot 3 and keeps its prices', () => {
  const s = playTutorial();
  assert.equal(hwCost(s, 'slots'), 1500);
  s.hw.slots = 2;
  assert.equal(hwCost(s, 'slots'), 6000);
});

/** Encodes a save the way an older version wrote it, with its own pipeline marker. */
function oldBlob(s: GameState, pipeline: number | undefined, change: (raw: Record<string, unknown>) => void = () => {}): string {
  const raw: Record<string, unknown> = JSON.parse(JSON.stringify(s));
  if (pipeline === undefined) delete raw.pipeline;
  else raw.pipeline = pipeline;
  change(raw);
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(raw))) binary += String.fromCharCode(byte);
  const body = btoa(binary);
  let h = 0x811c9dc5;
  for (const ch of 'vibeco:' + body) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193);
  }
  return `VC1.${body}.${(h >>> 0).toString(16).padStart(8, '0')}`;
}

test('a 0.3.2 save with a build in progress keeps its completion', () => {
  const s = founded();
  s.tutorial = -1;
  s.apps = [{ id: 'app1', name: 'App1', genre: 'tool', style: 0, accent: 0, emblem, edition: 0, bars: [1.92, 2, 2, 2, 0, 5, 2, 4], cycles: 0, hype: 1, boostUntil: 0, freeBoost: false, bugsFound: [], shareBugs: 0, nextShareBugAt: 0 }];
  s.nextAppId = 2;
  s.cis = [{ target: 'app1' }];
  const loaded = decodeSave(oldBlob(s, 3))!;
  const fraction = overall(loaded.apps[0]!.bars, loaded.apps[0]!.cycles, bucketCycles(loaded, 'app1'));
  assert.ok(Math.abs(fraction - 0.551) < 0.002, 'loaded at ' + fraction);
  // Loading it again (now a 0.3.4 pipeline 5 save) keeps the same progress.
  const again = decodeSave(encodeSave(loaded))!;
  assert.ok(Math.abs(overall(again.apps[0]!.bars, again.apps[0]!.cycles, bucketCycles(again, 'app1')) - fraction) < 1e-9);
});

test('a 0.3.2 new-app build in progress keeps its completion, and a finished odometer build stays finished', () => {
  const s = founded();
  s.tutorial = -1;
  s.hw.slots = 1;
  s.newBars = [1, 0, 1, 1, 0, 1, 1, 0];
  const loaded = decodeSave(oldBlob(s, 3))!;
  const f = overall(loaded.newBars, loaded.newCycles, bucketCycles(loaded, 'new'));
  assert.ok(f > 0.05 && f < 0.95, 'new app loaded at ' + f);

  const done = founded();
  done.tutorial = -1;
  done.apps = [{ id: 'app1', name: 'App1', genre: 'tool', style: 0, accent: 0, emblem, edition: 0, hype: 1, boostUntil: 0, freeBoost: false, bugsFound: [], shareBugs: 0, nextShareBugAt: 0, cycles: 0, bars: [0, 0, 0, 0, 0, 0, 0, 99], cycles: 0 }];
  done.nextAppId = 2;
  const loadedDone = decodeSave(oldBlob(done, 3))!;
  assert.equal(overall(loadedDone.apps[0]!.bars, loadedDone.apps[0]!.cycles, bucketCycles(loadedDone, 'app1')), 1);
});

test('existing saves past the tutorial with 1 App Slot get the free second slot; bought slots stay', () => {
  const s = founded();
  s.tutorial = -1;
  s.apps = [{ id: 'app1', name: 'App1', genre: 'tool', style: 0, accent: 0, emblem, edition: 0, bars: [0, 0, 0, 0, 0, 0, 0, 0], cycles: 0, hype: 1, boostUntil: 0, freeBoost: false, bugsFound: [], shareBugs: 0, nextShareBugAt: 0 }];
  s.nextAppId = 2;
  s.cis = [{ target: 'app1' }];
  s.shares = 42;
  const loaded = decodeSave(encodeSave(s))!;
  assert.equal(appSlots(loaded), 2);
  assert.equal(loaded.shares, 42);
  // A loaded save keeps its CI target.
  assert.equal(loaded.cis[0]!.target, 'app1');

  const bought = decodeSave(encodeSave({ ...s, hw: { ...s.hw, slots: 3 } }))!;
  assert.equal(bought.hw.slots, 3);

  const mid = decodeSave(encodeSave({ ...s, tutorial: 5 }))!;
  assert.equal(mid.hw.slots, 0);
});

test('a 0.3.3 save (pipeline 4) migrates its completion fraction to pipeline 5 cycles', () => {
  const s = founded();
  s.tutorial = -1;
  s.hw.slots = 1;
  s.apps = [{ id: 'app1', name: 'App1', genre: 'tool', style: 0, accent: 0, emblem, edition: 0, bars: [145000, 145000, 1000, 0, 0, 0, 0, 0], cycles: 0, hype: 1, boostUntil: 0, freeBoost: false, bugsFound: [], shareBugs: 0, nextShareBugAt: 0 }];
  s.nextAppId = 2;
  // Total 0.3.3 cap for edition 0: 290_000 * (1+1+1+1.25+1.25+1.5+1.75+1.5) = 2_972_500; done = 291_000 -> ~0.0979
  const loaded = decodeSave(oldBlob(s, 4))!;
  const frac = overall(loaded.apps[0]!.bars, loaded.apps[0]!.cycles, bucketCycles(loaded, 'app1'));
  assert.ok(Math.abs(frac - 291_000 / 2_972_500) < 0.001, 'migrated fraction: ' + frac);
  assert.ok(loaded.apps[0]!.bars.every((b) => b >= 0 && b <= 100));
});

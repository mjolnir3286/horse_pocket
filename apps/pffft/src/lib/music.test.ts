import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BARS, BPM, GAMEPLAY_LEVEL, LOOP_STEPS, MENU_LEVEL, STEPS_PER_BAR, buildScore, midiToFreq, musicState, targetLevel } from './music.ts';

test('the score is an upbeat 16-bar loop with a lead, oom-pah bass and sparkle', () => {
  assert.equal(BARS, 16);
  assert.ok(BPM >= 124 && BPM <= 132, 'BPM ' + BPM);
  const score = buildScore();
  for (const voice of ['lead', 'bass', 'pah', 'arp'] as const) assert.ok(score.some((n) => n.voice === voice), voice);
  for (const n of score) {
    assert.ok(n.step >= 0 && n.step < LOOP_STEPS, 'starts inside the loop');
    assert.ok(n.step + n.length <= LOOP_STEPS, 'ends inside the loop');
    assert.ok(n.midi >= 28 && n.midi <= 96, 'midi ' + n.midi);
    assert.ok(n.gain > 0 && n.gain <= 0.3, 'quiet voice gain');
  }
  for (let bar = 0; bar < BARS; bar++) {
    const inBar = (voice: string, beat: number) =>
      score.some((n) => n.voice === voice && n.step === bar * STEPS_PER_BAR + beat * 4);
    assert.ok(inBar('bass', 0) && inBar('bass', 2), 'oom on beats 1 and 3 of bar ' + bar);
    assert.ok(inBar('pah', 1) && inBar('pah', 3), 'pah on beats 2 and 4 of bar ' + bar);
  }
});

test('the tune is in F major', () => {
  const fMajor = new Set([0, 2, 4, 5, 7, 9, 10]);
  for (const n of buildScore()) assert.ok(fMajor.has(((n.midi % 12) + 12) % 12), 'midi ' + n.midi);
});

test('midi notes map to frequencies', () => {
  assert.equal(Math.round(midiToFreq(69)), 440);
  assert.equal(Math.round(midiToFreq(77)), 698);
});

test('music waits for the first tap, pauses while hidden, and stops when turned off', () => {
  assert.equal(musicState({ enabled: true, unlocked: false, hidden: false }), 'waiting');
  assert.equal(musicState({ enabled: true, unlocked: true, hidden: false }), 'playing');
  assert.equal(musicState({ enabled: true, unlocked: true, hidden: true }), 'hidden');
  assert.equal(musicState({ enabled: false, unlocked: true, hidden: false }), 'off');
  assert.equal(musicState({ enabled: false, unlocked: false, hidden: true }), 'off');
});

test('gameplay ducks the music to about 35-40% of the menu level', () => {
  assert.equal(targetLevel(false), MENU_LEVEL);
  assert.equal(targetLevel(true), GAMEPLAY_LEVEL);
  const ratio = GAMEPLAY_LEVEL / MENU_LEVEL;
  assert.ok(ratio >= 0.35 && ratio <= 0.4, 'ratio ' + ratio);
});

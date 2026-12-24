import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BARS, GAMEPLAY_LEVEL, LOOP_STEPS, MENU_LEVEL, STEPS_PER_BAR, buildScore, midiToFreq, musicState, targetLevel } from './music.ts';

test('the score is a 16-bar loop with lead, bass and arpeggio in a low register', () => {
  assert.equal(BARS, 16);
  const score = buildScore();
  for (const voice of ['lead', 'bass', 'arp'] as const) assert.ok(score.some((n) => n.voice === voice), voice);
  for (const n of score) {
    assert.ok(n.step >= 0 && n.step < LOOP_STEPS, 'starts inside the loop');
    assert.ok(n.step + n.length <= LOOP_STEPS, 'ends inside the loop');
    assert.ok(n.midi >= 28 && n.midi <= 84, 'midi ' + n.midi);
    assert.ok(n.gain > 0 && n.gain <= 0.3, 'quiet voice gain');
  }
  for (let bar = 0; bar < BARS; bar++) {
    assert.ok(score.some((n) => n.voice === 'bass' && n.step >= bar * STEPS_PER_BAR && n.step < (bar + 1) * STEPS_PER_BAR));
  }
});

test('midi notes map to frequencies', () => {
  assert.equal(Math.round(midiToFreq(69)), 440);
  assert.equal(Math.round(midiToFreq(62)), 294);
});

test('music waits for the first tap, pauses while hidden, and stops when turned off', () => {
  assert.equal(musicState({ enabled: true, unlocked: false, hidden: false }), 'waiting');
  assert.equal(musicState({ enabled: true, unlocked: true, hidden: false }), 'playing');
  assert.equal(musicState({ enabled: true, unlocked: true, hidden: true }), 'hidden');
  assert.equal(musicState({ enabled: false, unlocked: true, hidden: false }), 'off');
  assert.equal(musicState({ enabled: false, unlocked: false, hidden: true }), 'off');
});

test('gameplay ducks the music to about 40% of the menu level', () => {
  assert.equal(targetLevel(false), MENU_LEVEL);
  assert.equal(targetLevel(true), GAMEPLAY_LEVEL);
  const ratio = GAMEPLAY_LEVEL / MENU_LEVEL;
  assert.ok(ratio >= 0.35 && ratio <= 0.45, 'ratio ' + ratio);
});

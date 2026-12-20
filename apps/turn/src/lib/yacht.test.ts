import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FRESH_TURN, canHold, closeToHand, matchesHand, tapRollArea, toggleHold, turnOver, yachtReference, type YachtTurn } from './yacht.ts';
import { scripted } from './testRandom.ts';

const landed = (dice: number[], rolls: number, held = [false, false, false, false, false]): YachtTurn => ({ rolls, dice, held });

test('three-roll turn: rolls, holds, stays after roll 3, tap resets, next tap rolls', () => {
  let turn = FRESH_TURN;
  assert.equal(canHold(turn), false);
  let step = tapRollArea(turn, scripted([0, 1, 2, 3, 4]));
  assert.equal(step.rolled, true);
  turn = step.turn;
  assert.deepEqual(turn.dice, [1, 2, 3, 4, 5]);
  assert.equal(turn.rolls, 1);
  assert.equal(canHold(turn), true);

  turn = toggleHold(turn, 4);
  turn = toggleHold(turn, 0);
  assert.deepEqual(turn.held, [true, false, false, false, true]);
  turn = toggleHold(turn, 0);
  assert.deepEqual(turn.held, [false, false, false, false, true]);

  turn = tapRollArea(turn, scripted([5, 5, 5, 5])).turn;
  assert.deepEqual(turn.dice, [6, 6, 6, 6, 5]);
  assert.equal(turn.rolls, 2);

  turn = tapRollArea(turn, scripted([0, 0, 0, 0])).turn;
  assert.deepEqual(turn.dice, [1, 1, 1, 1, 5]);
  assert.equal(turn.rolls, 3);
  assert.equal(turnOver(turn), true);
  assert.equal(canHold(turn), false);
  assert.equal(toggleHold(turn, 0), turn);

  // The tap after roll 3 resets without rolling.
  step = tapRollArea(turn, scripted([]));
  assert.equal(step.rolled, false);
  assert.deepEqual(step.turn, FRESH_TURN);

  // The next tap starts roll 1 of the new turn.
  step = tapRollArea(step.turn, scripted([2, 2, 2, 2, 2]));
  assert.equal(step.rolled, true);
  assert.equal(step.turn.rolls, 1);
  assert.deepEqual(step.turn.dice, [3, 3, 3, 3, 3]);
});

test('holding every die keeps them all on the reroll', () => {
  let turn = landed([2, 3, 4, 5, 6], 1);
  for (let i = 0; i < 5; i++) turn = toggleHold(turn, i);
  turn = tapRollArea(turn, scripted([])).turn;
  assert.deepEqual(turn.dice, [2, 3, 4, 5, 6]);
  assert.equal(turn.rolls, 2);
});

test('matched hands', () => {
  assert.deepEqual(yachtReference(landed([1, 1, 3, 4, 6], 1)).matched, ['Pair']);
  assert.deepEqual(yachtReference(landed([1, 1, 3, 3, 6], 3)).matched, ['Pair', 'Two Pair']);
  assert.deepEqual(yachtReference(landed([4, 4, 4, 2, 6], 3)).matched, ['Pair', 'Three of a Kind']);
  assert.deepEqual(yachtReference(landed([3, 3, 3, 5, 5], 3)).matched, ['Pair', 'Two Pair', 'Three of a Kind', 'Full House']);
  assert.deepEqual(yachtReference(landed([6, 6, 6, 6, 2], 3)).matched, ['Pair', 'Three of a Kind', 'Four of a Kind']);
  assert.deepEqual(yachtReference(landed([2, 2, 2, 2, 2], 3)).matched, ['Pair', 'Three of a Kind', 'Four of a Kind', 'Five of a Kind']);
  assert.deepEqual(yachtReference(landed([4, 1, 3, 2, 6], 3)).matched, ['Small Straight']);
  assert.deepEqual(yachtReference(landed([5, 1, 3, 2, 4], 3)).matched, ['Small Straight', 'Large Straight']);
  assert.deepEqual(yachtReference(landed([2, 3, 4, 5, 6], 3)).matched, ['Small Straight', 'Large Straight']);
  assert.equal(matchesHand('Small Straight', [1, 3, 5, 6, 6]), false);
});

test('close target hands on rolls 1 and 2, none after roll 3', () => {
  assert.deepEqual(yachtReference(landed([1, 1, 3, 4, 6], 1)).close, ['Two Pair', 'Three of a Kind', 'Small Straight']);
  assert.deepEqual(yachtReference(landed([4, 4, 4, 2, 6], 2)).close, ['Two Pair', 'Full House', 'Four of a Kind']);
  assert.deepEqual(yachtReference(landed([1, 1, 3, 3, 6], 1)).close, ['Three of a Kind', 'Full House']);
  assert.deepEqual(yachtReference(landed([6, 6, 6, 6, 2], 1)).close, ['Five of a Kind']);
  assert.deepEqual(yachtReference(landed([1, 2, 3, 5, 5], 1)).close, ['Two Pair', 'Three of a Kind', 'Small Straight', 'Large Straight']);
  assert.deepEqual(yachtReference(landed([1, 2, 3, 4, 6], 2)).close, ['Large Straight']);
  assert.deepEqual(yachtReference(landed([6, 6, 6, 6, 2], 1)).close.includes('Two Pair'), false);
  assert.equal(closeToHand('Pair', [1, 2, 3, 4, 6]), false);
  assert.deepEqual(yachtReference(landed([1, 1, 3, 4, 6], 3)).close, []);
  assert.deepEqual(yachtReference(FRESH_TURN), { matched: [], close: [] });
});

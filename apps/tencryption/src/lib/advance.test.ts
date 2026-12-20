import assert from 'node:assert/strict';
import { test } from 'node:test';
import { firstOccurrence, nextOpenInMessage } from './advance.ts';

const none = new Set<string>();

test('starts at the first cipher letter in the message', () => {
  assert.deepEqual(nextOpenInMessage('XQZA PLM.', {}, none, -1), { letter: 'X', index: 0 });
  // Leading marks are skipped.
  assert.deepEqual(nextOpenInMessage('"XQZ"', {}, none, -1), { letter: 'X', index: 1 });
});

test('advances to the next letter mid-word', () => {
  const cipher = 'XQZA PLM.';
  assert.deepEqual(nextOpenInMessage(cipher, { X: 'T' }, none, 0), { letter: 'Q', index: 1 });
  assert.deepEqual(nextOpenInMessage(cipher, { X: 'T', Q: 'H' }, none, 1), { letter: 'Z', index: 2 });
});

test('skips spaces and punctuation', () => {
  const cipher = 'XQZA PLM.';
  assert.deepEqual(nextOpenInMessage(cipher, { A: 'E' }, none, 3), { letter: 'P', index: 5 });
});

test('skips already-assigned and locked letters', () => {
  const cipher = 'ABCDE FG';
  const locked = new Set(['C']);
  assert.deepEqual(nextOpenInMessage(cipher, { B: 'Q', E: 'Z' }, locked, 0), { letter: 'D', index: 3 });
  // A locked letter with no guess entry is still skipped.
  assert.deepEqual(nextOpenInMessage('AB', {}, new Set(['A']), -1), { letter: 'B', index: 1 });
});

test('skips other occurrences of a letter that was just assigned', () => {
  // Assigning A at index 0 also solves A at index 2, so the next stop is B.
  assert.deepEqual(nextOpenInMessage('ABA C', { A: 'T' }, none, 0), { letter: 'B', index: 1 });
  assert.deepEqual(nextOpenInMessage('ABACA', { A: 'T' }, none, 1), { letter: 'C', index: 3 });
});

test('wraps around to the start of the message', () => {
  const cipher = 'XQZA PLM.';
  // Cursor on the last letter; X and Q earlier are still open.
  assert.deepEqual(nextOpenInMessage(cipher, { Z: 'A', A: 'B', P: 'C', L: 'D', M: 'E' }, none, 7), { letter: 'X', index: 0 });
  // Only an earlier letter is left.
  assert.deepEqual(nextOpenInMessage('ABC', { B: 'X', C: 'Y' }, none, 2), { letter: 'A', index: 0 });
});

test('returns null when every letter is assigned or locked', () => {
  assert.equal(nextOpenInMessage('ABC A', { A: 'X', B: 'Y' }, new Set(['C']), 0), null);
  assert.equal(nextOpenInMessage('ABC', { A: 'X', B: 'Y', C: 'Z' }, none, -1), null);
  assert.equal(nextOpenInMessage('... !!', {}, none, -1), null);
  assert.equal(nextOpenInMessage('', {}, none, -1), null);
});

test('wraps back to the cursor when it is the only open letter', () => {
  assert.deepEqual(nextOpenInMessage('ABC', { A: 'X', C: 'Z' }, none, 1), { letter: 'B', index: 1 });
});

test('typing through a word follows message order, not alphabetical order', () => {
  const cipher = 'ZQJ XBV';
  const guess: Record<string, string> = {};
  const seen: string[] = [];
  let cursor = -1;
  for (let i = 0; i < 6; i++) {
    const spot = nextOpenInMessage(cipher, guess, none, cursor);
    assert.ok(spot);
    seen.push(spot.letter);
    guess[spot.letter] = 'A';
    cursor = spot.index;
  }
  assert.deepEqual(seen, ['Z', 'Q', 'J', 'X', 'B', 'V']);
  assert.equal(nextOpenInMessage(cipher, guess, none, cursor), null);
});

test('first occurrence finds where a letter starts in the message', () => {
  assert.equal(firstOccurrence('XQZA PLA.', 'A'), 3);
  assert.equal(firstOccurrence('XQZ', 'K'), -1);
});

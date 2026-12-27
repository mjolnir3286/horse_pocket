import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextBotSelection, tapKeepsBotSelection } from './botSelect.ts';

const target = (...matches: string[]) => ({ closest: (selector: string) => (matches.includes(selector) ? {} : null) });

test('tapping a bot selects it, tapping it again deselects, and another bot switches', () => {
  assert.equal(nextBotSelection(null, 2), 2);
  assert.equal(nextBotSelection(2, 2), null);
  assert.equal(nextBotSelection(2, 3), 3);
});

test('only bots, CI pipelines and the tutorial panels keep a selected bot', () => {
  assert.equal(tapKeepsBotSelection(target('[data-tut^="bot-"]')), true);
  assert.equal(tapKeepsBotSelection(target('.vc-ci')), true);
  assert.equal(tapKeepsBotSelection(target('.vc-coach > i')), true);
  assert.equal(tapKeepsBotSelection(target()), false);
  assert.equal(tapKeepsBotSelection(null), false);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MOVE_NOTICE, formatMoveTime, moveNoticeState, moveNoticeText } from '../src/core/moveNotice.ts';

const OLD = 'mjolnir3286.github.io';

test('the move time is 9:00 pm EST on 4 December 2026', () => {
  assert.equal(new Date(MOVE_NOTICE.at).toISOString(), '2026-12-05T02:00:00.000Z');
  assert.match(formatMoveTime(MOVE_NOTICE.at, 'en-US'), /\d{1,2}:\d{2}\s?(AM|PM)/);
});

test('shows before the move, then "after" while it runs late, then hides', () => {
  assert.equal(moveNoticeState(MOVE_NOTICE.at - 1, OLD), 'before');
  assert.equal(moveNoticeState(MOVE_NOTICE.at, OLD), 'after');
  assert.equal(moveNoticeState(MOVE_NOTICE.at + MOVE_NOTICE.lingerMs, OLD), 'after');
  assert.equal(moveNoticeState(MOVE_NOTICE.at + MOVE_NOTICE.lingerMs + 1, OLD), 'hidden');
});

test('never shows on the new address', () => {
  assert.equal(moveNoticeState(MOVE_NOTICE.at - 1, MOVE_NOTICE.newHost), 'hidden');
  assert.equal(moveNoticeState(MOVE_NOTICE.at + 1, MOVE_NOTICE.newHost), 'hidden');
});

test('the text names the new address, the time before the move, and says backup', () => {
  const before = moveNoticeText('before', MOVE_NOTICE, 'en-US');
  assert.ok(before.includes('horsepocket.com'));
  assert.ok(before.includes(formatMoveTime(MOVE_NOTICE.at, 'en-US')));
  assert.ok(/backup/i.test(before));
  assert.ok(moveNoticeText('after', MOVE_NOTICE, 'en-US').includes('moving to horsepocket.com now'));
});

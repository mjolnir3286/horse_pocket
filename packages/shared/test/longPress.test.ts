import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { createLongPress, LONG_PRESS_MS } from '../src/core/longPress.ts';

function setup(t: TestContext) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let fired = 0;
  const press = createLongPress();
  press.start(0, 0, () => fired++);
  return { press, fired: () => fired, tick: (ms: number) => t.mock.timers.tick(ms) };
}

test('fires after the hold, and swallows exactly one click', (t) => {
  const { press, fired, tick } = setup(t);
  tick(LONG_PRESS_MS - 1);
  assert.equal(fired(), 0);
  tick(1);
  assert.equal(fired(), 1);
  press.end();
  assert.equal(press.consumeClick(), true);
  assert.equal(press.consumeClick(), false);
});

test('a tap, a scroll, or a drag never fires', (t) => {
  const { press, fired, tick } = setup(t);
  press.end();
  tick(LONG_PRESS_MS);
  press.start(0, 0, () => assert.fail('cancelled'));
  press.cancel();
  press.start(0, 0, () => assert.fail('moved'));
  press.move(0, 11);
  tick(LONG_PRESS_MS);
  assert.equal(fired(), 0);
  assert.equal(press.consumeClick(), false);
});

test('a small wobble still holds, and a missing click is forgotten', (t) => {
  const { press, fired, tick } = setup(t);
  press.move(5, 5);
  tick(LONG_PRESS_MS);
  assert.equal(fired(), 1);
  press.end();
  tick(500);
  assert.equal(press.consumeClick(), false);
});

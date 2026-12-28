import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyBars, feed, stageCaps } from './cascade.ts';
import { STAGES } from './config.ts';
import { smoothFractions } from './smoothBars.ts';

const caps = stageCaps();
const gains = STAGES.map((st) => st.weight);

test('parallel bars rise steadily and faster stages reach full while bottlenecks keep filling', () => {
  const bars = emptyBars();
  let cycles = 0;
  let prev = smoothFractions(bars, caps);
  let steps = 0;
  let sawFullWhileIncomplete = false;
  for (let n = 0; n < 5000; n++) {
    const res = feed(bars, cycles, 1, gains, 0.5);
    cycles = res.cycles;
    if (res.used <= 0) break;
    const now = smoothFractions(bars, caps);
    for (let i = 0; i < caps.length; i++) {
      assert.ok(now[i]! >= prev[i]! - 1e-9, `bar ${i} went backwards`);
      assert.ok(now[i]! <= 1 + 1e-9, `bar ${i} exceeded 1`);
    }
    if (now[0]! >= 1 - 1e-6 && now[6]! < 1 - 1e-6) sawFullWhileIncomplete = true;
    prev = now;
    steps++;
    if (cycles >= 1) break;
  }
  assert.ok(steps > 100);
  assert.ok(sawFullWhileIncomplete, 'Write Code finishes before Debug');
  assert.equal(cycles, 1);
  assert.ok(prev.every((v) => Math.abs(v - 1) < 1e-9));
});

test('displayed bar fraction matches actual fill so dimming always agrees', () => {
  const bars = [100, 50, 25, 0, 0, 0, 0, 0];
  const shown = smoothFractions(bars, caps);
  bars.forEach((b, i) => assert.ok(Math.abs(shown[i]! - b / caps[i]!) < 1e-9));
});

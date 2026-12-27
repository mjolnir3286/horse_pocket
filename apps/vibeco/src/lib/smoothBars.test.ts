import { test } from 'node:test';
import assert from 'node:assert/strict';
import { feed } from './cascade.ts';
import { smoothFractions } from './smoothBars.ts';

const caps = [3, 2, 2, 2, 2, 2, 2, 2];
const gains = [1, 1, 1, 1, 1, 1, 1, 1];

test('smoothed bars rise steadily as work feeds in and never look full before the build is done', () => {
  const bars = caps.map(() => 0);
  let prev = smoothFractions(bars, caps, gains);
  let steps = 0;
  for (let n = 0; n < 5000; n++) {
    const before = [...bars];
    if (feed(bars, caps, gains, 0.1) <= 0) break;
    if (bars.every((b, i) => b >= caps[i]! - 1e-9)) break;
    const now = smoothFractions(bars, caps, gains);
    for (let i = 0; i < caps.length; i++) {
      assert.ok(now[i]! < 1, `bar ${i} looked full`);
      // A bar only drops when it wraps (completes a cycle) itself.
      const wrapped = bars[i]! < before[i]! - 1e-9;
      assert.ok(wrapped || now[i]! >= prev[i]! - 1e-9, `bar ${i} went backwards at step ${n}: ${prev[i]} -> ${now[i]}`);
    }
    prev = now;
    steps++;
  }
  assert.ok(steps > 100);
  // Later bars move in small steps rather than halves.
  const b2 = caps.map(() => 0);
  const seen = new Set<number>();
  for (let n = 0; n < 60; n++) {
    feed(b2, caps, gains, 0.1);
    seen.add(Math.round(smoothFractions(b2, caps, gains)[2]! * 1000));
  }
  assert.ok(seen.size > 10, 'later bars should show many distinct fills');
});

test('a smoothed bar is never below its actual fill', () => {
  const bars = [1.5, 1, 0.5, 0, 0, 0, 0, 0];
  const shown = smoothFractions(bars, caps, gains);
  bars.forEach((b, i) => assert.ok(shown[i]! + 1e-9 >= b / caps[i]!));
});

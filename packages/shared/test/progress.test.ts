import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { clampProgress, megabytes, progressOf } from '../src/ui/progress.ts';

test('clampProgress keeps 0..1 and turns anything else into "not known yet"', () => {
  assert.equal(clampProgress(0.4), 0.4);
  assert.equal(clampProgress(-1), 0);
  assert.equal(clampProgress(7), 1);
  assert.equal(clampProgress(Number.NaN), null);
  assert.equal(clampProgress(undefined), null);
});

test('progressOf and megabytes', () => {
  assert.equal(progressOf(30, 60), 0.5);
  assert.equal(progressOf(5, 0), null);
  assert.equal(progressOf(90, 60), 1);
  assert.equal(megabytes(41_234_567), '41.2');
});

test('progress keeps moving, and reduced motion switches to a slower pulse (#262)', () => {
  const css = readFileSync(new URL('../src/styles/chrome.css', import.meta.url), 'utf8');
  assert.match(css, /\.hp-progress-motion\.is-spin \{\s*animation: hp-progress-spin [\d.]+s linear infinite;/);
  const reduced = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
  assert.match(reduced, /animation: hp-progress-pulse 2\.8s ease-in-out infinite;/);
  const ring = readFileSync(new URL('../src/ui/components/ProgressRing.tsx', import.meta.url), 'utf8');
  assert.match(ring, /role="progressbar"/);
});

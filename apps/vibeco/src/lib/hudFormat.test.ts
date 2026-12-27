import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatHud, formatNumber } from './economy.ts';

test('HUD amounts show whole numbers with separators until a million, then 3 decimals', () => {
  assert.equal(formatHud(0), '0');
  assert.equal(formatHud(245.9), '245');
  assert.equal(formatHud(245310), '245,310');
  assert.equal(formatHud(999999.4), '999,999');
  assert.equal(formatHud(1_000_000), '1.000M');
  assert.equal(formatHud(1_234_567), '1.235M');
  assert.equal(formatHud(2_500_000_000), '2.500B');
  assert.equal(formatHud(7_000_000_000_000), '7.000T');
});

test('HUD rounding never shows 1000.000 of a unit', () => {
  assert.equal(formatHud(999_999_600), '1.000B');
  assert.equal(formatHud(999_999_400), '999.999M');
  assert.equal(formatHud(999_999_600_000), '1.000T');
});

test('the existing formatter is unchanged', () => {
  assert.equal(formatNumber(245310), '245K');
  assert.equal(formatNumber(1_234_567), '1.2M');
});

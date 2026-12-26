import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DATA_UNITS, LINK_RATES, MACH_1, TRAVEL_BENCHMARKS, TRAVEL_UNITS, bitRate, byteRate, isSpeedUnit, parseSpeed, speedIn, type SpeedMode } from './speed.ts';

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) <= Math.abs(b) * 1e-12 + 1e-15, `${a} != ${b}`);

function convert(text: string, mode: SpeedMode, from: string, to: string): string {
  const p = parseSpeed(text, mode, from);
  assert.ok(p?.ok, `${text} ${from}`);
  const units = mode === 'data' ? DATA_UNITS : TRAVEL_UNITS;
  return speedIn(p.base, units.find((u) => u.value === to)!);
}
const base = (text: string, mode: SpeedMode, from: string) => {
  const p = parseSpeed(text, mode, from);
  assert.ok(p?.ok);
  return p.base;
};

test('travel units convert to m/s exactly', () => {
  close(base('1', 'travel', 'mph'), 0.44704);
  close(base('3.6', 'travel', 'kmh'), 1);
  close(base('1', 'travel', 'fts'), 0.3048);
  close(base('1', 'travel', 'kn'), 1852 / 3600);
  close(base('1', 'travel', 'mach'), MACH_1);
  close(base('2', 'travel', 'ms'), 2);
});

test('travel conversions between units', () => {
  assert.equal(convert('60', 'travel', 'mph', 'kmh'), '96.5606');
  assert.equal(convert('100', 'travel', 'kmh', 'mph'), '62.1371');
  assert.equal(convert('1', 'travel', 'mach', 'mph'), '761.207');
  assert.equal(convert('1', 'travel', 'mach', 'kmh'), '1,225.04');
  assert.equal(convert('10', 'travel', 'kn', 'kmh'), '18.52');
  assert.equal(convert('1', 'travel', 'ms', 'fts'), '3.28084');
  assert.equal(convert('88', 'travel', 'fts', 'mph'), '60');
  assert.equal(convert('0', 'travel', 'mph', 'kn'), '0');
});

test('data units: bits, decimal bytes and binary bytes', () => {
  close(base('1', 'data', 'Kbps'), 1e3);
  close(base('1', 'data', 'Mbps'), 1e6);
  close(base('1', 'data', 'Gbps'), 1e9);
  close(base('1', 'data', 'KBs'), 8e3);
  close(base('1', 'data', 'MBs'), 8e6);
  close(base('1', 'data', 'GBs'), 8e9);
  close(base('1', 'data', 'KiBs'), 8192);
  close(base('1', 'data', 'MiBs'), 8 * 1024 ** 2);
  close(base('1', 'data', 'GiBs'), 8 * 1024 ** 3);
  assert.equal(convert('1', 'data', 'Gbps', 'MBs'), '125');
  assert.equal(convert('100', 'data', 'Mbps', 'MBs'), '12.5');
  assert.equal(convert('480', 'data', 'Mbps', 'MBs'), '60');
  assert.equal(convert('1', 'data', 'MiBs', 'Mbps'), '8.38861');
  assert.equal(convert('1', 'data', 'MBs', 'MiBs'), '0.953674');
  assert.equal(convert('8', 'data', 'bps', 'KBs'), '0.001');
});

test('speed input edge cases', () => {
  assert.equal(parseSpeed('', 'travel', 'mph'), null);
  assert.equal(parseSpeed('  ', 'data', 'bps'), null);
  assert.deepEqual(parseSpeed('-5', 'travel', 'mph'), { ok: false, error: "Speed can't be negative." });
  assert.deepEqual(parseSpeed('fast', 'data', 'Mbps'), { ok: false, error: "That isn't a number." });
  assert.deepEqual(parseSpeed('1e308', 'data', 'Gbps'), { ok: false, error: 'That speed is too large.' });
  assert.equal(parseSpeed('1,000', 'travel', 'mph')?.ok, true);
  assert.ok(isSpeedUnit('travel', 'kn'));
  assert.ok(!isSpeedUnit('travel', 'Mbps'));
  assert.ok(isSpeedUnit('data', 'GiBs'));
});

test('reference tables format bits and bytes', () => {
  assert.equal(bitRate(480e6), '480 Mbps');
  assert.equal(byteRate(480e6), '60 MB/s');
  assert.equal(bitRate(1e9), '1 Gbps');
  assert.equal(byteRate(1e9), '125 MB/s');
  assert.equal(bitRate(56e3), '56 Kbps');
  assert.equal(byteRate(56e3), '7 KB/s');
  assert.ok(TRAVEL_BENCHMARKS.length >= 6);
  assert.ok(LINK_RATES.length >= 8);
  assert.equal(TRAVEL_UNITS.length, 6);
  assert.equal(DATA_UNITS.length, 10);
});

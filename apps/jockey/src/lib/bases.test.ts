import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BASE_INPUT_MAX,
  LIMIT_ROWS,
  LOOKUP_ROWS,
  POWER_ROWS,
  bitLength,
  displayBase,
  formatBase,
  groupBinary,
  parseBase,
  wordRows,
} from './bases.ts';
import { EMPTY_DATA, sanitizeData, type AppData } from './data.ts';
import { resetCalculator } from './reset.ts';
import { CALCULATORS } from '../registry/calculators.ts';
import { REFERENCES } from '../registry/references.ts';

const value = (text: string, base: 'dec' | 'bin' | 'hex' | 'oct') => {
  const p = parseBase(text, base);
  assert.ok(p?.ok, `${text} in base ${base}: ${String(p && (p.ok ? p.value : p.error))}`);
  return p.value;
};
const error = (text: string, base: 'dec' | 'bin' | 'hex' | 'oct') => {
  const p = parseBase(text, base);
  assert.ok(p && !p.ok, `${text} in base ${base} should fail: ${String(p && (p.ok ? p.value : p.error))}`);
  return p.error;
};

test('zero converts to zero in every base', () => {
  for (const base of ['dec', 'bin', 'hex', 'oct'] as const) assert.equal(value('0', base), 0n);
  assert.equal(value('0000', 'bin'), 0n);
  assert.equal(value('-0', 'dec'), 0n);
  assert.equal(formatBase(0n, 'dec'), '0');
  assert.equal(formatBase(0n, 'hex'), '0');
  assert.equal(groupBinary(0n), '0000');
  assert.equal(bitLength(0n), 1);
});

test('powers of 2 convert exactly', () => {
  for (let p = 0; p <= 128; p++) {
    const n = 1n << BigInt(p);
    assert.equal(value(n.toString(10), 'dec'), n);
    assert.equal(value(n.toString(2), 'bin'), n);
    assert.equal(value(n.toString(16), 'hex'), n);
    assert.equal(value(n.toString(8), 'oct'), n);
    assert.equal(formatBase(n, 'bin'), '1' + '0'.repeat(p));
    assert.equal(bitLength(n), p + 1);
  }
  assert.equal(formatBase(256n, 'hex'), '100');
  assert.equal(formatBase(256n, 'oct'), '400');
  assert.equal(formatBase(1024n, 'hex'), '400');
});

test('large values keep every digit with BigInt', () => {
  const max64 = 2n ** 64n - 1n;
  assert.equal(value('18446744073709551615', 'dec'), max64);
  assert.equal(value('FFFFFFFFFFFFFFFF', 'hex'), max64);
  assert.equal(value('1777777777777777777777', 'oct'), max64);
  assert.equal(formatBase(max64, 'dec'), '18446744073709551615');
  assert.equal(formatBase(2n ** 53n + 1n, 'dec'), '9007199254740993');
  assert.equal(value('9007199254740993', 'dec'), 9007199254740993n);
  const big = 2n ** 200n + 12345n;
  assert.equal(value(big.toString(16), 'hex'), big);
  assert.equal(formatBase(big, 'oct'), big.toString(8));
  assert.equal(value('deadbeef', 'hex'), 0xdeadbeefn);
  assert.equal(formatBase(0xdeadbeefn, 'hex'), 'DEADBEEF');
});

test('prefixes, signs and separators are tolerated', () => {
  assert.equal(value('0xFF', 'hex'), 255n);
  assert.equal(value('0Xff', 'hex'), 255n);
  assert.equal(value('0b1010', 'bin'), 10n);
  assert.equal(value('0B1010', 'bin'), 10n);
  assert.equal(value('0o17', 'oct'), 15n);
  assert.equal(value('0O17', 'oct'), 15n);
  assert.equal(value('  1 1111  ', 'bin'), 31n);
  assert.equal(value('1111_0000', 'bin'), 240n);
  assert.equal(value('0xDE AD_BE EF', 'hex'), 0xdeadbeefn);
  assert.equal(value('+42', 'dec'), 42n);
  assert.equal(value('-42', 'dec'), -42n);
  assert.equal(value('−42', 'dec'), -42n);
  assert.equal(value('-0x10', 'hex'), -16n);
  assert.equal(value('-0b101', 'bin'), -5n);
  assert.equal(formatBase(-255n, 'hex'), '-FF');
  assert.equal(formatBase(-10n, 'oct'), '-12');
  assert.equal(groupBinary(-10n), '−1010');
});

test('empty or unfinished input shows nothing yet', () => {
  for (const text of ['', '   ', '-', '+', '0x', '-0x', '0b', '_']) assert.equal(parseBase(text, text.includes('x') ? 'hex' : 'bin'), null, text);
  assert.equal(parseBase('', 'dec'), null);
});

test('invalid digits and mismatched prefixes are rejected', () => {
  assert.equal(error('2', 'bin'), 'Binary uses 0 and 1.');
  assert.equal(error('8', 'oct'), 'Octal uses 0 to 7.');
  assert.equal(error('12a', 'dec'), 'Decimal uses 0 to 9.');
  assert.equal(error('FG', 'hex'), 'Hexadecimal uses 0 to 9 and A to F.');
  assert.equal(error('1.5', 'dec'), 'Decimal uses 0 to 9.');
  assert.equal(error('1-2', 'dec'), 'Decimal uses 0 to 9.');
  assert.equal(error('0b11', 'hex'), '0b is the binary prefix.');
  assert.equal(error('0xFF', 'dec'), '0x is the hexadecimal prefix.');
  assert.equal(error('0o7', 'bin'), '0o is the octal prefix.');
  assert.equal(error('1'.repeat(BASE_INPUT_MAX + 1), 'dec'), 'That number is too long.');
  assert.ok(parseBase('1'.repeat(BASE_INPUT_MAX), 'dec')?.ok);
});

test('binary displays in padded 4-bit groups', () => {
  assert.equal(groupBinary(1n), '0001');
  assert.equal(groupBinary(10n), '1010');
  assert.equal(groupBinary(42n), '0010 1010');
  assert.equal(groupBinary(255n), '1111 1111');
  assert.equal(groupBinary(256n), '0001 0000 0000');
  assert.equal(displayBase(255n, 'bin'), '1111 1111');
  assert.equal(displayBase(255n, 'hex'), 'FF');
  assert.equal(displayBase(-255n, 'dec'), '-255');
});

test('fixed-width words show two\'s complement, unsigned and signed readings', () => {
  const rows = wordRows(-1n);
  assert.deepEqual(rows.map((r) => r.bits), [8, 16, 32, 64]);
  assert.equal(rows[0].pattern, '1111 1111');
  assert.equal(rows[0].unsigned, '255');
  assert.equal(rows[0].signed, '-1');
  assert.equal(rows[3].unsigned, '18446744073709551615');
  assert.equal(rows[3].signed, '-1');

  const b = wordRows(200n);
  assert.equal(b[0].signed, '-56');
  assert.equal(b[1].signed, '200');

  const big = wordRows(2n ** 64n - 1n);
  assert.equal(big[2].pattern, null);
  assert.equal(big[3].signed, '-1');
  assert.equal(wordRows(2n ** 64n)[3].pattern, null);

  const low = wordRows(-128n);
  assert.equal(low[0].pattern, '1000 0000');
  assert.equal(low[0].unsigned, '128');
  assert.equal(wordRows(-129n)[0].pattern, null);
  assert.equal(wordRows(-129n)[1].pattern, '1111 1111 0111 1111');

  const zero = wordRows(0n);
  assert.equal(zero[1].pattern, '0000 0000 0000 0000');
});

test('reference tables list 0 to 31, powers of 2 to 2^64, and word limits', () => {
  assert.equal(LOOKUP_ROWS.length, 32);
  assert.deepEqual(LOOKUP_ROWS[10], { dec: '10', bin: '1010', hex: 'A', oct: '12' });
  assert.deepEqual(LOOKUP_ROWS[31], { dec: '31', bin: '11111', hex: '1F', oct: '37' });
  assert.equal(POWER_ROWS.length, 65);
  assert.deepEqual(POWER_ROWS[0], { power: 0, value: '1', hex: '0x1', note: '' });
  assert.equal(POWER_ROWS[32].value, '4294967296');
  assert.equal(POWER_ROWS[64].value, '18446744073709551616');
  assert.equal(POWER_ROWS[64].hex, '0x10000000000000000');
  assert.equal(LIMIT_ROWS.length, 12);
  assert.deepEqual(LIMIT_ROWS[0], { name: '8-bit unsigned max', dec: '255', hex: '0xFF' });
  assert.deepEqual(LIMIT_ROWS[11], { name: '64-bit signed min', dec: '-9223372036854775808', hex: '−0x8000000000000000' });
});

test('Base Conversion is listed in General & Math and links its chart', () => {
  const calc = CALCULATORS.find((c) => c.id === 'bases');
  assert.ok(calc);
  assert.equal(calc.category, 'general');
  assert.deepEqual(calc.refs, ['bases']);
  assert.ok(REFERENCES.some((r) => r.id === 'bases' && r.group === 'electronics'));
});

test('reset clears Base Conversion back to its starting form', () => {
  const before: AppData = { ...EMPTY_DATA, inputs: { bases: { from: 'hex', value: 'FF' }, area: { shape: 'circle' } } };
  const next = resetCalculator(before, 'bases');
  assert.equal(next.inputs.bases, undefined);
  assert.deepEqual(next.inputs.area, before.inputs.area);
  const saved = sanitizeData({ inputs: { bases: { from: 'bin', value: '1010' } } });
  assert.deepEqual(saved?.inputs.bases, { from: 'bin', value: '1010' });
});

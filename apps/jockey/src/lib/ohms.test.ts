import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OHM_FORMULAS, showQuantity, solveOhms, typeQuantity, typedOrder, unitOf, type OhmInputs, type Quantity } from './ohms.ts';
import { CALCULATORS } from '../registry/calculators.ts';
import { REFERENCES } from '../registry/references.ts';
import { EMPTY_DATA } from './data.ts';
import { resetCalculator } from './reset.ts';

const close = (a: number, b: number, msg?: string) => assert.ok(Math.abs(a - b) <= Math.abs(b) * 1e-9 + 1e-12, msg ?? `${a} != ${b}`);

/** Types values in order, each in its base unit unless a unit is given. */
function enter(entries: [Quantity, string, string?][]): OhmInputs {
  let saved: OhmInputs = {};
  for (const [q, text, unit] of entries) {
    saved = typeQuantity(saved, q, text);
    if (unit) saved[`${q}Unit`] = unit;
  }
  return saved;
}

function solvedMap(saved: OhmInputs) {
  const r = solveOhms(saved);
  assert.equal(r.status, 'ok', JSON.stringify(r));
  if (r.status !== 'ok') throw new Error('unreachable');
  const out: Partial<Record<Quantity, number>> = {};
  for (const s of r.solved) out[s.q] = s.base;
  return { out, result: r };
}

test("Ohm's Law solves the other two for all 6 input pairs", () => {
  // 12 V, 2 A, 6 Ω, 24 W
  let { out, result } = solvedMap(enter([['v', '12'], ['i', '2']]));
  close(out.r!, 6);
  close(out.p!, 24);
  assert.deepEqual(result.solved.map((s) => s.formula), ['R = V / I', 'P = V × I']);

  ({ out, result } = solvedMap(enter([['v', '12'], ['r', '6']])));
  close(out.i!, 2);
  close(out.p!, 24);
  assert.deepEqual(result.solved.map((s) => s.formula), ['I = V / R', 'P = V² / R']);

  ({ out, result } = solvedMap(enter([['v', '12'], ['p', '24']])));
  close(out.i!, 2);
  close(out.r!, 6);
  assert.deepEqual(result.solved.map((s) => s.formula), ['I = P / V', 'R = V² / P']);

  ({ out, result } = solvedMap(enter([['i', '2'], ['r', '6']])));
  close(out.v!, 12);
  close(out.p!, 24);
  assert.deepEqual(result.solved.map((s) => s.formula), ['V = I × R', 'P = I² × R']);

  ({ out, result } = solvedMap(enter([['i', '2'], ['p', '24']])));
  close(out.v!, 12);
  close(out.r!, 6);
  assert.deepEqual(result.solved.map((s) => s.formula), ['V = P / I', 'R = P / I²']);

  ({ out, result } = solvedMap(enter([['r', '6'], ['p', '24']])));
  close(out.v!, 12);
  close(out.i!, 2);
  assert.deepEqual(result.solved.map((s) => s.formula), ['V = √(P × R)', 'I = √(P / R)']);
});

test('the order the two inputs were typed in does not change the answer', () => {
  const { out } = solvedMap(enter([['p', '24'], ['v', '12']]));
  close(out.i!, 2);
  close(out.r!, 6);
  const back = solvedMap(enter([['p', '24'], ['r', '6']]));
  close(back.out.v!, 12);
  close(back.out.i!, 2);
});

test('unit prefixes are read and shown', () => {
  // 500 mV across 2 kΩ: 250 µA, 125 µW
  let { out } = solvedMap(enter([['v', '500', 'mV'], ['r', '2', 'kohm']]));
  close(out.i!, 250e-6);
  close(out.p!, 125e-6);
  assert.equal(showQuantity('i', out.i!, 'uA'), '250 µA');
  assert.equal(showQuantity('p', out.p!, 'mW'), '0.125 mW');

  // 1 kV and 2 A: 500 Ω, 2 kW
  ({ out } = solvedMap(enter([['v', '1', 'kV'], ['i', '2', 'A']])));
  close(out.r!, 500);
  close(out.p!, 2000);
  assert.equal(showQuantity('p', out.p!, 'kW'), '2 kW');

  // 250 mA and 4 W: 16 V, 64 Ω
  ({ out } = solvedMap(enter([['i', '250', 'mA'], ['p', '4', 'W']])));
  close(out.v!, 16);
  close(out.r!, 64);

  // 3 mW and 3 MΩ
  ({ out } = solvedMap(enter([['p', '3', 'mW'], ['r', '3', 'Mohm']])));
  close(out.v!, Math.sqrt(9000));
  close(out.i!, Math.sqrt(1e-9));

  assert.equal(unitOf('r', 'nonsense').label, 'Ω');
  assert.equal(unitOf('v', undefined).label, 'V');
  assert.equal(unitOf('i', 'uA').factor, 1e-6);
});

test('a third typed value replaces the oldest input', () => {
  let saved = enter([['v', '12'], ['i', '2']]);
  saved = typeQuantity(saved, 'r', '3');
  assert.deepEqual(typedOrder(saved), ['i', 'r']);
  assert.equal(saved.v, '');
  const { out, result } = solvedMap(saved);
  assert.deepEqual(result.inputs, ['i', 'r']);
  close(out.v!, 6);
  close(out.p!, 12);
});

test('retyping an existing input keeps it as an input', () => {
  let saved = enter([['v', '12'], ['i', '2']]);
  saved = typeQuantity(saved, 'v', '24');
  assert.deepEqual(typedOrder(saved), ['i', 'v']);
  const { out } = solvedMap(saved);
  close(out.r!, 12);
  close(out.p!, 48);
});

test('clearing an input goes back to waiting', () => {
  let saved = enter([['v', '12'], ['i', '2']]);
  saved = typeQuantity(saved, 'i', '');
  assert.deepEqual(solveOhms(saved), { status: 'waiting', inputs: ['v'] });
  assert.deepEqual(solveOhms({}), { status: 'empty' });
  assert.deepEqual(solveOhms({ v: '   ' }), { status: 'empty' });
});

test('zero, negative and invalid inputs give a short error, never NaN or Infinity', () => {
  const err = (saved: OhmInputs) => {
    const r = solveOhms(saved);
    assert.equal(r.status, 'error', JSON.stringify(r));
    return r.status === 'error' ? r.error : '';
  };
  assert.equal(err(enter([['v', '12'], ['i', '0']])), 'Current must be above 0.');
  assert.equal(err(enter([['r', '0'], ['p', '5']])), 'Resistance must be above 0.');
  assert.equal(err(enter([['v', '-12'], ['r', '6']])), 'Voltage must be above 0.');
  assert.equal(err(enter([['p', '-1'], ['i', '2']])), 'Power must be above 0.');
  assert.equal(err(enter([['v', 'abc'], ['i', '2']])), "Voltage isn't a number.");
  assert.equal(err(enter([['v', '12'], ['r', '1..2']])), "Resistance isn't a number.");
  assert.match(err(enter([['v', '1e300'], ['i', '1e-300']])), /too large or too small/);
  assert.match(err(enter([['r', '1e300'], ['p', '1e300']])), /too large or too small/);
});

test('commas and exponents are accepted', () => {
  const { out } = solvedMap(enter([['v', '1,200'], ['i', '2e1']]));
  close(out.r!, 60);
});

test('the formula chart lists all 12 formulas', () => {
  assert.equal(OHM_FORMULAS.length, 4);
  assert.equal(OHM_FORMULAS.flatMap((g) => g.formulas).length, 12);
});

test("Ohm's Law and the Unit Converter (which holds Speed Conversion) are listed in General & Math and link their charts", () => {
  const ohms = CALCULATORS.find((c) => c.id === 'ohms');
  const converter = CALCULATORS.find((c) => c.id === 'converter');
  assert.equal(ohms?.category, 'general');
  assert.equal(converter?.category, 'general');
  assert.deepEqual(ohms?.refs, ['electrical']);
  assert.deepEqual(converter?.refs, ['speed']);
  assert.equal(CALCULATORS.find((c) => c.id === 'speed'), undefined);
  for (const id of ['electrical', 'speed']) assert.equal(REFERENCES.find((r) => r.id === id)?.group, 'electronics', id);
});

test('reset clears the Ohm\'s Law and Unit Converter forms', () => {
  const data = { ...EMPTY_DATA, inputs: { ohms: { v: '12', i: '2', order: 'v,i' }, converter: { category: 'speed', mode: 'data', dataValue: '5' }, area: { unit: 'ft' } } };
  const a = resetCalculator(data, 'ohms');
  assert.equal(a.inputs.ohms, undefined);
  assert.deepEqual(a.inputs.converter, data.inputs.converter);
  const b = resetCalculator(data, 'converter');
  assert.deepEqual(b.inputs.converter, { category: 'speed', mode: 'data' });
  assert.deepEqual(b.inputs.area, data.inputs.area);
});

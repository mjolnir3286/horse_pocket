import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluate, resultText } from './expr.ts';
import { fmt, si } from './format.ts';
import { areaSchema } from '../registry/schemas/area.ts';
import { volumeSchema } from '../registry/schemas/volume.ts';
import { rfPowerSchema } from '../registry/schemas/rfPower.ts';
import { subnetSchema } from '../registry/schemas/subnet.ts';
import type { ComputeResult } from '../registry/types.ts';

const value = (expr: string, degrees = true, ans = 0) => {
  const r = evaluate(expr, { degrees, ans });
  assert.ok(r.ok, `${expr}: ${r.ok ? '' : r.error}`);
  return r.value;
};
const close = (a: number, b: number, tolerance = 1e-9) => assert.ok(Math.abs(a - b) <= tolerance, `${a} is not close to ${b}`);
const first = (r: ComputeResult) => {
  assert.ok(r && r.ok, 'no result');
  return Object.fromEntries(r.cards.flatMap((c) => c.rows).reverse().map((row) => [row.label, row.value]));
};

test('precedence, powers, unary minus and implied multiplication', () => {
  assert.equal(value('2+3×4'), 14);
  assert.equal(value('(2+3)×4'), 20);
  assert.equal(value('2^3^2'), 512);
  assert.equal(value('−2^2'), -4);
  assert.equal(value('2^−1'), 0.5);
  assert.equal(value('5−3−1'), 1);
  assert.equal(value('8÷4÷2'), 1);
  close(value('2π'), 2 * Math.PI);
  assert.equal(value('3(4+1'), 15);
  assert.equal(value('5!'), 120);
  assert.equal(value('3²'), 9);
  assert.equal(value('50%×80'), 40);
  assert.equal(value('1.5E3+1'), 1501);
  close(value('2e'), 2 * Math.E);
});

test('functions, angle units and ANS', () => {
  close(value('sin(30)'), 0.5);
  assert.equal(value('sin(180)'), 0);
  close(value('sin(π÷2)', false), 1);
  close(value('asin(0.5)'), 30);
  close(value('log(1000)'), 3);
  close(value('ln(e^2)'), 2);
  assert.equal(value('√(81)'), 9);
  assert.equal(value('∛(27)'), 3);
  assert.equal(value('ANS+1', true, 41), 42);
});

test('bad input gives a short error', () => {
  const error = (expr: string) => {
    const r = evaluate(expr, { degrees: true, ans: 0 });
    return r.ok ? r.value : r.error;
  };
  assert.equal(error('1÷0'), "Can't divide by zero.");
  assert.equal(error('2+'), 'Check the expression.');
  assert.equal(error('alert(1)'), 'Check the expression.');
  assert.equal(error('√(−1)'), 'Out of range.');
  assert.equal(error('tan(90)'), 'Out of range.');
  assert.equal(error('171!'), 'Out of range.');
  assert.equal(error(''), 'Check the expression.');
});

test('a result reads back into the parser', () => {
  for (const n of [0.1 + 0.2, 1e21, 2.5e-9, -42]) close(value(resultText(n)), Number(n.toPrecision(12)), Math.abs(n) * 1e-9);
});

test('number formatting', () => {
  assert.equal(fmt(1234567.5, 12), '1,234,567.5');
  assert.equal(fmt(1.5e-9, 6), '1.5e-9');
  assert.equal(si(14.25e9, 'Hz'), '14.25 GHz');
  assert.equal(si(0.02104, 'm', 4), '21.04 mm');
});

test('area of every shape, with unit conversion', () => {
  const area = (v: Record<string, string>) => first(areaSchema.compute({ unit: 'm', out: 'm2', ...v })).Area;
  assert.equal(area({ shape: 'rectangle', rectangle_a: '4', rectangle_b: '5' }), '20 m²');
  assert.equal(area({ shape: 'triangle', triangle_a: '4', triangle_b: '5' }), '10 m²');
  assert.equal(area({ shape: 'circle', circle_a: '1' }), '3.14159 m²');
  assert.equal(area({ shape: 'trapezoid', trapezoid_a: '3', trapezoid_b: '5', trapezoid_c: '2' }), '8 m²');
  assert.equal(area({ shape: 'ellipse', ellipse_a: '2', ellipse_b: '3' }), '18.8496 m²');
  assert.equal(area({ shape: 'polygon', polygon_n: '4', polygon_a: '3' }), '9 m²');
  assert.equal(area({ shape: 'rectangle', unit: 'ft', out: 'ft2', rectangle_a: '208.71', rectangle_b: '208.71' }), '43,559.9 ft²');
  assert.equal(first(areaSchema.compute({ shape: 'rectangle', unit: 'mi', out: 'acre', rectangle_a: '1', rectangle_b: '1' })).Area, '640 acres');
  assert.equal(areaSchema.compute({ shape: 'circle', unit: 'm', out: 'm2', circle_a: '' }), null);
  assert.deepEqual(areaSchema.compute({ shape: 'circle', unit: 'm', out: 'm2', circle_a: '-1' }), { ok: false, error: 'Radius must be above 0.' });
});

test('volume of every solid, with unit conversion', () => {
  const volume = (v: Record<string, string>) => first(volumeSchema.compute({ unit: 'm', out: 'm3', ...v })).Volume;
  assert.equal(volume({ shape: 'box', box_a: '2', box_b: '3', box_c: '4' }), '24 m³');
  assert.equal(volume({ shape: 'cylinder', cylinder_a: '1', cylinder_b: '1' }), '3.14159 m³');
  assert.equal(volume({ shape: 'sphere', sphere_a: '1' }), '4.18879 m³');
  assert.equal(volume({ shape: 'cone', cone_a: '1', cone_b: '3' }), '3.14159 m³');
  assert.equal(volume({ shape: 'pyramid', pyramid_a: '3', pyramid_b: '3', pyramid_c: '3' }), '9 m³');
  assert.equal(volume({ shape: 'box', unit: 'in', out: 'gal', box_a: '11', box_b: '7', box_c: '3' }), '1 US gal');
  assert.equal(volume({ shape: 'box', unit: 'cm', out: 'L', box_a: '10', box_b: '10', box_c: '10' }), '1 L');
});

test('RF power, ratio and wavelength conversions', () => {
  const power = first(rfPowerSchema.compute({ mode: 'power', power: '30', powerUnit: 'dBm' }));
  assert.equal(power.Watts, '1 W');
  assert.equal(power.dBW, '0.00 dBW');
  assert.equal(first(rfPowerSchema.compute({ mode: 'power', power: '100', powerUnit: 'mW' })).dBm, '20.00 dBm');
  const ratio = first(rfPowerSchema.compute({ mode: 'ratio', ratio: '3', ratioUnit: 'dB' }));
  assert.equal(ratio['Power ratio'], '× 1.9953');
  assert.equal(ratio['Voltage ratio'], '× 1.4125');
  assert.equal(first(rfPowerSchema.compute({ mode: 'ratio', ratio: '2', ratioUnit: 'voltage' })).Decibels, '6.0206 dB');
  assert.equal(first(rfPowerSchema.compute({ mode: 'wave', wave: '299.792458', waveUnit: 'MHz' })).Wavelength, '1 m');
  assert.equal(first(rfPowerSchema.compute({ mode: 'wave', wave: '2', waveUnit: 'm' })).Frequency, '149.9 MHz');
  assert.deepEqual(rfPowerSchema.compute({ mode: 'power', power: '0', powerUnit: 'W' }), { ok: false, error: 'Power must be above 0.' });
});

test('IPv4 subnet calculator output', () => {
  const s = first(subnetSchema.compute({ version: '4', address4: '192.168.1.130/26', prefix4: '24' }));
  assert.equal(s.Network, '192.168.1.128/26');
  assert.equal(s.Broadcast, '192.168.1.191');
  assert.equal(s['First usable'], '192.168.1.129');
  assert.equal(s['Last usable'], '192.168.1.190');
  assert.equal(s['Usable hosts'], '62');
  assert.equal(s['Subnet mask'], '255.255.255.192');
  assert.equal(s['Wildcard mask'], '0.0.0.63');
  assert.equal(s.Class, 'C');
  assert.equal(s['Address type'], 'Private (RFC 1918)');
  assert.equal(first(subnetSchema.compute({ version: '4', address4: '10.1.2.3', prefix4: '255.255.0.0' })).Network, '10.1.0.0/16');
  assert.equal(subnetSchema.compute({ version: '4', address4: '10.0.0.300', prefix4: '8' })?.ok, false);
});

test('IPv6 subnet calculator output', () => {
  const s = first(subnetSchema.compute({ version: '6', address6: '2001:db8:abcd:12::1', prefix6: '48' }));
  assert.equal(s.Network, '2001:db8:abcd::/48');
  assert.equal(s['Network, expanded'], '2001:0db8:abcd:0000:0000:0000:0000:0000');
  assert.equal(s['Last address'], '2001:db8:abcd:ffff:ffff:ffff:ffff:ffff');
  assert.equal(s['/64 subnets'], '65,536');
  assert.equal(s['Total addresses'], '2^80 (about 1.21e24)');
  assert.equal(s['Address type'], 'Documentation');
});

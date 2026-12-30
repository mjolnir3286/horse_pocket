import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CONVERTER_CATEGORIES,
  convertedIn,
  converterUnits,
  parseConverted,
  type ConverterCategory,
} from './convert.ts';
import { sanitizeData } from './data.ts';

const close = (a: number, b: number, tol = 1e-9) => assert.ok(Math.abs(a - b) <= Math.abs(b) * tol + 1e-12, a + ' != ' + b);

function base(text: string, category: ConverterCategory, from: string, mode = ''): number {
  const p = parseConverted(text, category, mode, from);
  assert.ok(p?.ok, text + ' ' + category + ' ' + from + ': ' + JSON.stringify(p));
  return p.base;
}

function conv(text: string, category: ConverterCategory, from: string, to: string, mode = ''): number {
  const b = base(text, category, from, mode);
  const unit = converterUnits(category, mode || undefined).find((u) => u.value === to)!;
  return Number(convertedIn(b, category, mode, unit, 12).replace(/,/g, ''));
}

test('converter categories are in the agreed order with the agreed units', () => {
  assert.deepEqual(
    CONVERTER_CATEGORIES.map((c) => c.id),
    ['length', 'area', 'volume', 'cooking', 'weight', 'temperature', 'speed', 'data', 'time', 'pressure', 'angle', 'torque', 'fuel', 'energy']
  );
  const ids = (c: ConverterCategory, m?: string) => converterUnits(c, m).map((u) => u.value);
  assert.deepEqual(ids('length'), ['mm', 'cm', 'm', 'km', 'in', 'ft', 'yd', 'mi', 'nmi']);
  assert.deepEqual(ids('area'), ['mm2', 'cm2', 'm2', 'ha', 'km2', 'in2', 'ft2', 'yd2', 'acre', 'mi2']);
  assert.deepEqual(ids('volume'), ['mL', 'L', 'cm3', 'm3', 'in3', 'ft3', 'yd3', 'gal', 'impgal']);
  assert.deepEqual(ids('cooking'), ['tsp', 'tbsp', 'floz', 'cup', 'pt', 'qt', 'gal', 'mL', 'L']);
  assert.deepEqual(ids('weight'), ['mg', 'g', 'kg', 't', 'oz', 'lb', 'ton']);
  assert.deepEqual(ids('temperature'), ['C', 'F', 'K']);
  assert.deepEqual(ids('speed', 'travel'), ['mph', 'kmh', 'ms', 'fts', 'kn', 'mach']);
  assert.equal(ids('speed', 'data').length, 10);
  assert.deepEqual(ids('data'), ['bit', 'B', 'KB', 'MB', 'GB', 'TB', 'KiB', 'MiB', 'GiB', 'TiB']);
  assert.deepEqual(ids('time'), ['ms', 's', 'min', 'h', 'day', 'week', 'year']);
  assert.deepEqual(ids('pressure'), ['Pa', 'kPa', 'bar', 'psi', 'atm', 'inHg', 'mmHg']);
  assert.deepEqual(ids('angle'), ['deg', 'rad', 'grad', 'mil']);
  assert.deepEqual(ids('torque'), ['Nm', 'ftlb', 'inlb', 'kgfm']);
  assert.deepEqual(ids('fuel'), ['mpgUS', 'mpgUK', 'l100', 'kml']);
  assert.deepEqual(ids('energy', 'energy'), ['J', 'kJ', 'cal', 'kcal', 'Wh', 'kWh', 'BTU']);
  assert.deepEqual(ids('energy', 'power'), ['W', 'kW', 'hp', 'BTUh']);
});

test('length, area, volume, cooking and weight use exact factors', () => {
  close(conv('1', 'length', 'in', 'cm'), 2.54);
  close(conv('1', 'length', 'mi', 'km'), 1.609344);
  close(conv('1', 'length', 'nmi', 'm'), 1852);
  close(conv('1', 'length', 'yd', 'ft'), 3);
  close(conv('1', 'area', 'acre', 'ft2'), 43560);
  close(conv('1', 'area', 'ha', 'm2'), 10000);
  close(conv('1', 'area', 'mi2', 'acre'), 640);
  close(conv('1', 'volume', 'gal', 'L'), 3.785411784);
  close(conv('1', 'volume', 'impgal', 'L'), 4.54609);
  close(conv('1', 'volume', 'ft3', 'in3'), 1728);
  close(conv('1', 'volume', 'L', 'cm3'), 1000);
  close(conv('1', 'cooking', 'tbsp', 'tsp'), 3);
  close(conv('1', 'cooking', 'cup', 'tbsp'), 16);
  close(conv('1', 'cooking', 'cup', 'mL'), 236.5882365);
  close(conv('1', 'cooking', 'gal', 'cup'), 16);
  close(conv('1', 'cooking', 'floz', 'tbsp'), 2);
  close(conv('1', 'weight', 'lb', 'kg'), 0.45359237);
  close(conv('1', 'weight', 'lb', 'oz'), 16);
  close(conv('1', 'weight', 'ton', 'lb'), 2000);
  close(conv('1', 'weight', 't', 'kg'), 1000);
});

test('temperature uses offsets and stops at absolute zero', () => {
  close(conv('0', 'temperature', 'C', 'F'), 32);
  close(conv('100', 'temperature', 'C', 'F'), 212);
  close(conv('-40', 'temperature', 'C', 'F'), -40);
  close(conv('0', 'temperature', 'C', 'K'), 273.15);
  close(conv('98.6', 'temperature', 'F', 'C'), 37);
  close(conv('0', 'temperature', 'K', 'C'), -273.15);
  close(conv('-273.15', 'temperature', 'C', 'K'), 0);
  assert.deepEqual(parseConverted('-300', 'temperature', '', 'C'), { ok: false, error: 'Below absolute zero.' });
  assert.deepEqual(parseConverted('-460', 'temperature', '', 'F'), { ok: false, error: 'Below absolute zero.' });
  assert.deepEqual(parseConverted('-1', 'temperature', '', 'K'), { ok: false, error: 'Below absolute zero.' });
  assert.equal(parseConverted('-10', 'temperature', '', 'C')?.ok, true);
});

test('data size, time, pressure, angle and torque', () => {
  close(conv('1', 'data', 'B', 'bit'), 8);
  close(conv('1', 'data', 'KB', 'B'), 1000);
  close(conv('1', 'data', 'KiB', 'B'), 1024);
  close(conv('1', 'data', 'TiB', 'GiB'), 1024);
  close(conv('1', 'data', 'GB', 'GiB'), 0.9313225746155);
  close(conv('1', 'time', 'year', 'day'), 365);
  close(conv('1', 'time', 'week', 'h'), 168);
  close(conv('90', 'time', 'min', 'h'), 1.5);
  close(conv('1', 'pressure', 'atm', 'psi'), 14.6959487755134, 1e-9);
  close(conv('1', 'pressure', 'bar', 'kPa'), 100);
  close(conv('1', 'pressure', 'atm', 'mmHg'), 760, 1e-6);
  close(conv('1', 'pressure', 'inHg', 'mmHg'), 25.4, 1e-6);
  close(conv('180', 'angle', 'deg', 'rad'), Math.PI);
  close(conv('100', 'angle', 'grad', 'deg'), 90);
  close(conv('6400', 'angle', 'mil', 'deg'), 360);
  close(conv('1', 'angle', 'mil', 'deg'), 0.05625);
  close(conv('1', 'torque', 'ftlb', 'Nm'), 1.3558179483314);
  close(conv('1', 'torque', 'ftlb', 'inlb'), 12);
  close(conv('1', 'torque', 'kgfm', 'Nm'), 9.80665);
});

test('fuel economy handles the inverse L/100 km and rejects 0', () => {
  close(conv('1', 'fuel', 'l100', 'kml'), 100);
  close(conv('10', 'fuel', 'l100', 'kml'), 10);
  close(conv('30', 'fuel', 'mpgUS', 'l100'), 7.840486111111111, 1e-9);
  close(conv('30', 'fuel', 'mpgUK', 'l100'), 9.41603121, 1e-9);
  close(conv('8', 'fuel', 'l100', 'mpgUS'), 29.4018229, 1e-9);
  close(conv('1', 'fuel', 'mpgUK', 'mpgUS'), 0.8326741846289889, 1e-9);
  assert.deepEqual(parseConverted('0', 'fuel', '', 'l100'), { ok: false, error: 'Fuel economy must be above 0.' });
  assert.deepEqual(parseConverted('0', 'fuel', '', 'mpgUS'), { ok: false, error: 'Fuel economy must be above 0.' });
});

test('energy and power', () => {
  close(conv('1', 'energy', 'kWh', 'J', 'energy'), 3.6e6);
  close(conv('1', 'energy', 'cal', 'J', 'energy'), 4.184);
  close(conv('1', 'energy', 'kcal', 'cal', 'energy'), 1000);
  close(conv('1', 'energy', 'BTU', 'J', 'energy'), 1055.05585262);
  close(conv('1', 'energy', 'Wh', 'BTU', 'energy'), 3.41214163312794, 1e-9);
  close(conv('1', 'energy', 'hp', 'W', 'power'), 745.6998715822702);
  close(conv('1', 'energy', 'kW', 'hp', 'power'), 1.341022089595, 1e-9);
  close(conv('1', 'energy', 'BTUh', 'W', 'power'), 0.2930710701722222, 1e-9);
});

test('every category round trips through each unit', () => {
  const cases: [ConverterCategory, string][] = [
    ['length', ''], ['area', ''], ['volume', ''], ['cooking', ''], ['weight', ''], ['temperature', ''],
    ['speed', 'travel'], ['speed', 'data'], ['data', ''], ['time', ''], ['pressure', ''], ['angle', ''],
    ['torque', ''], ['fuel', ''], ['energy', 'energy'], ['energy', 'power'],
  ];
  for (const [c, m] of cases) {
    const units = converterUnits(c, m || undefined);
    for (const a of units) {
      for (const b of units) {
        const there = conv('7.25', c, a.value, b.value, m);
        const back = conv(String(there), c, b.value, a.value, m);
        close(back, 7.25, 1e-9);
      }
    }
  }
});

test('converter rejects bad input like Speed Conversion did', () => {
  assert.equal(parseConverted('', 'length', '', 'm'), null);
  assert.deepEqual(parseConverted('abc', 'length', '', 'm'), { ok: false, error: "That isn't a number." });
  assert.deepEqual(parseConverted('-1', 'weight', '', 'kg'), { ok: false, error: "Can't be negative." });
  assert.deepEqual(parseConverted('-5', 'speed', 'travel', 'mph'), { ok: false, error: "Speed can't be negative." });
});

test('saved Speed Conversion data moves into the Unit Converter', () => {
  const moved = sanitizeData({ lastCalc: 'speed', inputs: { speed: { mode: 'data', dataValue: '5', dataFrom: 'Mbps' } } })!;
  assert.equal(moved.lastCalc, 'converter');
  assert.deepEqual(moved.inputs, { converter: { mode: 'data', dataValue: '5', dataFrom: 'Mbps', category: 'speed' } });
  const kept = sanitizeData({ lastCalc: 'area', inputs: { speed: { travelValue: '60', travelFrom: 'mph' } } })!;
  assert.equal(kept.lastCalc, 'area');
  assert.deepEqual(kept.inputs.converter, { travelValue: '60', travelFrom: 'mph', category: 'speed' });
  assert.equal(kept.inputs.speed, undefined);
  const onlyLast = sanitizeData({ lastCalc: 'speed' })!;
  assert.equal(onlyLast.lastCalc, 'converter');
  assert.deepEqual(onlyLast.inputs.converter, { category: 'speed' });
});

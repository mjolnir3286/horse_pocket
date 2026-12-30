import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, dateTimeGroup, daysBetween, formatInZone, parseDate, parseDateTime, weekday, weeksAndDays, zonedTimeToUtc } from './datetime.ts';
import { formatDdm, formatDms, parseAngle, parseMgrs, toMgrs } from './coords.ts';
import { percentSchema } from '../registry/schemas/percent.ts';
import { voltageDropSchema } from '../registry/schemas/voltageDrop.ts';
import { ALUMINUM_FACTOR, voltageDrop } from './vdrop.ts';
import { AWG } from './tables.ts';
import { evaluate } from './expr.ts';
import { findMarks, findRoots, sample, ticks, evalAt } from './graph.ts';
import { FRACTIONS, METRIC_TAPS, SAE_TORQUE, UNC_TAPS } from './shop.ts';

const d = (s: string) => parseDate(s)!;

test('days between dates, weeks and days, leap days', () => {
  assert.equal(daysBetween(d('2026-12-01'), d('2026-12-29')), 28);
  assert.deepEqual(weeksAndDays(28), { weeks: 4, days: 0 });
  assert.deepEqual(weeksAndDays(30), { weeks: 4, days: 2 });
  assert.equal(daysBetween(d('2026-12-29'), d('2026-12-01')), -28);
  assert.equal(daysBetween(d('2024-02-28'), d('2024-03-01')), 2);
  assert.equal(daysBetween(d('2025-02-28'), d('2025-03-01')), 1);
  assert.equal(daysBetween(d('2026-03-07'), d('2026-03-09')), 2);
  assert.equal(parseDate('2026-02-30'), null);
  assert.equal(parseDate(''), null);
});

test('adding and subtracting days gives the date and weekday', () => {
  assert.deepEqual(addDays(d('2026-12-29'), 10), { y: 2027, m: 1, d: 8 });
  assert.deepEqual(addDays(d('2026-03-01'), -1), { y: 2026, m: 2, d: 28 });
  assert.equal(weekday(d('2026-12-29')), 'Tuesday');
  assert.equal(weekday(addDays(d('2026-12-29'), 3)), 'Friday');
});

test('time zones convert to Zulu and the date-time group, across daylight saving', () => {
  const t = parseDateTime('2026-12-29T10:30')!;
  const z = zonedTimeToUtc(t, 'America/New_York');
  assert.equal(formatInZone(z.ms, 'UTC'), '2026-12-29 15:30');
  assert.equal(dateTimeGroup(z.ms), '291530Z DEC 26');
  const summer = zonedTimeToUtc(parseDateTime('2026-07-04T10:30')!, 'America/New_York');
  assert.equal(formatInZone(summer.ms, 'UTC'), '2026-07-04 14:30');
  const tokyo = zonedTimeToUtc(parseDateTime('2026-12-30T00:30')!, 'Asia/Tokyo');
  assert.equal(dateTimeGroup(tokyo.ms), '291530Z DEC 26');
  // Spring forward: 02:30 on 2026-03-08 doesn't exist in New York.
  assert.equal(zonedTimeToUtc(parseDateTime('2026-03-08T02:30')!, 'America/New_York').note, 'skipped');
  // Fall back: 01:30 on 2026-11-01 happens twice; the first is EDT (05:30Z).
  const rep = zonedTimeToUtc(parseDateTime('2026-11-01T01:30')!, 'America/New_York');
  assert.equal(rep.note, 'repeated');
  assert.equal(formatInZone(rep.ms, 'UTC'), '2026-11-01 05:30');
  assert.equal(parseDateTime('2026-12-29'), null);
});

test('MGRS matches reference points from GeographicLib and mgrs.js', () => {
  const refs: [number, number, string][] = [
    [38.8977, -77.0365, '18SUJ2339407395'],
    [40.6892, -74.0445, '18TWL8073504695'],
    [51.5007, -0.1246, '30UXC9956709427'],
    [-33.8568, 151.2153, '56HLH3490052288'],
    [35.6586, 139.7454, '54SUE8643746808'],
    [0, 0, '31NAA6602100000'],
    [-0.5, -0.5, '30MYE7826544681'],
    [60, 5, '32VKM7697958157'],
    [59.9139, 10.7522, '32VNM9797943118'],
    [56.5, 3.5, '32VJH6162275290'],
    [56.5, 2.9, '31VDC9384361734'],
    [78.2232, 15.6267, '33XWG1427883355'],
    [72.5, 5, '31XEA6711545822'],
    [80, 25, '35XMJ6123582252'],
    [-79.9, 0, '31CDM4129228062'],
    [21.3069, -157.8583, '04QFJ1841756542'],
    [-77.8419, 166.6863, '58CEU3964158704'],
  ];
  for (const [lat, lon, mgrs] of refs) assert.equal(toMgrs(lat, lon)!.replace(/ /g, ''), mgrs, lat + ',' + lon);
  assert.equal(toMgrs(-80.1, 0), null);
  assert.equal(toMgrs(84.1, 0), null);
  assert.equal(toMgrs(84, 0) !== null, true);
});

test('MGRS input round trips, including short grids', () => {
  for (const [lat, lon] of [[38.8977, -77.0365], [-33.8568, 151.2153], [78.2232, 15.6267], [60, 5], [-54.8, -68.3]]) {
    const m = toMgrs(lat, lon)!;
    const p = parseMgrs(m);
    assert.ok(p.ok, m);
    assert.ok(Math.abs(p.value.lat - lat) < 2e-5 && Math.abs(p.value.lon - lon) < 2e-5, m);
  }
  const short = parseMgrs('18SUJ2307');
  assert.ok(short.ok);
  assert.ok(Math.abs(short.value.lat - 38.8977) < 0.01 && Math.abs(short.value.lon + 77.0365) < 0.01);
  assert.equal(parseMgrs('18SUJ233').ok, false);
  assert.equal(parseMgrs('hello').ok, false);
});

test('coordinate text formats and parsing', () => {
  assert.equal(formatDms(38.8977, true), '38° 53′ 51.72″ N');
  assert.equal(formatDms(-77.0365, false), '77° 02′ 11.40″ W');
  assert.equal(formatDdm(38.8977, true), '38° 53.8620′ N');
  const p = (t: string, lat = true) => {
    const r = parseAngle(t, lat);
    assert.ok(r.ok, t);
    return r.value;
  };
  assert.equal(p('38.8977'), 38.8977);
  assert.ok(Math.abs(p('38 53 51.72 N') - 38.8977) < 1e-6);
  assert.ok(Math.abs(p(`38°53'51.72"N`) - 38.8977) < 1e-6);
  assert.ok(Math.abs(p('38 53.862 N') - 38.8977) < 1e-6);
  assert.ok(Math.abs(p('77 02 11.4 W', false) + 77.0365) < 1e-6);
  assert.equal(p('-77.0365', false), -77.0365);
  assert.equal(parseAngle('38 61 0 N', true).ok, false);
  assert.equal(parseAngle('91', true).ok, false);
  assert.equal(parseAngle('38 N', false).ok, false);
});

test('percent modes', () => {
  const run = (v: Record<string, string>) => percentSchema.compute({ mode: 'of', x: '', y: '', a: '', b: '', ...v });
  const val = (r: ReturnType<typeof run>) => (r?.ok ? r.cards[0].rows[0].value : r);
  assert.equal(val(run({ x: '15', y: '80' })), '12');
  assert.equal(val(run({ mode: 'change', a: '50', b: '75' })), '+50%');
  assert.equal(val(run({ mode: 'change', a: '80', b: '60' })), '-25%');
  assert.equal(val(run({ mode: 'what', a: '30', b: '120' })), '25%');
  assert.equal(run({ x: '15' }), null);
  assert.equal(run({ mode: 'change', a: '0', b: '5' })?.ok, false);
  assert.equal(run({ mode: 'what', a: '5', b: '0' })?.ok, false);
});

test('voltage drop and the 3% wire size', () => {
  // 12 AWG copper: 1.588 ohm/1000 ft. 120 V, 15 A, 100 ft one way, DC: 2 * 100 * 15 * 0.001588.
  const r12 = AWG.find((w) => w.name === '12')!.ohmPer1000ft / 1000;
  const r = voltageDrop({ system: 'dc', voltage: 120, current: 15, length: 100, lengthUnit: 'ft', conductor: 'copper', awg: '12' })!;
  assert.ok(Math.abs(r.drop - 2 * 100 * 15 * r12) < 1e-12);
  assert.ok(Math.abs(r.percent - (r.drop / 120) * 100) < 1e-12);
  assert.ok(Math.abs(r.loadVoltage - (120 - r.drop)) < 1e-12);
  const three = voltageDrop({ system: 'three', voltage: 120, current: 15, length: 100, lengthUnit: 'ft', conductor: 'copper', awg: '12' })!;
  assert.ok(Math.abs(three.drop - Math.sqrt(3) * 100 * 15 * r12) < 1e-12);
  const metric = voltageDrop({ system: 'dc', voltage: 120, current: 15, length: 30.48, lengthUnit: 'm', conductor: 'copper', awg: '12' })!;
  assert.ok(Math.abs(metric.drop - r.drop) < 1e-9);
  const al = voltageDrop({ system: 'dc', voltage: 120, current: 15, length: 100, lengthUnit: 'ft', conductor: 'aluminum', awg: '12' })!;
  assert.ok(Math.abs(al.drop - r.drop * ALUMINUM_FACTOR) < 1e-12);
  assert.ok(ALUMINUM_FACTOR > 1.63 && ALUMINUM_FACTOR < 1.65);
  // Suggested wire is the thinnest that stays within 3%.
  assert.ok(r.suggested !== null);
  const s = voltageDrop({ ...{ system: 'dc' as const, voltage: 120, current: 15, length: 100, lengthUnit: 'ft' as const, conductor: 'copper' as const }, awg: r.suggested! })!;
  assert.ok(s.percent <= 3);
  const idx = AWG.findIndex((w) => w.name === r.suggested);
  if (idx < AWG.length - 1) {
    const thinner = voltageDrop({ system: 'dc', voltage: 120, current: 15, length: 100, lengthUnit: 'ft', conductor: 'copper', awg: AWG[idx + 1].name })!;
    assert.ok(thinner.percent > 3);
  }
  assert.equal(voltageDropSchema.compute({ system: 'dc', voltage: '', current: '', length: '', lengthUnit: 'ft', conductor: 'copper', awg: '12' }), null);
  assert.equal(voltageDropSchema.compute({ system: 'dc', voltage: '0', current: '1', length: '1', lengthUnit: 'ft', conductor: 'copper', awg: '12' })?.ok, false);
});

test('the parser reads x only when a value is given', () => {
  assert.deepEqual(evaluate('2x + 1', { degrees: true, ans: 0, x: 3 }), { ok: true, value: 7 });
  assert.deepEqual(evaluate('2 sin(x) + 1', { degrees: true, ans: 0, x: 30 }), { ok: true, value: 2 });
  assert.deepEqual(evaluate('x^2', { degrees: false, ans: 0, x: -3 }), { ok: true, value: 9 });
  assert.equal(evaluate('x', { degrees: true, ans: 0 }).ok, false);
  assert.equal(evaluate('2+2', { degrees: true, ans: 0 }).ok, true);
});

test('sampling breaks tan at its asymptotes, and zeros and intersections are found', () => {
  const pts = sample('tan(x)', { xMin: -10, xMax: 10, yMin: -10, yMax: 10 }, 400, false);
  const breaks = pts.filter((p) => p.y === null).length;
  assert.ok(breaks >= 6, 'breaks ' + breaks);
  const zeros = findRoots((x) => evalAt('sin(x)', x, false), -7, 7);
  assert.equal(zeros.length, 5);
  assert.ok(Math.abs(zeros[2]) < 1e-9);
  assert.ok(Math.abs(Math.abs(zeros[3]) - Math.PI) < 1e-9);
  const tanRoots = findRoots((x) => evalAt('tan(x)', x, false), -3, 3);
  assert.equal(tanRoots.length, 1);
  const marks = findMarks(
    [
      { index: 0, f: (x) => x },
      { index: 1, f: (x) => x * x - 2 },
    ],
    -5,
    5
  );
  const cross = marks.filter((m) => m.kind === 'cross').map((m) => m.x).sort((a, b) => a - b);
  assert.equal(cross.length, 2);
  assert.ok(Math.abs(cross[0] + 1) < 1e-6 && Math.abs(cross[1] - 2) < 1e-6);
  assert.deepEqual(ticks(-10, 10, 5), [-10, -5, 0, 5, 10]);
});

test('shop charts', () => {
  assert.equal(FRACTIONS.length, 64);
  assert.deepEqual(FRACTIONS[0], { fraction: '1/64"', decimal: '0.0156', mm: '0.40' });
  assert.deepEqual(FRACTIONS[31], { fraction: '1/2"', decimal: '0.5000', mm: '12.70' });
  assert.deepEqual(FRACTIONS[63], { fraction: '1"', decimal: '1.0000', mm: '25.40' });
  assert.equal(UNC_TAPS.find((t) => t.thread === '1/4"-20')?.tap, '#7 (0.2010")');
  assert.equal(METRIC_TAPS.length, 10);
  assert.equal(SAE_TORQUE.length, 10);
});

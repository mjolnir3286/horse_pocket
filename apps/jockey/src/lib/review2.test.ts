import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coordPattern, maskAngle, maskMgrs, maskedPosition, parsePastedPosition } from './coordInput.ts';
import { parseAngle, parseMgrs, toMgrs } from './coords.ts';
import { addDays, daysApart, flipDays, formatInZone, parseDate, parseDateTime, zonedTimeToUtc } from './datetime.ts';
import { GRAPH_COLORS, addSlot, legendItems, markText, nearestCorner, readCorner, readSlots, saveSlots, toggleMark } from './graphSlots.ts';
import { EMPTY_DATA, sanitizeData } from './data.ts';
import { resetCalculator } from './reset.ts';
import { mapGridStep } from './worldMap.ts';

test('coordinate masks insert symbols, decimal points and MGRS spaces', () => {
  assert.equal(coordPattern('dms', true), "DD° MM' SS.S\"");
  assert.equal(maskAngle('340308', 'dms', true), "34° 03' 08\"");
  assert.equal(maskAngle('3403085', 'dms', true), "34° 03' 08.5\"");
  assert.equal(maskAngle('3403', 'dms', true), "34° 03'");
  assert.equal(maskAngle('38.8977', 'dd', true), '38.8977°');
  assert.equal(maskAngle('77.0365', 'dd', false), '77.0365°');
  assert.equal(maskAngle('385386', 'ddm', true), "38° 53.86'");
  assert.equal(maskAngle('', 'dd', true), '');
  assert.equal(maskMgrs('4qfj1234567890'), '4Q FJ 12345 67890');
  assert.equal(maskMgrs('18suj23394'), '18S UJ 23394');
  assert.equal(maskMgrs('18S UJ 23 07'), '18S UJ 23 07');
  for (const f of ['dd', 'dms', 'ddm'] as const) {
    const p = parseAngle(maskedPosition(-77.0365, f, false) + ' W', false);
    assert.ok(p.ok);
    assert.ok(Math.abs(p.value + 77.0365) < 1e-5);
  }
});

test('pasted coordinates identify the format and read signs and hemispheres', () => {
  const a = parsePastedPosition('38.8977, -77.0365', true);
  assert.deepEqual(a, { kind: 'pair', format: 'dd', point: { lat: 38.8977, lon: -77.0365 } });
  const b = parsePastedPosition('38° 53′ 51.72″ N, 77° 02′ 11.40″ W', true);
  assert.ok(b && b.kind === 'pair' && b.format === 'dms');
  assert.ok(Math.abs(b.point.lon + 77.0365) < 1e-5);
  const c = parsePastedPosition("38° 53.8620' N 77° 02.1900' W", false);
  assert.ok(c && c.kind === 'pair' && c.format === 'ddm');
  const m = parsePastedPosition('18S UJ 23394 07395', true);
  assert.ok(m && m.kind === 'pair' && m.format === 'mgrs');
  assert.deepEqual(parsePastedPosition('-12.5', true), { kind: 'single', format: 'dd', value: -12.5 });
  assert.equal(parsePastedPosition('hello', true), null);
  assert.equal(parsePastedPosition('95, 10', true), null);
});

test('MGRS zones have no leading zero, and input accepts both forms', () => {
  const g = toMgrs(21.3069, -157.8583)!;
  assert.equal(g, '4Q FJ 18417 56542');
  assert.deepEqual(parseMgrs('4Q FJ 18417 56542'), parseMgrs('04Q FJ 18417 56542'));
  assert.equal(toMgrs(85, 0), null);
});

test('signed days and positive distance between dates', () => {
  assert.equal(flipDays('5'), '-5');
  assert.equal(flipDays('-5'), '5');
  const start = parseDate('2026-12-29')!;
  assert.deepEqual(addDays(start, Number(flipDays('-3'))), { y: 2027, m: 1, d: 1 });
  assert.deepEqual(addDays(start, Number(flipDays('3'))), { y: 2026, m: 12, d: 26 });
  assert.equal(daysApart(start, parseDate('2026-12-01')!), 28);
  assert.equal(daysApart(parseDate('2026-12-01')!, start), 28);
});

test('fall-back DST choice selects the earlier daylight time or the later standard time', () => {
  const t = parseDateTime('2026-11-01T01:30')!;
  assert.equal(formatInZone(zonedTimeToUtc(t, 'America/New_York').ms, 'UTC'), '2026-11-01 05:30');
  assert.equal(formatInZone(zonedTimeToUtc(t, 'America/New_York', true).ms, 'UTC'), '2026-11-01 05:30');
  assert.equal(formatInZone(zonedTimeToUtc(t, 'America/New_York', false).ms, 'UTC'), '2026-11-01 06:30');
  const normal = parseDateTime('2026-11-01T02:30')!;
  assert.equal(zonedTimeToUtc(normal, 'America/New_York', false).note, null);
  const skipped = zonedTimeToUtc(parseDateTime('2026-03-08T02:30')!, 'America/New_York');
  assert.equal(formatInZone(skipped.ms, 'America/New_York'), '2026-03-08 03:30');
});

test('graph slots, legend, markers and readout corners', () => {
  let slots = readSlots({});
  while (slots.length < 8) slots = addSlot(slots);
  assert.deepEqual(slots.map((s) => s.color), GRAPH_COLORS.map((c) => c.value));
  assert.equal(addSlot(slots).length, 8);
  slots.splice(1, 1);
  slots = addSlot(slots);
  assert.equal(slots[7].color, GRAPH_COLORS[1].value);
  slots[0] = { ...slots[0], expr: 'x', label: 'Rise' };
  slots[1] = { ...slots[1], expr: '-x' };
  slots[2] = { ...slots[2], expr: '2', visible: false };
  const saved = saveSlots({ degrees: '0', corner: 'top-left' }, slots);
  assert.deepEqual(readSlots(saved), slots);
  const data = sanitizeData({ ...EMPTY_DATA, inputs: { graph: saved } })!;
  assert.deepEqual(readSlots(data.inputs.graph), slots);
  assert.equal(readCorner(data.inputs.graph.corner), 'top-left');
  assert.deepEqual(legendItems(slots).map((l) => l.label), ['Rise', 'y2']);

  const zero = { x: 0, y: 0, kind: 'zero' as const, curves: [0] };
  const cross = { x: 0, y: 0, kind: 'cross' as const, curves: [0, 1] };
  let marks = toggleMark([], zero);
  marks = toggleMark(marks, cross);
  assert.deepEqual(marks.map((m) => markText(m, slots)), ['M1 Zero x 0.00', 'M2 Rise ∩ y2 0.00, 0.00']);
  marks = toggleMark(marks, zero);
  assert.deepEqual(marks.map((m) => m.id), [2]);
  assert.equal(readCorner(undefined), 'bottom-right');
  assert.equal(nearestCorner(10, 10, 300, 200), 'top-left');
  assert.equal(nearestCorner(290, 10, 300, 200), 'top-right');
  assert.equal(nearestCorner(10, 190, 300, 200), 'bottom-left');
  assert.equal(nearestCorner(290, 190, 300, 200), 'bottom-right');
});

test('Unit Converter reset clears only the current category', () => {
  const converter = { category: 'speed', speedMode: 'data', travelValue: '3', travelFrom: 'mph', dataValue: '5', dataFrom: 'kbps', lengthValue: '8', lengthFrom: 'm', temperatureValue: '-2' };
  const data = { ...EMPTY_DATA, inputs: { converter } };
  assert.deepEqual(resetCalculator(data, 'converter').inputs.converter, { category: 'speed', speedMode: 'data', lengthValue: '8', lengthFrom: 'm', temperatureValue: '-2' });
  const length = resetCalculator({ ...data, inputs: { converter: { ...converter, category: 'length' } } }, 'converter');
  assert.equal(length.inputs.converter.lengthValue, undefined);
  assert.equal(length.inputs.converter.dataValue, '5');
  assert.equal(length.inputs.converter.category, 'length');
});

test('world map grid spacing follows zoom down to one degree', () => {
  const v = (span: number) => ({ xMin: 0, xMax: span, yMin: 0, yMax: span });
  assert.equal(mapGridStep(v(360), 360), 30);
  assert.equal(mapGridStep(v(60), 360), 10);
  assert.equal(mapGridStep(v(30), 360), 5);
  assert.equal(mapGridStep(v(5), 360), 1);
  assert.equal(mapGridStep(v(1), 360), 1);
});

test('decimal degrees keeps the typed decimal point and does not pad leading zeros', () => {
  assert.equal(maskAngle('77.03', 'dd', false), '77.03°');
  assert.equal(maskAngle('7.5', 'dd', true), '7.5°');
  assert.equal(maskAngle('77', 'dd', false), '77°');
  assert.equal(maskAngle('77.', 'dd', false), '77.°');
  assert.equal(maskAngle('7703', 'dd', false), '770°');
  assert.equal(maskedPosition(-77.0365, 'dd', false), '77.036500°');
  assert.equal(maskedPosition(5.5, 'dd', true), '5.500000°');
  const p = parseAngle(maskAngle('77.03', 'dd', false) + ' W', false);
  assert.ok(p.ok && Math.abs(p.value + 77.03) < 1e-9);
});

test('DMS and DDM longitude use two degree digits when three cannot be a longitude', () => {
  assert.equal(maskAngle('770308', 'dms', false), "77° 03' 08\"");
  assert.equal(maskAngle('770308', 'ddm', false), "77° 03.08'");
  assert.equal(maskAngle('190308', 'dms', false), "19° 03' 08\"");
  assert.equal(maskAngle('1810308', 'dms', false), "18° 10' 30.8\"");
  assert.equal(maskAngle('1200308', 'dms', false), "120° 03' 08\"");
  assert.equal(maskAngle('1800000', 'dms', false), "180° 00' 00\"");
  assert.equal(maskAngle('0770308', 'dms', false), "077° 03' 08\"");
  assert.equal(maskAngle('0120308', 'dms', false), "012° 03' 08\"");
  assert.equal(maskAngle('053008', 'dms', true), "05° 30' 08\"");
  assert.equal(maskAngle('340308', 'dms', true), "34° 03' 08\"");
});

test('graphing reset clears a saved degrees choice so the default radians setting returns', () => {
  const data = sanitizeData({ ...EMPTY_DATA, inputs: { graph: { degrees: '1', eq0: 'sin(x)' } } });
  const next = resetCalculator(data, 'graph');
  assert.equal(next.inputs.graph, undefined);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { ALUMINUM_PAIRINGS, gasOptions, parseThickness, pointAt, weldingSetup } from './welding.ts';

test('thickness accepts decimals and fractions', () => {
  assert.equal(parseThickness('1/8', 'in'), 0.125);
  assert.equal(parseThickness('3.175', 'mm'), 3.175 / 25.4);
  assert.equal(parseThickness('', 'in'), null);
  assert.equal(parseThickness('abc', 'in'), 'bad');
  assert.equal(parseThickness('0', 'in'), 'bad');
});

test('mild steel processes return sourced fillers', () => {
  const stick = weldingSetup({ process: 'stick', metal: 'mild', thickness: '1/8', unit: 'in' });
  assert.ok(stick && !('error' in stick));
  assert.equal(stick.filler, 'E7018');
  assert.equal(stick.amps, '70\u2013110 A');
  assert.equal(stick.size, '3/32"');

  const mig = weldingSetup({ process: 'mig', metal: 'mild', thickness: '0.125', unit: 'in' });
  assert.ok(mig && !('error' in mig));
  assert.equal(mig.filler, 'ER70S-6');
  assert.equal(mig.amps, '135\u2013160 A');
  assert.equal(mig.volts, '19\u201321 V');

  const tig = weldingSetup({ process: 'tig', metal: 'mild', thickness: '1/8', unit: 'in' });
  assert.ok(tig && !('error' in tig));
  assert.equal(tig.filler, 'ER70S-2');
  assert.equal(tig.polarity, 'DCEN');

  const flux = weldingSetup({ process: 'flux', metal: 'mild', thickness: '1/8', unit: 'in', gas: 'self' });
  assert.ok(flux && !('error' in flux));
  assert.equal(flux.filler, 'E71T-11');
  assert.equal(flux.polarity, 'DCEN');
});

test('outside the sourced range does not invent amperage', () => {
  const r = weldingSetup({ process: 'tig', metal: 'mild', thickness: '1', unit: 'in' });
  assert.ok(r && !('error' in r));
  assert.equal(r.outside, true);
  assert.equal(r.amps, undefined);
});

test('unsupported combinations say so', () => {
  const a = weldingSetup({ process: 'flux', metal: 'aluminum', thickness: '1/8', unit: 'in' });
  const b = weldingSetup({ process: 'stick', metal: 'magnesium', thickness: '1/8', unit: 'in' });
  assert.ok(a && !('error' in a) && a.note);
  assert.ok(b && !('error' in b) && b.note);
});

test('cast aluminum fillers follow the issue', () => {
  const a = weldingSetup({ process: 'tig', metal: 'aluminum', alloy: '356', thickness: '1/8', unit: 'in' });
  const b = weldingSetup({ process: 'tig', metal: 'aluminum', alloy: '319', thickness: '1/8', unit: 'in' });
  const c = weldingSetup({ process: 'tig', metal: 'aluminum', alloy: '5xx-cast', thickness: '1/8', unit: 'in' });
  const d = weldingSetup({ process: 'tig', metal: 'aluminum', alloy: 'unknown', thickness: '1/8', unit: 'in' });
  assert.ok(a && !('error' in a) && a.filler === 'ER4043');
  assert.ok(b && !('error' in b) && b.filler === 'ER4145');
  assert.ok(c && !('error' in c) && c.filler === 'ER5356');
  assert.ok(d && !('error' in d) && d.filler === 'ER4043');
  assert.equal(ALUMINUM_PAIRINGS.find((r) => r.alloy === '319/355')?.filler, 'ER4145');
});

test('cast iron shows preheat and the cold method', () => {
  const r = weldingSetup({ process: 'stick', metal: 'cast-iron', thickness: '1/4', unit: 'in' });
  assert.ok(r && !('error' in r));
  assert.match(r.preheat?.[0] ?? '', /500/);
  assert.match(r.preheat?.[0] ?? '', /1400/);
  assert.match(r.notes?.[0] ?? '', /short beads/);
});

test('magnesium cast uses AZ92A and a fire note', () => {
  const r = weldingSetup({ process: 'tig', metal: 'magnesium', mg: 'cast', thickness: '1/8', unit: 'in' });
  assert.ok(r && !('error' in r));
  assert.equal(r.filler, 'ER AZ92A');
  assert.equal(r.polarity, 'AC');
  assert.match(r.preheat?.[0] ?? '', /400/);
  assert.match(r.notes?.[0] ?? '', /fire/);
});

test('copper filler and gas options', () => {
  const r = weldingSetup({ process: 'tig', metal: 'copper', thickness: '1/8', unit: 'in' });
  assert.ok(r && !('error' in r));
  assert.equal(r.filler, 'ERCu');
  assert.deepEqual(gasOptions('stick', 'mild', 0.125), []);
  assert.equal(gasOptions('tig', 'copper', 1 / 25.4)[0].id, 'ar');
  assert.equal(gasOptions('tig', 'copper', 6 / 25.4)[0].id, 'arhe');
});

test('nearest sourced point stays inside the span', () => {
  const pts = [
    { t: 0.0625, lo: 1, hi: 2 },
    { t: 0.125, lo: 3, hi: 4 },
  ];
  assert.equal(pointAt(pts, 0.06), null);
  assert.equal(pointAt(pts, 0.07)?.lo, 1);
  assert.equal(pointAt(pts, 0.12)?.lo, 3);
});

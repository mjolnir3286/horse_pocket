import assert from 'node:assert/strict';
import test from 'node:test';
import { ALUMINUM_PAIRINGS, TUNGSTEN_SIZE_RANGES, gasOptions, parseThickness, pointAt, weldingChartLinks, weldingSetup } from './welding.ts';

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
  assert.equal(mig.amps, '120\u2013170 A');
  assert.equal(mig.volts, '19\u201322 V');
  assert.equal(mig.gas, undefined);

  const tig = weldingSetup({ process: 'tig', metal: 'mild', thickness: '1/8', unit: 'in' });
  assert.ok(tig && !('error' in tig));
  assert.equal(tig.filler, 'ER70S-2');
  assert.equal(tig.polarity, 'DCEN');
  assert.equal(tig.size, '3/32"');

  const flux = weldingSetup({ process: 'flux', metal: 'mild', thickness: '1/8', unit: 'in', gas: 'self' });
  assert.ok(flux && !('error' in flux));
  assert.equal(flux.filler, 'E71T-11');
  assert.equal(flux.polarity, 'DCEN');
  assert.ok(flux.volts);

  const gasFlux = weldingSetup({ process: 'flux', metal: 'mild', thickness: '1/4', unit: 'in', gas: 'c25' });
  assert.ok(gasFlux && !('error' in gasFlux));
  assert.equal(gasFlux.filler, 'E71T-1');
  assert.equal(gasFlux.size, '0.045"');
  assert.equal(gasFlux.amps, '150\u2013285 A');
  assert.equal(gasFlux.volts, '22\u201333 V');
});

test('MIG mild amperage rises with thickness', () => {
  const thin = weldingSetup({ process: 'mig', metal: 'mild', thickness: '1/16', unit: 'in' });
  const thick = weldingSetup({ process: 'mig', metal: 'mild', thickness: '1/4', unit: 'in' });
  assert.ok(thin && !('error' in thin) && thin.ampBand);
  assert.ok(thick && !('error' in thick) && thick.ampBand);
  const a = thin.ampBand!;
  for (let i = 1; i < a.length; i++) {
    assert.ok(a[i].lo >= a[i - 1].lo);
    assert.ok(a[i].hi >= a[i - 1].hi);
  }
});

test('below the sourced range does not invent amperage', () => {
  const r = weldingSetup({ process: 'tig', metal: 'mild', thickness: '0.02', unit: 'in' });
  assert.ok(r && !('error' in r));
  assert.equal(r.outside, true);
  assert.equal(r.amps, undefined);
  assert.equal(r.notes?.includes('Use multiple passes.') ?? false, false);
});

test('above the sourced range keeps the last point for multiple passes', () => {
  const cases: [string, string, string, string?][] = [
    ['stick', 'mild', '5/16'],
    ['stick', 'stainless', '1/4'],
    ['stick', 'cast-iron', '3/8'],
    ['mig', 'stainless', '5/16'],
    ['mig', 'aluminum', '3/8'],
    ['tig', 'mild', '1/4'],
    ['tig', 'stainless', '1/4'],
    ['tig', 'aluminum', '1/4'],
    ['tig', 'copper', '3/8'],
    ['flux', 'mild', '1/2', 'c25'],
  ];
  for (const [process, metal, thickness, gas] of cases) {
    const last = weldingSetup({ process, metal, thickness, unit: 'in', gas });
    const thick = weldingSetup({ process, metal, thickness: '2', unit: 'in', gas });
    assert.ok(last && !('error' in last) && thick && !('error' in thick));
    assert.equal(thick.outside, undefined, process + ' ' + metal);
    assert.equal(thick.multiPass, true, process + ' ' + metal);
    assert.equal(thick.size, last.size, process + ' ' + metal);
    assert.equal(thick.amps, last.amps, process + ' ' + metal);
    assert.equal(thick.volts, last.volts, process + ' ' + metal);
    assert.equal(thick.thicknessIn, 2);
    assert.equal(thick.notes?.filter((n) => n === 'Use multiple passes.').length, 1);
    assert.equal(last.multiPass, undefined);
    assert.equal(last.notes?.includes('Use multiple passes.') ?? false, false);
  }
  const mild = weldingSetup({ process: 'stick', metal: 'mild', thickness: '1/2', unit: 'in' });
  assert.ok(mild && !('error' in mild));
  assert.equal(mild.size, '5/32"');
  assert.equal(mild.amps, '140\u2013175 A');
  const copper = weldingSetup({ process: 'tig', metal: 'copper', thickness: '20', unit: 'mm' });
  assert.ok(copper && !('error' in copper));
  assert.equal(copper.preheat?.[0], '750\u2013840 \u00b0F (400\u2013450 \u00b0C)');
});

test('processes with a published thickness limit stay outside the range', () => {
  for (const [process, thickness] of [['mig', '0.251'], ['mig', '2'], ['flux', '0.251'], ['flux', '2']]) {
    const r = weldingSetup({ process, metal: 'mild', thickness, unit: 'in', gas: process === 'flux' ? 'self' : 'c25' });
    assert.ok(r && !('error' in r));
    assert.equal(r.outside, true);
    assert.equal(r.amps, undefined);
    assert.equal(r.volts, undefined);
    assert.equal(r.size, undefined);
    assert.equal(r.multiPass, undefined);
    assert.equal(r.notes?.includes('Use multiple passes.') ?? false, false);
  }
});

test('stainless MIG does not carry 1/8 in. amperage to thicker metal', () => {
  for (const thickness of ['3/16', '1/4', '5/16', '1/2']) {
    const r = weldingSetup({ process: 'mig', metal: 'stainless', thickness, unit: 'in' });
    assert.ok(r && !('error' in r));
    assert.equal(r.amps, undefined);
    assert.equal(r.size, undefined);
    assert.ok(r.volts);
    assert.equal(r.notes?.includes('Use multiple passes.') ?? false, thickness === '1/2');
  }
  const thick = weldingSetup({ process: 'mig', metal: 'stainless', thickness: '1/2', unit: 'in' });
  assert.ok(thick && !('error' in thick));
  assert.equal(thick.volts, '24\u201326 V');
});

test('displayed amperage is rounded to whole amps', () => {
  const r = weldingSetup({ process: 'tig', metal: 'mild', thickness: '0.15', unit: 'in' });
  assert.ok(r && !('error' in r));
  assert.match(r.amps ?? '', /^\d+\u2013\d+ A$/);
  const al = weldingSetup({ process: 'tig', metal: 'aluminum', thickness: '0.15', unit: 'in' });
  assert.ok(al && !('error' in al));
  assert.equal(al.amps, '143–180 A');
  const flux = weldingSetup({ process: 'flux', metal: 'mild', thickness: '1/8', unit: 'in', gas: 'self' });
  assert.ok(flux && !('error' in flux));
  assert.equal(flux.volts, '17.5\u201319 V');
});

test('unsupported combinations name the usual process', () => {
  const a = weldingSetup({ process: 'flux', metal: 'aluminum', thickness: '1/8', unit: 'in' });
  const b = weldingSetup({ process: 'stick', metal: 'magnesium', thickness: '1/8', unit: 'in' });
  assert.ok(a && !('error' in a));
  assert.equal(a.note, 'No settings for this combination. Use TIG or MIG for aluminum.');
  assert.ok(b && !('error' in b));
  assert.equal(b.note, 'No settings for this combination. Use TIG for magnesium.');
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

test('cast iron shows preheat, the cold method, and amperage', () => {
  const r = weldingSetup({ process: 'stick', metal: 'cast-iron', thickness: '1/4', unit: 'in' });
  assert.ok(r && !('error' in r));
  assert.match(r.preheat?.[0] ?? '', /500/);
  assert.match(r.preheat?.[0] ?? '', /1400/);
  assert.match(r.notes?.[0] ?? '', /short beads/);
  assert.ok(r.amps);
});

test('magnesium wrought stays AZ61A and cast uses AZ92A', () => {
  const w = weldingSetup({ process: 'tig', metal: 'magnesium', mg: 'wrought', thickness: '1/8', unit: 'in' });
  const r = weldingSetup({ process: 'tig', metal: 'magnesium', mg: 'cast', thickness: '1/8', unit: 'in' });
  assert.ok(w && !('error' in w));
  assert.equal(w.filler, 'ER AZ61A');
  assert.ok(r && !('error' in r));
  assert.equal(r.filler, 'ER AZ92A');
  assert.equal(r.polarity, 'AC');
  assert.match(r.preheat?.[0] ?? '', /400/);
  assert.match(r.notes?.[0] ?? '', /fire/);
});

test('copper filler, amperage and gas options', () => {
  const r = weldingSetup({ process: 'tig', metal: 'copper', thickness: '1/8', unit: 'in' });
  assert.ok(r && !('error' in r));
  assert.equal(r.filler, 'ERCu');
  assert.ok(r.amps);
  assert.deepEqual(gasOptions('stick', 'mild', 0.125), []);
  assert.equal(gasOptions('tig', 'copper', 1 / 25.4)[0].id, 'ar');
  assert.equal(gasOptions('tig', 'copper', 6 / 25.4)[0].id, 'arhe');
});

test('interpolated point stays inside the span', () => {
  const pts = [
    { t: 0.0625, lo: 1, hi: 2 },
    { t: 0.125, lo: 3, hi: 4 },
  ];
  assert.equal(pointAt(pts, 0.06), null);
  assert.equal(pointAt(pts, 0.0625)?.lo, 1);
  const mid = pointAt(pts, (0.0625 + 0.125) / 2);
  assert.ok(mid && mid.lo > 1 && mid.lo < 3);
});

test('chart links depend on process and metal', () => {
  assert.deepEqual(weldingChartLinks({ process: 'stick', metal: 'mild' }), ['weld-rods']);
  assert.deepEqual(weldingChartLinks({ process: 'mig', metal: 'mild' }), ['weld-rods', 'weld-gases']);
  assert.deepEqual(weldingChartLinks({ process: 'tig', metal: 'aluminum' }), ['weld-rods', 'weld-gases', 'weld-aluminum', 'weld-tungsten']);
  assert.deepEqual(weldingChartLinks({ process: 'tig', metal: 'mild' }), ['weld-rods', 'weld-gases', 'weld-tungsten']);
  assert.equal(TUNGSTEN_SIZE_RANGES.length, 3);
});

test('stick amperage stays within the rod diameter limits', () => {
  const limits: Record<string, Record<string, [number, number]>> = {
    mild: { '3/32"': [70, 110], '1/8"': [90, 165], '5/32"': [125, 220] },
    stainless: { '3/32"': [40, 90], '1/8"': [70, 120], '5/32"': [100, 160] },
    'cast-iron': { '3/32"': [60, 100], '1/8"': [80, 150], '5/32"': [100, 200] },
  };
  for (const metal of ['mild', 'stainless', 'cast-iron'] as const) {
    for (let t = 0.03; t <= 0.4; t += 0.005) {
      const r = weldingSetup({ process: 'stick', metal, thickness: String(t), unit: 'in' });
      assert.ok(r && !('error' in r));
      if (!r.amps || !r.size) continue;
      const m = r.amps.match(/([\d.]+)(?:\u2013([\d.]+))?/);
      assert.ok(m, r.amps);
      const lo = Number(m[1]);
      const hi = m[2] ? Number(m[2]) : lo;
      const lim = limits[metal][r.size];
      assert.ok(lim, metal + ' ' + r.size);
      assert.ok(lo >= lim[0] - 0.6, metal + ' ' + t + ' ' + r.amps + ' ' + r.size);
      assert.ok(hi <= lim[1] + 0.6, metal + ' ' + t + ' ' + r.amps + ' ' + r.size);
    }
  }
  const thin = weldingSetup({ process: 'stick', metal: 'mild', thickness: '16ga'.replace('16ga', '0.06'), unit: 'in' });
  assert.ok(thin && !('error' in thin));
  assert.equal(thin.amps, undefined);
  assert.equal(thin.outside, true);
});

test('MIG offers only the gas the settings are for', () => {
  assert.deepEqual(gasOptions('mig', 'mild', 0.125).map((g) => g.id), ['c25']);
  assert.deepEqual(gasOptions('mig', 'stainless', 0.125).map((g) => g.id), ['tri']);
  assert.deepEqual(gasOptions('flux', 'mild', 0.125).map((g) => g.id), ['self', 'c25']);
});

test('copper preheat is not room temperature and continues on thick copper', () => {
  const thin = weldingSetup({ process: 'tig', metal: 'copper', thickness: '1', unit: 'mm' });
  assert.ok(thin && !('error' in thin));
  assert.equal(thin.preheat?.[0], 'None');
  const migThin = weldingSetup({ process: 'mig', metal: 'copper', thickness: '3', unit: 'mm' });
  assert.ok(migThin && !('error' in migThin));
  assert.match(migThin.preheat?.[0] ?? '', /Up to 210/);
  assert.match(migThin.notes?.join(' ') ?? '', /No amperage data for this combination/);
  const gap = weldingSetup({ process: 'mig', metal: 'copper', thickness: '14', unit: 'mm' });
  assert.ok(gap && !('error' in gap));
  assert.match(gap.preheat?.[0] ?? '', /660/);
  const thick = weldingSetup({ process: 'tig', metal: 'copper', thickness: '20', unit: 'mm' });
  assert.ok(thick && !('error' in thick));
  assert.match(thick.preheat?.[0] ?? '', /750/);
  const mid = weldingSetup({ process: 'tig', metal: 'copper', thickness: '3', unit: 'mm' });
  assert.ok(mid && !('error' in mid));
  assert.equal(mid.preheat?.[0], 'About 120 °F (50 °C)');
});

test('magnesium TIG notes missing amperage', () => {
  const r = weldingSetup({ process: 'tig', metal: 'magnesium', thickness: '1/8', unit: 'in' });
  assert.ok(r && !('error' in r));
  assert.match(r.notes?.join(' ') ?? '', /No amperage data for this combination/);
});

test('aluminum MIG keeps ER1100 and ER4145', () => {
  const a = weldingSetup({ process: 'mig', metal: 'aluminum', alloy: '1100', thickness: '1/8', unit: 'in' });
  const b = weldingSetup({ process: 'mig', metal: 'aluminum', alloy: '319', thickness: '1/8', unit: 'in' });
  assert.ok(a && !('error' in a));
  assert.equal(a.filler, 'ER1100');
  assert.ok(b && !('error' in b));
  assert.equal(b.filler, 'ER4145');
});

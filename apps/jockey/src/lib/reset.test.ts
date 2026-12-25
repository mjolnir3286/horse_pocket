import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMPTY_DATA, type AppData } from './data.ts';
import { resetCalculator } from './reset.ts';

const filled = (): AppData => ({
  ...EMPTY_DATA,
  degrees: false,
  history: [{ expr: '2+2', result: '4' }],
  inputs: {
    standard: { expr: '12×3', science: '1' },
    area: { shape: 'circle', area_circle_a: '5', unit: 'ft' },
    azel: { siteId: 's1', siteName: 'Home', lat: '38', lon: '-77', satId: 'g1', satLon: '-99' },
    link: { presetId: 'p1', presetName: 'Ku', ghz: '12', siteId: 's1', satId: 'g1' },
  },
  sites: [{ id: 's1', name: 'Home', code: 'HOME', lat: 38, lon: -77, alt: 0 }],
  satellites: [{ id: 'g1', name: 'Sat', code: '', lon: -99, inclination: 0 }],
  links: [{ id: 'p1', name: 'Ku', code: '', inputs: { ghz: '12' } }],
});

test('reset clears a form calculator back to its starting form, including the picked saved items', () => {
  for (const id of ['area', 'azel', 'link']) {
    const next = resetCalculator(filled(), id);
    assert.equal(next.inputs[id], undefined, id);
  }
});

test('reset leaves other calculators and saved sites, satellites, setups and history alone', () => {
  const before = filled();
  const next = resetCalculator(before, 'azel');
  assert.deepEqual(next.inputs.area, before.inputs.area);
  assert.deepEqual(next.inputs.link, before.inputs.link);
  assert.deepEqual(next.inputs.standard, before.inputs.standard);
  assert.equal(next.sites, before.sites);
  assert.equal(next.satellites, before.satellites);
  assert.equal(next.links, before.links);
  assert.equal(next.history, before.history);
});

test('reset on Standard / Scientific clears the expression and keeps Scientific keys, angle unit and history', () => {
  const before = filled();
  const next = resetCalculator(before, 'standard');
  assert.deepEqual(next.inputs.standard, { expr: '', science: '1' });
  assert.equal(next.degrees, false);
  assert.equal(next.history, before.history);
});

test('reset on a calculator that is already clear changes nothing', () => {
  const before = filled();
  assert.equal(resetCalculator(before, 'subnet'), before);
  const cleared = resetCalculator(before, 'standard');
  assert.equal(resetCalculator(cleared, 'standard'), cleared);
});

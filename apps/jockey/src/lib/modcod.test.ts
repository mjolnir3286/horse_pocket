import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MODCODS,
  bandwidthHz,
  cnFromCpn,
  cktFromCn,
  cktFromEbn0,
  cpnFromCn,
  dataRate,
  ebn0FromCn,
  ebn0OffsetDb,
  modCodById,
  symbolFactor,
  symbolRate,
} from './modcod.ts';
import { modCodSchema } from '../registry/schemas/modcod.ts';
import { EMPTY_DATA, type AppData } from './data.ts';
import { resetCalculator } from './reset.ts';

const close = (a: number, b: number, tolerance = 1e-9) => assert.ok(Math.abs(a - b) <= tolerance, `${a} is not within ${tolerance} of ${b}`);

test('all six MOD/COD presets give the chart symbol rate and bandwidth factors', () => {
  const expected: Record<string, [number, number, number, number]> = {
    // [phases, rc, ICSR / TDR, bandwidth / TDR]
    'bpsk-uc': [2, 1, 1, 2],
    'bpsk-12': [2, 0.5, 2, 4],
    'bpsk-34': [2, 0.75, 4 / 3, 8 / 3],
    'qpsk-uc': [4, 1, 0.5, 1],
    'qpsk-12': [4, 0.5, 1, 2],
    'qpsk-34': [4, 0.75, 2 / 3, 4 / 3],
  };
  assert.equal(MODCODS.length, 6);
  for (const m of MODCODS) {
    const [phases, rc, sym, bw] = expected[m.id];
    assert.equal(m.phases, phases, m.id);
    assert.equal(m.rc, rc, m.id);
    close(symbolFactor(m), sym);
    close(symbolRate(m, 1e6), sym * 1e6, 1e-6);
    close(bandwidthHz(symbolRate(m, 1e6)), bw * 1e6, 1e-6);
    close(dataRate(m, symbolRate(m, 12345)), 12345, 1e-6);
  }
});

test('Eb/N0 minus C/N matches the relationship table for each MOD/COD', () => {
  close(ebn0OffsetDb(modCodById('bpsk-uc')), 0);
  close(ebn0OffsetDb(modCodById('bpsk-12')), 3.0103, 1e-4);
  close(ebn0OffsetDb(modCodById('bpsk-34')), 1.2494, 1e-4);
  close(ebn0OffsetDb(modCodById('qpsk-uc')), -3.0103, 1e-4);
  close(ebn0OffsetDb(modCodById('qpsk-12')), 0);
  close(ebn0OffsetDb(modCodById('qpsk-34')), -1.7609, 1e-4);
});

test('(C+N)/N and C/N convert both ways and round-trip', () => {
  close(cnFromCpn(10)!, 9.5424, 1e-4);
  close(cnFromCpn(3)!, 0, 0.03);
  close(cpnFromCn(0), 3.0103, 1e-4);
  for (const cn of [-10, -3, 0, 5, 12.5, 30]) close(cnFromCpn(cpnFromCn(cn))!, cn, 1e-9);
  for (const cpn of [0.1, 1, 3, 10, 25]) close(cpnFromCn(cnFromCpn(cpn)!), cpn, 1e-9);
});

test('(C+N)/N at or below 0 dB has no C/N', () => {
  assert.equal(cnFromCpn(0), null);
  assert.equal(cnFromCpn(-4), null);
  const r = modCodSchema.compute({ mode: 'cn', cnDir: 'cpn', cnValue: '0' });
  assert.ok(r && !r.ok && /above 0 dB/.test(r.error));
  const low = modCodSchema.compute({ mode: 'cn', cnDir: 'cpn', cnValue: '-2' });
  assert.ok(low && !low.ok);
  const reverse = modCodSchema.compute({ mode: 'cn', cnDir: 'cn', cnValue: '-5' });
  assert.ok(reverse && reverse.ok);
});

test('C/N, Eb/N0 and C/kT agree: Eb/N0 + 10·log10(TDR) equals C/N + 10·log10(ICSR)', () => {
  for (const m of MODCODS) {
    for (const tdr of [1200, 256e3, 10e6]) {
      const icsr = symbolRate(m, tdr);
      const cn = 7.3;
      const ebn0 = ebn0FromCn(cn, m);
      close(cktFromEbn0(ebn0, tdr), cktFromCn(cn, icsr), 1e-9);
      // 3 dB bandwidth equals ICSR, so C/N + 10·log10(3 dB BW) is the same C/kT.
      close(cn + 10 * Math.log10(icsr), cktFromCn(cn, icsr), 1e-12);
    }
  }
});

const rowsOf = (r: ReturnType<typeof modCodSchema.compute>) => {
  assert.ok(r && r.ok, JSON.stringify(r));
  return Object.fromEntries(r.cards.flatMap((c) => c.rows.map((row) => [row.label, row.value])));
};

test('the calculator shows symbol rate, bandwidth and the Eb/N0 offset', () => {
  assert.equal(modCodSchema.compute({ mode: 'rate', modcod: 'bpsk-uc', tdr: '', tdrUnit: 'kbps' }), null);
  const rows = rowsOf(modCodSchema.compute({ mode: 'rate', modcod: 'qpsk-34', tdr: '3', tdrUnit: 'Mbps' }));
  assert.equal(rows['Channel symbol rate (ICSR)'], '2 Msps');
  assert.equal(rows['Allocated bandwidth (2 × ICSR)'], '4 MHz');
  assert.equal(rows['3 dB bandwidth (= ICSR)'], '2 MHz');
  assert.equal(rows['Eb/N0 − C/N'], '−1.76 dB');
  const bad = modCodSchema.compute({ mode: 'rate', modcod: 'bpsk-uc', tdr: '0', tdrUnit: 'kbps' });
  assert.ok(bad && !bad.ok);
});

test('the ratios mode works from C/N, Eb/N0, C/kT, (C+N)/N and from the symbol rate', () => {
  const fromCn = rowsOf(modCodSchema.compute({ mode: 'ratios', modcod2: 'bpsk-12', known: 'cn', ratio: '6', rateKind: 'tdr', rate: '1', rateUnit: 'Mbps' }));
  assert.equal(fromCn['C/N'], '6.00 dB');
  assert.equal(fromCn['Eb/N0'], '9.01 dB');
  assert.equal(fromCn['C/kT (C/N0)'], '69.01 dB-Hz');
  assert.equal(fromCn['Channel symbol rate (ICSR)'], '2 Msps');

  const fromEbn0 = rowsOf(modCodSchema.compute({ mode: 'ratios', modcod2: 'qpsk-uc', known: 'ebn0', ratio: '5', rateKind: 'tdr', rate: '1000', rateUnit: 'kbps' }));
  assert.equal(fromEbn0['C/N'], '8.01 dB');

  const fromCkt = rowsOf(modCodSchema.compute({ mode: 'ratios', modcod2: 'bpsk-uc', known: 'ckt', ratio: '70', rateKind: 'icsr', rate: '2', symUnit: 'Mpps' }));
  assert.equal(fromCkt['C/N'], '6.99 dB');
  assert.equal(fromCkt['Eb/N0'], '6.99 dB');
  assert.equal(fromCkt['Total data rate (TDR)'], '2 Mbps');

  const fromCpn = rowsOf(modCodSchema.compute({ mode: 'ratios', modcod2: 'qpsk-12', known: 'cpn', ratio: '10', rateKind: 'tdr', rate: '1', rateUnit: 'Mbps' }));
  assert.equal(fromCpn['C/N'], '9.54 dB');
  assert.equal(fromCpn['Eb/N0'], '9.54 dB');

  const noRate = modCodSchema.compute({ mode: 'ratios', modcod2: 'bpsk-uc', known: 'cn', ratio: '6', rateKind: 'tdr', rate: '' });
  const noRateRows = rowsOf(noRate);
  assert.equal(noRateRows['Eb/N0'], '6.00 dB');
  assert.equal(noRateRows['C/kT (C/N0)'], 'Enter the data rate or symbol rate.');
  const cktNoRate = modCodSchema.compute({ mode: 'ratios', modcod2: 'bpsk-uc', known: 'ckt', ratio: '70', rateKind: 'tdr', rate: '' });
  assert.ok(cktNoRate && !cktNoRate.ok);
});

test('reset clears MOD/COD & Link Ratios back to its starting form', () => {
  const before: AppData = { ...EMPTY_DATA, inputs: { modcod: { mode: 'ratios', ratio: '6' }, area: { shape: 'circle' } } };
  const next = resetCalculator(before, 'modcod');
  assert.equal(next.inputs.modcod, undefined);
  assert.deepEqual(next.inputs.area, before.inputs.area);
});

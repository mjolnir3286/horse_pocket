import { fix, fmt, num, si } from '../../lib/format.ts';
import {
  MODCODS,
  bandwidthHz,
  cnFromCkt,
  cnFromCpn,
  cnFromEbn0,
  cktFromEbn0,
  cpnFromCn,
  dataRate,
  ebn0FromCn,
  ebn0FromCkt,
  ebn0OffsetDb,
  modCodById,
  symbolFactor,
  symbolRate,
} from '../../lib/modcod.ts';
import type { CalculatorSchema, ComputeResult, FieldValues, OutputRow } from '../types.ts';

const RATE_UNITS: Record<string, number> = { bps: 1, kbps: 1e3, Mbps: 1e6 };
const SYMBOL_UNITS: Record<string, number> = { pps: 1, kpps: 1e3, Mpps: 1e6 };
const opts = (values: readonly string[]) => values.map((value) => ({ value, label: value }));
const mode = (id: string) => (v: FieldValues) => v.mode === id;
const MODCOD_OPTIONS = MODCODS.map((m) => ({ value: m.id, label: m.label }));

const NOT_NUMBER = { ok: false, error: "That isn't a number." } as const;

/** Symbol rates in pps, ksps or Msps. */
function symbols(pps: number): string {
  if (pps >= 1e6 * 0.9999999) return `${fmt(pps / 1e6, 5)} Msps`;
  if (pps >= 1e3 * 0.9999999) return `${fmt(pps / 1e3, 5)} ksps`;
  return `${fmt(pps, 5)} pps`;
}

const db = (n: number) => `${fix(n)} dB`;
const signedDb = (n: number) => (Math.abs(n) < 0.005 ? '0 dB' : `${n > 0 ? '+' : '−'}${fix(Math.abs(n))} dB`);

/** A multiplier like "1", "4/3" or "2.5". */
function factorText(f: number): string {
  const fractions: [number, string][] = [
    [1, '1'],
    [0.5, '1/2'],
    [2, '2'],
    [4, '4'],
    [4 / 3, '4/3'],
    [8 / 3, '8/3'],
    [2 / 3, '2/3'],
  ];
  return fractions.find(([n]) => Math.abs(n - f) < 1e-9)?.[1] ?? fmt(f, 4);
}

function rateMode(v: FieldValues): ComputeResult {
  if (!v.tdr?.trim()) return null;
  const n = num(v.tdr);
  if (n === null) return NOT_NUMBER;
  if (n <= 0) return { ok: false, error: 'Data rate must be above 0.' };
  const m = modCodById(v.modcod);
  const tdr = n * (RATE_UNITS[v.tdrUnit] ?? 1);
  const icsr = symbolRate(m, tdr);
  const f = symbolFactor(m);
  return {
    ok: true,
    cards: [
      {
        rows: [
          { label: 'Channel symbol rate (ICSR)', value: symbols(icsr), primary: true },
          { label: 'Allocated bandwidth (2 × ICSR)', value: si(bandwidthHz(icsr), 'Hz') },
          { label: '3 dB bandwidth (= ICSR)', value: si(icsr, 'Hz') },
          { label: 'Eb/N0 − C/N', value: signedDb(ebn0OffsetDb(m)) },
          { label: 'ICSR / TDR', value: `${factorText(f)} × TDR` },
        ],
      },
    ],
  };
}

function cnMode(v: FieldValues): ComputeResult {
  if (!v.cnValue?.trim()) return null;
  const n = num(v.cnValue);
  if (n === null) return NOT_NUMBER;
  if (v.cnDir === 'cn') {
    return {
      ok: true,
      cards: [
        {
          rows: [
            { label: '(C+N)/N', value: db(cpnFromCn(n)), primary: true },
            { label: 'C/N', value: db(n) },
          ],
        },
      ],
    };
  }
  const cn = cnFromCpn(n);
  if (cn === null) return { ok: false, error: '(C+N)/N must be above 0 dB.' };
  return {
    ok: true,
    cards: [
      {
        rows: [
          { label: 'C/N', value: db(cn), primary: true },
          { label: '(C+N)/N', value: db(n) },
        ],
      },
    ],
  };
}

function ratiosMode(v: FieldValues): ComputeResult {
  const known = v.known;
  const hasRatio = !!v.ratio?.trim();
  const hasRate = !!v.rate?.trim();
  if (!hasRatio && !hasRate) return null;
  const m = modCodById(v.modcod2);

  let tdr: number | null = null;
  let icsr: number | null = null;
  if (hasRate) {
    const n = num(v.rate);
    if (n === null) return NOT_NUMBER;
    if (n <= 0) return { ok: false, error: 'Rate must be above 0.' };
    if (v.rateKind === 'icsr') {
      icsr = n * (SYMBOL_UNITS[v.symUnit] ?? 1);
      tdr = dataRate(m, icsr);
    } else {
      tdr = n * (RATE_UNITS[v.rateUnit] ?? 1);
      icsr = symbolRate(m, tdr);
    }
  }

  let cn: number | null = null;
  let ebn0: number | null = null;
  let ckt: number | null = null;
  let cpn: number | null = null;
  if (hasRatio) {
    const n = num(v.ratio);
    if (n === null) return NOT_NUMBER;
    if (known === 'cpn') {
      cpn = n;
      cn = cnFromCpn(n);
      if (cn === null) return { ok: false, error: '(C+N)/N must be above 0 dB.' };
      ebn0 = ebn0FromCn(cn, m);
    } else if (known === 'ebn0') {
      ebn0 = n;
      cn = cnFromEbn0(n, m);
    } else if (known === 'ckt') {
      if (tdr === null || icsr === null) return { ok: false, error: 'Enter the data rate or symbol rate for C/kT.' };
      ckt = n;
      ebn0 = ebn0FromCkt(n, tdr);
      cn = cnFromCkt(n, icsr);
    } else {
      cn = n;
      ebn0 = ebn0FromCn(n, m);
    }
    if (ckt === null && tdr !== null && icsr !== null && ebn0 !== null && cn !== null) {
      ckt = cktFromEbn0(ebn0, tdr);
    }
  }

  const rows: OutputRow[] = [];
  if (cn !== null && ebn0 !== null) {
    const primary = known === 'ebn0' ? 'ebn0' : known === 'ckt' ? 'ckt' : 'cn';
    if (cpn !== null) rows.push({ label: '(C+N)/N', value: db(cpn) });
    rows.push({ label: 'C/N', value: db(cn), primary: primary === 'cn' });
    rows.push({ label: 'Eb/N0', value: db(ebn0), primary: primary === 'ebn0' });
    if (ckt !== null) rows.push({ label: 'C/kT (C/N0)', value: `${fix(ckt)} dB-Hz`, primary: primary === 'ckt' });
    rows.push({ label: 'Eb/N0 − C/N', value: signedDb(ebn0OffsetDb(m)) });
  }
  if (tdr !== null && icsr !== null) {
    rows.push({ label: 'Total data rate (TDR)', value: si(tdr, 'bps') });
    rows.push({ label: 'Channel symbol rate (ICSR)', value: symbols(icsr) });
    rows.push({ label: 'Allocated bandwidth (2 × ICSR)', value: si(bandwidthHz(icsr), 'Hz') });
  }
  if (rows.length === 0) return null;
  const cards = [{ rows }];
  if (cn !== null && ckt === null) {
    return { ok: true, cards: [...cards, { rows: [{ label: 'C/kT (C/N0)', value: 'Enter the data rate or symbol rate.', wide: true }] }] };
  }
  return { ok: true, cards };
}

function compute(v: FieldValues): ComputeResult {
  if (v.mode === 'cn') return cnMode(v);
  if (v.mode === 'ratios') return ratiosMode(v);
  return rateMode(v);
}

export const modCodSchema: CalculatorSchema = {
  fields: [
    {
      key: 'mode',
      label: 'Find',
      type: 'select',
      default: 'rate',
      options: [
        { value: 'rate', label: 'Data Rate & Bandwidth' },
        { value: 'cn', label: '(C+N)/N ↔ C/N' },
        { value: 'ratios', label: 'C/N ↔ Eb/N0 ↔ C/kT' },
      ],
    },
    { key: 'modcod', label: 'MOD/COD', type: 'select', default: 'bpsk-uc', options: MODCOD_OPTIONS, showIf: mode('rate') },
    { key: 'tdr', label: 'Total data rate (TDR)', type: 'number', showIf: mode('rate') },
    { key: 'tdrUnit', label: 'Unit', type: 'select', default: 'kbps', options: opts(['bps', 'kbps', 'Mbps']), showIf: mode('rate') },

    {
      key: 'cnDir',
      label: 'Known',
      type: 'select',
      default: 'cpn',
      options: [
        { value: 'cpn', label: '(C+N)/N from the analyzer' },
        { value: 'cn', label: 'C/N' },
      ],
      showIf: mode('cn'),
    },
    { key: 'cnValue', label: 'Value', unit: 'dB', type: 'number', showIf: mode('cn') },

    { key: 'modcod2', label: 'MOD/COD', type: 'select', default: 'bpsk-uc', options: MODCOD_OPTIONS, showIf: mode('ratios') },
    {
      key: 'known',
      label: 'Known ratio',
      type: 'select',
      default: 'cn',
      options: [
        { value: 'cn', label: 'C/N' },
        { value: 'ebn0', label: 'Eb/N0' },
        { value: 'ckt', label: 'C/kT (C/N0)' },
        { value: 'cpn', label: '(C+N)/N from the analyzer' },
      ],
      showIf: mode('ratios'),
    },
    { key: 'ratio', label: 'Value', unit: 'dB', type: 'number', showIf: mode('ratios') },
    {
      key: 'rateKind',
      label: 'Rate entered',
      type: 'select',
      default: 'tdr',
      options: [
        { value: 'tdr', label: 'Total data rate (TDR)' },
        { value: 'icsr', label: 'Channel symbol rate (ICSR)' },
      ],
      showIf: mode('ratios'),
    },
    { key: 'rate', label: 'Rate', type: 'number', showIf: mode('ratios') },
    {
      key: 'rateUnit',
      label: 'Unit',
      type: 'select',
      default: 'kbps',
      options: opts(['bps', 'kbps', 'Mbps']),
      showIf: (v) => v.mode === 'ratios' && v.rateKind !== 'icsr',
    },
    {
      key: 'symUnit',
      label: 'Unit',
      type: 'select',
      default: 'kpps',
      options: opts(['pps', 'kpps', 'Mpps']),
      showIf: (v) => v.mode === 'ratios' && v.rateKind === 'icsr',
    },
  ],
  compute,
};

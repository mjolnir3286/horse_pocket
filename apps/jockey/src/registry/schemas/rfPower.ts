import { fix, fmt, num, si } from '../../lib/format.ts';
import { LIGHT_SPEED } from '../../lib/link.ts';
import { dbToPowerRatio, dbToVoltageRatio, dbmToWatts, wattsToDbm, wavelengthM } from '../../lib/rf.ts';
import type { CalculatorSchema, ComputeResult, FieldValues } from '../types.ts';

const HZ: Record<string, number> = { Hz: 1, kHz: 1e3, MHz: 1e6, GHz: 1e9, THz: 1e12 };
const METERS: Record<string, number> = { m: 1, cm: 0.01, mm: 0.001, um: 1e-6, nm: 1e-9, km: 1000, ft: 0.3048, in: 0.0254 };
const options = (units: Record<string, number>) => Object.keys(units).map((u) => ({ value: u, label: u === 'um' ? 'µm' : u }));
const mode = (id: string) => (v: FieldValues) => v.mode === id;

function compute(v: FieldValues): ComputeResult {
  if (v.mode === 'ratio') {
    if (!v.ratio?.trim()) return null;
    const n = num(v.ratio);
    if (n === null) return { ok: false, error: "That isn't a number." };
    if (v.ratioUnit !== 'dB' && n <= 0) return { ok: false, error: 'A ratio must be above 0.' };
    const db = v.ratioUnit === 'power' ? 10 * Math.log10(n) : v.ratioUnit === 'voltage' ? 20 * Math.log10(n) : n;
    return {
      ok: true,
      cards: [
        {
          rows: [
            { label: 'Decibels', value: `${fmt(db, 5)} dB`, primary: v.ratioUnit !== 'dB' },
            { label: 'Power ratio', value: `× ${fmt(dbToPowerRatio(db), 5)}`, primary: v.ratioUnit === 'dB' },
            { label: 'Voltage ratio', value: `× ${fmt(dbToVoltageRatio(db), 5)}` },
          ],
        },
      ],
    };
  }
  if (v.mode === 'wave') {
    if (!v.wave?.trim()) return null;
    const n = num(v.wave);
    if (n === null || n <= 0) return { ok: false, error: 'Enter a value above 0.' };
    const isFrequency = v.waveUnit in HZ;
    const hz = isFrequency ? n * HZ[v.waveUnit] : LIGHT_SPEED / (n * (METERS[v.waveUnit] ?? 1));
    const m = wavelengthM(hz);
    return {
      ok: true,
      cards: [
        {
          rows: [
            { label: isFrequency ? 'Wavelength' : 'Frequency', value: isFrequency ? si(m, 'm') : si(hz, 'Hz'), primary: true },
            { label: 'Half wave', value: si(m / 2, 'm') },
            { label: 'Quarter wave', value: si(m / 4, 'm') },
            { label: 'Wavelength in feet', value: `${fmt(m / 0.3048, 5)} ft` },
          ],
        },
      ],
    };
  }
  if (!v.power?.trim()) return null;
  const n = num(v.power);
  if (n === null) return { ok: false, error: "That isn't a number." };
  const linear = v.powerUnit === 'W' || v.powerUnit === 'mW';
  if (linear && n <= 0) return { ok: false, error: 'Power must be above 0.' };
  const dbm = v.powerUnit === 'W' ? wattsToDbm(n) : v.powerUnit === 'mW' ? wattsToDbm(n / 1000) : v.powerUnit === 'dBW' ? n + 30 : n;
  const watts = dbmToWatts(dbm);
  return {
    ok: true,
    cards: [
      {
        rows: [
          { label: 'dBm', value: `${fix(dbm)} dBm`, primary: linear },
          { label: 'Watts', value: si(watts, 'W'), primary: !linear },
          { label: 'Milliwatts', value: `${fmt(watts * 1000, 5)} mW` },
          { label: 'dBW', value: `${fix(dbm - 30)} dBW` },
          { label: 'RMS into 50 Ω', value: si(Math.sqrt(watts * 50), 'V', 4) },
        ],
      },
    ],
  };
}

export const rfPowerSchema: CalculatorSchema = {
  fields: [
    {
      key: 'mode',
      label: 'Convert',
      type: 'select',
      default: 'power',
      options: [
        { value: 'power', label: 'Power (dBm, W)' },
        { value: 'ratio', label: 'Ratio (dB)' },
        { value: 'wave', label: 'Frequency and wavelength' },
      ],
    },
    { key: 'power', label: 'Power', type: 'number', showIf: mode('power') },
    { key: 'powerUnit', label: 'Unit', type: 'select', default: 'dBm', showIf: mode('power'), options: ['dBm', 'mW', 'W', 'dBW'].map((u) => ({ value: u, label: u })) },
    { key: 'ratio', label: 'Value', type: 'number', showIf: mode('ratio') },
    {
      key: 'ratioUnit',
      label: 'Which is',
      type: 'select',
      default: 'dB',
      showIf: mode('ratio'),
      options: [
        { value: 'dB', label: 'dB' },
        { value: 'power', label: 'Power ratio' },
        { value: 'voltage', label: 'Voltage ratio' },
      ],
    },
    { key: 'wave', label: 'Frequency or wavelength', type: 'number', showIf: mode('wave') },
    { key: 'waveUnit', label: 'Unit', type: 'select', default: 'MHz', showIf: mode('wave'), options: [...options(HZ), ...options(METERS)] },
  ],
  compute,
};

/** The Link Budget form: typed text to link inputs, with short error messages. Pure TypeScript. */
import { num } from './format.ts';
import { geoRangeFromElevation } from './geo.ts';
import { MAX_FREQ_GHZ, MIN_FREQ_GHZ, dishGain, linkBudget, type LinkResult } from './link.ts';

export type LinkValues = Record<string, string>;

export const LINK_DEFAULTS: LinkValues = {
  ghz: '14.25',
  elevation: '',
  range: '',
  power: '',
  powerUnit: 'W',
  txMode: 'dish',
  txGain: '',
  txDish: '',
  txEff: '60',
  otherLoss: '0',
  weather: '0',
  weatherCustom: '',
  rxMode: 'gt',
  gt: '',
  rxGain: '',
  tsys: '',
  bandwidth: '',
  bandwidthUnit: 'MHz',
  rate: '',
  rateUnit: 'Mbps',
  required: '',
};

const HZ: Record<string, number> = { Hz: 1, kHz: 1e3, MHz: 1e6, GHz: 1e9 };
const BPS: Record<string, number> = { bps: 1, kbps: 1e3, Mbps: 1e6, Gbps: 1e9 };

export type LinkFormResult =
  | { ok: true; result: LinkResult; rangeKm: number; rangeFromElevation: boolean; txGainDbi: number; gOverT: number; weatherDb: number }
  /** `missing` is true while required fields are still empty. */
  | { ok: false; error: string; missing?: boolean };

class FieldError extends Error {
  missing: boolean;
  constructor(message: string, missing = false) {
    super(message);
    this.missing = missing;
  }
}

export function solveLink(values: LinkValues): LinkFormResult {
  const v = { ...LINK_DEFAULTS, ...values };
  const optional = (key: string, label: string): number | undefined => {
    if (!v[key]?.trim()) return undefined;
    const n = num(v[key]);
    if (n === null) throw new FieldError(`${label} isn't a number.`);
    return n;
  };
  const required = (key: string, label: string): number => {
    const n = optional(key, label);
    if (n === undefined) throw new FieldError(`Enter ${label}.`, true);
    return n;
  };
  const positive = (n: number, label: string) => {
    if (n <= 0) throw new FieldError(`${label} must be above 0.`);
    return n;
  };
  const efficiency = () => {
    const eff = required('txEff', 'dish efficiency');
    if (eff <= 0 || eff > 100) throw new FieldError('Efficiency is 1 to 100%.');
    return eff / 100;
  };

  try {
    const ghz = required('ghz', 'frequency');
    if (ghz < MIN_FREQ_GHZ || ghz > MAX_FREQ_GHZ) throw new FieldError(`Frequency is ${MIN_FREQ_GHZ} to ${MAX_FREQ_GHZ} GHz.`);
    const elevation = required('elevation', 'elevation');
    if (elevation <= 0 || elevation > 90) throw new FieldError('Elevation must be above 0° and up to 90°.');
    const typedRange = optional('range', 'Range');
    const rangeKm = typedRange === undefined ? geoRangeFromElevation(elevation) : positive(typedRange, 'Range');
    const power = required('power', 'TX power');
    const txPowerDbw = v.powerUnit === 'W' ? 10 * Math.log10(positive(power, 'TX power')) : power;
    const txGainDbi =
      v.txMode === 'dish'
        ? dishGain(positive(required('txDish', 'TX dish diameter'), 'Dish diameter'), ghz, efficiency())
        : required('txGain', 'TX antenna gain');
    const rxGainDbi = v.rxMode === 'gain' ? required('rxGain', 'RX antenna gain') : undefined;
    const gOverT =
      rxGainDbi === undefined
        ? required('gt', 'RX G/T')
        : rxGainDbi - 10 * Math.log10(positive(required('tsys', 'system noise temperature'), 'Noise temperature'));
    const weatherDb = v.weather === 'custom' ? required('weatherCustom', 'weather fade') : (num(v.weather) ?? 0);
    const otherLossDb = optional('otherLoss', 'Other loss') ?? 0;
    if (weatherDb < 0 || otherLossDb < 0) throw new FieldError("Losses can't be negative.");
    const bandwidth = optional('bandwidth', 'Bandwidth');
    const rate = optional('rate', 'Data rate');
    const result = linkBudget({
      ghz,
      elevation,
      rangeKm,
      txPowerDbw,
      txGainDbi,
      otherLossDb,
      weatherDb,
      gOverT,
      rxGainDbi,
      bandwidthHz: bandwidth === undefined ? undefined : positive(bandwidth, 'Bandwidth') * (HZ[v.bandwidthUnit] ?? 1e6),
      dataRateBps: rate === undefined ? undefined : positive(rate, 'Data rate') * (BPS[v.rateUnit] ?? 1e6),
      requiredDb: optional('required', 'Required value'),
    });
    return { ok: true, result, rangeKm, rangeFromElevation: typedRange === undefined, txGainDbi, gOverT, weatherDb };
  } catch (e) {
    if (e instanceof FieldError) return { ok: false, error: e.message, missing: e.missing };
    throw e;
  }
}

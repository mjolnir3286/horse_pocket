/** Voltage drop in copper and aluminium conductors, using Jockey's AWG resistances. Pure TypeScript. */
import { AWG } from './tables.ts';

export type VdSystem = 'dc' | 'three';
export type Conductor = 'copper' | 'aluminum';
export type LengthUnit = 'ft' | 'm';

/** Aluminium resistivity divided by copper resistivity (IEC 60228: 2.8264e-8 / 1.7241e-8 Ω·m). */
export const ALUMINUM_FACTOR = 2.8264e-8 / 1.7241e-8;

/** The drop limit used to suggest a wire size. */
export const DROP_LIMIT_PERCENT = 3;

export interface VdInput {
  system: VdSystem;
  voltage: number;
  current: number;
  length: number;
  lengthUnit: LengthUnit;
  conductor: Conductor;
  awg: string;
}

export interface VdResult {
  drop: number;
  percent: number;
  loadVoltage: number;
  /** Smallest conductor (largest AWG number) that keeps the drop at or under 3%, or null when even 0000 is over. */
  suggested: string | null;
}

/** Resistance of one conductor, ohms per foot. */
export function ohmsPerFoot(awg: string, conductor: Conductor): number | null {
  const w = AWG.find((x) => x.name === awg);
  if (!w) return null;
  return (w.ohmPer1000ft / 1000) * (conductor === 'aluminum' ? ALUMINUM_FACTOR : 1);
}

export function voltageDrop(input: VdInput): VdResult | null {
  const r = ohmsPerFoot(input.awg, input.conductor);
  if (r === null) return null;
  const feet = input.lengthUnit === 'm' ? input.length / 0.3048 : input.length;
  const k = input.system === 'three' ? Math.sqrt(3) : 2;
  const dropOf = (rpf: number) => k * feet * input.current * rpf;
  const drop = dropOf(r);
  // Thinnest wire first: AWG runs from 0000 (index 0) to 30, so walk from the thin end.
  let suggested: string | null = null;
  for (let i = AWG.length - 1; i >= 0; i--) {
    const rpf = ohmsPerFoot(AWG[i].name, input.conductor)!;
    if ((dropOf(rpf) / input.voltage) * 100 <= DROP_LIMIT_PERCENT + 1e-9) {
      suggested = AWG[i].name;
      break;
    }
  }
  return { drop, percent: (drop / input.voltage) * 100, loadVoltage: input.voltage - drop, suggested };
}

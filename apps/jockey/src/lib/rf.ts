/** RF power, ratio, wavelength and mismatch math. Pure TypeScript. */
import { LIGHT_SPEED } from './link.ts';

export const dbmToWatts = (dbm: number) => 10 ** ((dbm - 30) / 10);
export const wattsToDbm = (watts: number) => 10 * Math.log10(watts) + 30;
export const dbToPowerRatio = (db: number) => 10 ** (db / 10);
export const dbToVoltageRatio = (db: number) => 10 ** (db / 20);
export const wavelengthM = (hz: number) => LIGHT_SPEED / hz;

export function mismatch(vswr: number) {
  const gamma = (vswr - 1) / (vswr + 1);
  const reflected = gamma * gamma;
  return {
    gamma,
    returnLossDb: gamma === 0 ? Infinity : -20 * Math.log10(gamma),
    reflectedPercent: reflected * 100,
    transmittedPercent: (1 - reflected) * 100,
    mismatchLossDb: -10 * Math.log10(1 - reflected),
  };
}

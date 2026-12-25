/** Clear-sky satellite link budget. Pure TypeScript. Weather is a single static fade, chosen by the person. */
export const LIGHT_SPEED = 299792458;
export const BOLTZMANN_DB = 228.599;

/**
 * Approximate one-way zenith attenuation by clear air (oxygen and water vapor) from sea level, dB.
 * Rounded engineering values in line with ITU-R P.676 for a standard atmosphere (7.5 g/m³ water vapor).
 */
const ZENITH_DB: readonly [ghz: number, db: number][] = [
  [0.1, 0.01],
  [1, 0.033],
  [2, 0.038],
  [4, 0.042],
  [6, 0.047],
  [8, 0.053],
  [10, 0.06],
  [12, 0.07],
  [14, 0.085],
  [16, 0.11],
  [18, 0.17],
  [20, 0.34],
  [22.2, 0.52],
  [24, 0.42],
  [26, 0.27],
  [28, 0.24],
  [30, 0.24],
  [35, 0.28],
  [40, 0.37],
  [45, 0.58],
  [50, 1.3],
];
export const MIN_FREQ_GHZ = 0.1;
export const MAX_FREQ_GHZ = 50;
/** Below this elevation the flat-layer path factor 1/sin(el) overstates the loss, so it stops growing. */
export const MIN_PATH_ELEVATION = 5;

export function zenithAttenuation(ghz: number): number {
  if (ghz <= ZENITH_DB[0][0]) return ZENITH_DB[0][1];
  for (let i = 1; i < ZENITH_DB.length; i++) {
    const [f1, a1] = ZENITH_DB[i];
    if (ghz <= f1) {
      const [f0, a0] = ZENITH_DB[i - 1];
      return a0 + ((a1 - a0) * (ghz - f0)) / (f1 - f0);
    }
  }
  return ZENITH_DB[ZENITH_DB.length - 1][1];
}

export function atmosphericLoss(ghz: number, elevationDeg: number): number {
  const el = Math.max(elevationDeg, MIN_PATH_ELEVATION);
  return zenithAttenuation(ghz) / Math.sin((el * Math.PI) / 180);
}

export function fspl(ghz: number, rangeKm: number): number {
  return 20 * Math.log10((4 * Math.PI * rangeKm * 1000 * ghz * 1e9) / LIGHT_SPEED);
}

/** Gain of a parabolic dish, dBi. */
export function dishGain(diameterM: number, ghz: number, efficiency: number): number {
  const wavelength = LIGHT_SPEED / (ghz * 1e9);
  return 10 * Math.log10(efficiency * ((Math.PI * diameterM) / wavelength) ** 2);
}

export interface LinkInput {
  ghz: number;
  elevation: number;
  rangeKm: number;
  txPowerDbw: number;
  txGainDbi: number;
  /** Feed, pointing, polarization and other losses, dB. */
  otherLossDb: number;
  weatherDb: number;
  /** Receive figure of merit, dB/K. */
  gOverT: number;
  /** Receive antenna gain, when known, for the carrier power at the receiver. */
  rxGainDbi?: number;
  bandwidthHz?: number;
  dataRateBps?: number;
  /** Required Eb/N0 (with a data rate) or C/N (with only a bandwidth), dB. */
  requiredDb?: number;
}

export interface LinkResult {
  eirpDbw: number;
  fsplDb: number;
  atmosphereDb: number;
  isotropicDbw: number;
  carrierDbw: number | null;
  cn0: number;
  cn: number | null;
  ebn0: number | null;
  margin: number | null;
  marginBasis: 'Eb/N0' | 'C/N' | null;
}

export function linkBudget(i: LinkInput): LinkResult {
  const eirpDbw = i.txPowerDbw + i.txGainDbi;
  const fsplDb = fspl(i.ghz, i.rangeKm);
  const atmosphereDb = atmosphericLoss(i.ghz, i.elevation);
  const isotropicDbw = eirpDbw - i.otherLossDb - fsplDb - atmosphereDb - i.weatherDb;
  const cn0 = isotropicDbw + i.gOverT + BOLTZMANN_DB;
  const cn = i.bandwidthHz ? cn0 - 10 * Math.log10(i.bandwidthHz) : null;
  const ebn0 = i.dataRateBps ? cn0 - 10 * Math.log10(i.dataRateBps) : null;
  const achieved = ebn0 ?? cn;
  const margin = achieved !== null && i.requiredDb !== undefined ? achieved - i.requiredDb : null;
  return {
    eirpDbw,
    fsplDb,
    atmosphereDb,
    isotropicDbw,
    carrierDbw: i.rxGainDbi === undefined ? null : isotropicDbw + i.rxGainDbi,
    cn0,
    cn,
    ebn0,
    margin,
    marginBasis: margin === null ? null : ebn0 !== null ? 'Eb/N0' : 'C/N',
  };
}

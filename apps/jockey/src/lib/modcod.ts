/** SATCOM modulation, coding, symbol rate and link ratio math. Pure TypeScript. */

export interface ModCod {
  id: string;
  label: string;
  /** Number of phases: BPSK = 2, QPSK/OQPSK = 4. */
  phases: 2 | 4;
  /** Coded rate: uncoded = 1, 1/2 = 0.5, 3/4 = 0.75. */
  rc: number;
}

export const MODCODS: readonly ModCod[] = [
  { id: 'bpsk-uc', label: 'BPSK Uncoded', phases: 2, rc: 1 },
  { id: 'bpsk-12', label: 'BPSK 1/2 Rate', phases: 2, rc: 0.5 },
  { id: 'bpsk-34', label: 'BPSK 3/4 Rate', phases: 2, rc: 0.75 },
  { id: 'qpsk-uc', label: 'QPSK/OQPSK Uncoded', phases: 4, rc: 1 },
  { id: 'qpsk-12', label: 'QPSK/OQPSK 1/2 Rate', phases: 4, rc: 0.5 },
  { id: 'qpsk-34', label: 'QPSK/OQPSK 3/4 Rate', phases: 4, rc: 0.75 },
];

export const modCodById = (id: string): ModCod => MODCODS.find((m) => m.id === id) ?? MODCODS[0];

/** ICSR / TDR = (2 / Ø) × (1 / Rc). */
export const symbolFactor = (m: ModCod) => (2 / m.phases) * (1 / m.rc);

/** Channel symbol rate (ICSR, pps) from the total data rate (TDR, bps). */
export const symbolRate = (m: ModCod, tdrBps: number) => symbolFactor(m) * tdrBps;

/** Total data rate (TDR, bps) from the channel symbol rate (ICSR, pps). */
export const dataRate = (m: ModCod, icsrPps: number) => icsrPps / symbolFactor(m);

/** Allocated bandwidth is always double the symbol rate. */
export const bandwidthHz = (icsrPps: number) => 2 * icsrPps;

/** Eb/N0 − C/N in dB: 10·log10(ICSR / TDR). */
export const ebn0OffsetDb = (m: ModCod) => 10 * Math.log10(symbolFactor(m));

/** True C/N from a spectrum analyzer (C+N)/N reading. Null when the reading is 0 dB or less. */
export function cnFromCpn(cpnDb: number): number | null {
  const linear = 10 ** (cpnDb / 10) - 1;
  return linear > 0 ? 10 * Math.log10(linear) : null;
}

/** (C+N)/N reading from the true C/N. */
export const cpnFromCn = (cnDb: number) => 10 * Math.log10(10 ** (cnDb / 10) + 1);

export const ebn0FromCn = (cnDb: number, m: ModCod) => cnDb + ebn0OffsetDb(m);
export const cnFromEbn0 = (ebn0Db: number, m: ModCod) => ebn0Db - ebn0OffsetDb(m);

/** C/kT (C/N0) in dB-Hz from Eb/N0 and TDR in bps, or from C/N and ICSR in pps. */
export const cktFromEbn0 = (ebn0Db: number, tdrBps: number) => ebn0Db + 10 * Math.log10(tdrBps);
export const cktFromCn = (cnDb: number, icsrPps: number) => cnDb + 10 * Math.log10(icsrPps);
export const ebn0FromCkt = (cktDb: number, tdrBps: number) => cktDb - 10 * Math.log10(tdrBps);
export const cnFromCkt = (cktDb: number, icsrPps: number) => cktDb - 10 * Math.log10(icsrPps);

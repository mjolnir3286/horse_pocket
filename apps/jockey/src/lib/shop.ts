/** Shop charts: fractions, drill and tap sizes, and bolt torque. Pure TypeScript. */

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

export interface FractionRow {
  fraction: string;
  decimal: string;
  mm: string;
}

/** 1/64" steps from 1/64" to 1", reduced, with decimal inches and millimetres. */
export const FRACTIONS: readonly FractionRow[] = Array.from({ length: 64 }, (_, i) => {
  const n = i + 1;
  const g = gcd(n, 64);
  const fraction = n === 64 ? '1' : n / g + '/' + 64 / g;
  return { fraction: fraction + '"', decimal: (n / 64).toFixed(4), mm: ((n / 64) * 25.4).toFixed(2) };
});

export interface TapRow {
  thread: string;
  tap: string;
  clearance: string;
}

/** UNC, tap drill for about 75% thread, and normal-fit clearance drill. */
export const UNC_TAPS: readonly TapRow[] = [
  { thread: '#4-40', tap: '#43 (0.0890")', clearance: '#30 (0.1285")' },
  { thread: '#5-40', tap: '#38 (0.1015")', clearance: '5/32" (0.1562")' },
  { thread: '#6-32', tap: '#36 (0.1065")', clearance: '#18 (0.1695")' },
  { thread: '#8-32', tap: '#29 (0.1360")', clearance: '#9 (0.1960")' },
  { thread: '#10-24', tap: '#25 (0.1495")', clearance: '#2 (0.2210")' },
  { thread: '#12-24', tap: '#16 (0.1770")', clearance: '—' },
  { thread: '1/4"-20', tap: '#7 (0.2010")', clearance: '9/32" (0.2812")' },
  { thread: '5/16"-18', tap: 'F (0.2570")', clearance: '11/32" (0.3438")' },
  { thread: '3/8"-16', tap: '5/16" (0.3125")', clearance: '13/32" (0.4062")' },
  { thread: '7/16"-14', tap: 'U (0.3680")', clearance: '15/32" (0.4688")' },
  { thread: '1/2"-13', tap: '27/64" (0.4219")', clearance: '9/16" (0.5625")' },
  { thread: '9/16"-12', tap: '31/64" (0.4844")', clearance: '19/32" (0.5938")' },
  { thread: '5/8"-11', tap: '17/32" (0.5312")', clearance: '11/16" (0.6875")' },
  { thread: '3/4"-10', tap: '21/32" (0.6562")', clearance: '13/16" (0.8125")' },
  { thread: '7/8"-9', tap: '49/64" (0.7656")', clearance: '15/16" (0.9375")' },
  { thread: '1"-8', tap: '7/8" (0.8750")', clearance: '1-3/32" (1.0938")' },
];

export const UNF_TAPS: readonly TapRow[] = [
  { thread: '#4-48', tap: '#42 (0.0935")', clearance: '#30 (0.1285")' },
  { thread: '#5-44', tap: '#37 (0.1040")', clearance: '5/32" (0.1562")' },
  { thread: '#6-40', tap: '#33 (0.1130")', clearance: '#18 (0.1695")' },
  { thread: '#8-36', tap: '#29 (0.1360")', clearance: '#9 (0.1960")' },
  { thread: '#10-32', tap: '#21 (0.1590")', clearance: '#2 (0.2210")' },
  { thread: '#12-28', tap: '#14 (0.1820")', clearance: '—' },
  { thread: '1/4"-28', tap: '#3 (0.2130")', clearance: '9/32" (0.2812")' },
  { thread: '5/16"-24', tap: 'I (0.2720")', clearance: '11/32" (0.3438")' },
  { thread: '3/8"-24', tap: 'Q (0.3320")', clearance: '13/32" (0.4062")' },
  { thread: '7/16"-20', tap: '25/64" (0.3906")', clearance: '15/32" (0.4688")' },
  { thread: '1/2"-20', tap: '29/64" (0.4531")', clearance: '9/16" (0.5625")' },
  { thread: '9/16"-18', tap: '33/64" (0.5156")', clearance: '19/32" (0.5938")' },
  { thread: '5/8"-18', tap: '37/64" (0.5781")', clearance: '11/16" (0.6875")' },
  { thread: '3/4"-16', tap: '11/16" (0.6875")', clearance: '13/16" (0.8125")' },
  { thread: '7/8"-14', tap: '13/16" (0.8125")', clearance: '15/16" (0.9375")' },
  { thread: '1"-12', tap: '59/64" (0.9219")', clearance: '1-3/32" (1.0938")' },
];

export const METRIC_TAPS: readonly TapRow[] = [
  { thread: 'M3 × 0.5', tap: '2.5 mm', clearance: '3.4 mm' },
  { thread: 'M4 × 0.7', tap: '3.3 mm', clearance: '4.5 mm' },
  { thread: 'M5 × 0.8', tap: '4.2 mm', clearance: '5.5 mm' },
  { thread: 'M6 × 1', tap: '5.0 mm', clearance: '6.6 mm' },
  { thread: 'M8 × 1.25', tap: '6.8 mm', clearance: '9.0 mm' },
  { thread: 'M10 × 1.5', tap: '8.5 mm', clearance: '11.0 mm' },
  { thread: 'M12 × 1.75', tap: '10.2 mm', clearance: '13.5 mm' },
  { thread: 'M14 × 2', tap: '12.0 mm', clearance: '15.5 mm' },
  { thread: 'M16 × 2', tap: '14.0 mm', clearance: '17.5 mm' },
  { thread: 'M20 × 2.5', tap: '17.5 mm', clearance: '22.0 mm' },
];

export interface TorqueRow {
  size: string;
  a: string;
  b: string;
}

/** Typical dry torque, ft-lb. UNC coarse threads. */
export const SAE_TORQUE: readonly TorqueRow[] = [
  { size: '1/4"-20', a: '8', b: '12' },
  { size: '5/16"-18', a: '17', b: '25' },
  { size: '3/8"-16', a: '31', b: '44' },
  { size: '7/16"-14', a: '49', b: '70' },
  { size: '1/2"-13', a: '75', b: '106' },
  { size: '9/16"-12', a: '109', b: '154' },
  { size: '5/8"-11', a: '150', b: '212' },
  { size: '3/4"-10', a: '267', b: '376' },
  { size: '7/8"-9', a: '430', b: '606' },
  { size: '1"-8', a: '644', b: '909' },
];

/** Typical dry torque, ft-lb. UNF fine threads. */
export const SAE_UNF_TORQUE: readonly TorqueRow[] = [
  { size: '1/4"-28', a: '10', b: '14' },
  { size: '5/16"-24', a: '19', b: '27' },
  { size: '3/8"-24', a: '35', b: '49' },
  { size: '7/16"-20', a: '55', b: '78' },
  { size: '1/2"-20', a: '85', b: '120' },
  { size: '9/16"-18', a: '121', b: '171' },
  { size: '5/8"-18', a: '170', b: '240' },
  { size: '3/4"-16', a: '297', b: '420' },
  { size: '7/8"-14', a: '474', b: '669' },
  { size: '1"-12', a: '704', b: '995' },
];

/** Typical dry torque, N·m. Metric coarse threads. */
export const METRIC_TORQUE: readonly TorqueRow[] = [
  { size: 'M6', a: '11', b: '15' },
  { size: 'M8', a: '25', b: '36' },
  { size: 'M10', a: '50', b: '72' },
  { size: 'M12', a: '88', b: '126' },
  { size: 'M14', a: '141', b: '201' },
  { size: 'M16', a: '218', b: '312' },
  { size: 'M18', a: '312', b: '431' },
  { size: 'M20', a: '441', b: '610' },
];

/** Length, area and volume units. Factors are exact where the unit is defined exactly. Pure TypeScript. */
export interface Unit {
  value: string;
  label: string;
  /** Size in the base unit (m, m² or m³). */
  factor: number;
}

export const LENGTH_UNITS: readonly Unit[] = [
  { value: 'm', label: 'm', factor: 1 },
  { value: 'cm', label: 'cm', factor: 0.01 },
  { value: 'mm', label: 'mm', factor: 0.001 },
  { value: 'km', label: 'km', factor: 1000 },
  { value: 'in', label: 'in', factor: 0.0254 },
  { value: 'ft', label: 'ft', factor: 0.3048 },
  { value: 'yd', label: 'yd', factor: 0.9144 },
  { value: 'mi', label: 'mi', factor: 1609.344 },
];

export const AREA_UNITS: readonly Unit[] = [
  { value: 'm2', label: 'm²', factor: 1 },
  { value: 'ft2', label: 'ft²', factor: 0.09290304 },
  { value: 'in2', label: 'in²', factor: 0.00064516 },
  { value: 'cm2', label: 'cm²', factor: 0.0001 },
  { value: 'yd2', label: 'yd²', factor: 0.83612736 },
  { value: 'acre', label: 'acres', factor: 4046.8564224 },
  { value: 'ha', label: 'hectares', factor: 10000 },
  { value: 'km2', label: 'km²', factor: 1e6 },
  { value: 'mi2', label: 'mi²', factor: 2589988.110336 },
];

export const VOLUME_UNITS: readonly Unit[] = [
  { value: 'm3', label: 'm³', factor: 1 },
  { value: 'cm3', label: 'cm³', factor: 1e-6 },
  { value: 'L', label: 'L', factor: 0.001 },
  { value: 'ft3', label: 'ft³', factor: 0.028316846592 },
  { value: 'in3', label: 'in³', factor: 0.000016387064 },
  { value: 'gal', label: 'US gal', factor: 0.003785411784 },
  { value: 'floz', label: 'US fl oz', factor: 0.0000295735295625 },
  { value: 'yd3', label: 'yd³', factor: 0.764554857984 },
];

export const unitFactor = (units: readonly Unit[], value: string | undefined): number =>
  (units.find((u) => u.value === value) ?? units[0]).factor;

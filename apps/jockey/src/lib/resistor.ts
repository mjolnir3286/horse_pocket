/** Resistor color code math. Pure TypeScript. */
export interface BandColor {
  name: string;
  hex: string;
  digit?: number;
  multiplier?: number;
  tolerance?: number;
}

export const BAND_COLORS: readonly BandColor[] = [
  { name: 'Black', hex: '#1b1b1b', digit: 0, multiplier: 1 },
  { name: 'Brown', hex: '#7a4a21', digit: 1, multiplier: 10, tolerance: 1 },
  { name: 'Red', hex: '#d32f2f', digit: 2, multiplier: 100, tolerance: 2 },
  { name: 'Orange', hex: '#f57c00', digit: 3, multiplier: 1e3 },
  { name: 'Yellow', hex: '#fbc02d', digit: 4, multiplier: 1e4 },
  { name: 'Green', hex: '#388e3c', digit: 5, multiplier: 1e5, tolerance: 0.5 },
  { name: 'Blue', hex: '#1976d2', digit: 6, multiplier: 1e6, tolerance: 0.25 },
  { name: 'Violet', hex: '#7b1fa2', digit: 7, multiplier: 1e7, tolerance: 0.1 },
  { name: 'Gray', hex: '#8d8d8d', digit: 8, multiplier: 1e8, tolerance: 0.05 },
  { name: 'White', hex: '#f5f5f5', digit: 9, multiplier: 1e9 },
  { name: 'Gold', hex: '#c9a227', multiplier: 0.1, tolerance: 5 },
  { name: 'Silver', hex: '#b9c0c7', multiplier: 0.01, tolerance: 10 },
];

export const bandColor = (name: string) => BAND_COLORS.find((c) => c.name === name) ?? BAND_COLORS[0];

/** `bands` are color names: 2 or 3 digits, the multiplier, then the tolerance. */
export function resistance(bands: readonly string[]) {
  const colors = bands.map(bandColor);
  const digits = colors.slice(0, -2).reduce((n, c) => n * 10 + (c.digit ?? 0), 0);
  const ohms = Number((digits * (colors[colors.length - 2].multiplier ?? 1)).toPrecision(6));
  const tolerance = colors[colors.length - 1].tolerance ?? 20;
  return { ohms, tolerance, min: ohms * (1 - tolerance / 100), max: ohms * (1 + tolerance / 100) };
}

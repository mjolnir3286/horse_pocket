/** Unit Converter: categories, units and conversions. Pure TypeScript. */
import { fmt, num } from './format.ts';
import { isSpeedMode, isSpeedUnit, parseSpeed, speedIn, speedUnits, type SpeedMode } from './speed.ts';

export type ConverterCategory =
  | 'length'
  | 'area'
  | 'volume'
  | 'cooking'
  | 'weight'
  | 'temperature'
  | 'speed'
  | 'data'
  | 'time'
  | 'pressure'
  | 'angle'
  | 'torque'
  | 'fuel'
  | 'energy';

export interface ConvUnit {
  value: string;
  label: string;
  name: string;
  /** Size of one unit in the category's base unit. Not used for offset or inverse units. */
  factor: number;
  group?: string;
}

export interface ConvMode {
  id: string;
  label: string;
}

export interface CategoryDef {
  id: ConverterCategory;
  label: string;
  modes?: readonly ConvMode[];
}

/** Categories in menu order. */
export const CONVERTER_CATEGORIES: readonly CategoryDef[] = [
  { id: 'length', label: 'Length' },
  { id: 'area', label: 'Area' },
  { id: 'volume', label: 'Volume' },
  { id: 'cooking', label: 'Cooking' },
  { id: 'weight', label: 'Weight' },
  { id: 'temperature', label: 'Temperature' },
  {
    id: 'speed',
    label: 'Speed',
    modes: [
      { id: 'travel', label: 'Travel' },
      { id: 'data', label: 'Data transfer' },
    ],
  },
  { id: 'data', label: 'Data size' },
  { id: 'time', label: 'Time' },
  { id: 'pressure', label: 'Pressure' },
  { id: 'angle', label: 'Angle' },
  { id: 'torque', label: 'Torque' },
  { id: 'fuel', label: 'Fuel economy' },
  {
    id: 'energy',
    label: 'Energy & Power',
    modes: [
      { id: 'energy', label: 'Energy' },
      { id: 'power', label: 'Power' },
    ],
  },
];

export const isConverterCategory = (s: string | undefined): s is ConverterCategory => CONVERTER_CATEGORIES.some((c) => c.id === s);

// Exact defined factors.
const IN = 0.0254; // 1 inch = 25.4 mm
const LB = 0.45359237; // 1 lb = 0.45359237 kg
const US_GAL = 231 * IN ** 3; // 231 in³
const IMP_GAL = 0.00454609; // 4.54609 L
const US_FLOZ = US_GAL / 128;

const u = (value: string, label: string, name: string, factor: number, group?: string): ConvUnit => ({ value, label, name, factor, group });

export const LENGTH: readonly ConvUnit[] = [
  u('mm', 'mm', 'Millimetres', 0.001),
  u('cm', 'cm', 'Centimetres', 0.01),
  u('m', 'm', 'Metres', 1),
  u('km', 'km', 'Kilometres', 1000),
  u('in', 'in', 'Inches', IN),
  u('ft', 'ft', 'Feet', 12 * IN),
  u('yd', 'yd', 'Yards', 36 * IN),
  u('mi', 'mi', 'Miles', 63360 * IN),
  u('nmi', 'nmi', 'Nautical miles', 1852),
];

const IN2 = IN * IN;
export const AREA: readonly ConvUnit[] = [
  u('mm2', 'mm²', 'Square millimetres', 1e-6),
  u('cm2', 'cm²', 'Square centimetres', 1e-4),
  u('m2', 'm²', 'Square metres', 1),
  u('ha', 'ha', 'Hectares', 10000),
  u('km2', 'km²', 'Square kilometres', 1e6),
  u('in2', 'in²', 'Square inches', IN2),
  u('ft2', 'ft²', 'Square feet', 144 * IN2),
  u('yd2', 'yd²', 'Square yards', 1296 * IN2),
  u('acre', 'ac', 'Acres', 43560 * 144 * IN2),
  u('mi2', 'mi²', 'Square miles', 27878400 * 144 * IN2),
];

const IN3 = IN ** 3;
export const VOLUME: readonly ConvUnit[] = [
  u('mL', 'mL', 'Millilitres', 1e-6),
  u('L', 'L', 'Litres', 0.001),
  u('cm3', 'cm³', 'Cubic centimetres', 1e-6),
  u('m3', 'm³', 'Cubic metres', 1),
  u('in3', 'in³', 'Cubic inches', IN3),
  u('ft3', 'ft³', 'Cubic feet', 1728 * IN3),
  u('yd3', 'yd³', 'Cubic yards', 46656 * IN3),
  u('gal', 'gal', 'US gallons', US_GAL),
  u('impgal', 'imp gal', 'Imperial gallons', IMP_GAL),
];

/** US customary cooking measures. 1 US gallon = 768 teaspoons. */
const TSP = US_GAL / 768;
export const COOKING: readonly ConvUnit[] = [
  u('tsp', 'tsp', 'Teaspoons', TSP),
  u('tbsp', 'tbsp', 'Tablespoons', 3 * TSP),
  u('floz', 'fl oz', 'Fluid ounces', US_FLOZ),
  u('cup', 'cup', 'Cups', 48 * TSP),
  u('pt', 'pt', 'Pints', 96 * TSP),
  u('qt', 'qt', 'Quarts', 192 * TSP),
  u('gal', 'gal', 'Gallons', US_GAL),
  u('mL', 'mL', 'Millilitres', 1e-6),
  u('L', 'L', 'Litres', 0.001),
];

export const WEIGHT: readonly ConvUnit[] = [
  u('mg', 'mg', 'Milligrams', 1e-6),
  u('g', 'g', 'Grams', 0.001),
  u('kg', 'kg', 'Kilograms', 1),
  u('t', 't', 'Metric tons', 1000),
  u('oz', 'oz', 'Ounces', LB / 16),
  u('lb', 'lb', 'Pounds', LB),
  u('ton', 'ton', 'Short tons', 2000 * LB),
];

export const TEMPERATURE: readonly ConvUnit[] = [
  u('C', '°C', 'Celsius', 1),
  u('F', '°F', 'Fahrenheit', 1),
  u('K', 'K', 'Kelvin', 1),
];

export const DATA_SIZE: readonly ConvUnit[] = [
  u('bit', 'bit', 'Bits', 1, 'Bits'),
  u('B', 'B', 'Bytes', 8, 'Bytes (decimal)'),
  u('KB', 'KB', 'Kilobytes', 8e3, 'Bytes (decimal)'),
  u('MB', 'MB', 'Megabytes', 8e6, 'Bytes (decimal)'),
  u('GB', 'GB', 'Gigabytes', 8e9, 'Bytes (decimal)'),
  u('TB', 'TB', 'Terabytes', 8e12, 'Bytes (decimal)'),
  u('KiB', 'KiB', 'Kibibytes', 8 * 1024, 'Bytes (binary)'),
  u('MiB', 'MiB', 'Mebibytes', 8 * 1024 ** 2, 'Bytes (binary)'),
  u('GiB', 'GiB', 'Gibibytes', 8 * 1024 ** 3, 'Bytes (binary)'),
  u('TiB', 'TiB', 'Tebibytes', 8 * 1024 ** 4, 'Bytes (binary)'),
];

export const TIME: readonly ConvUnit[] = [
  u('ms', 'ms', 'Milliseconds', 0.001),
  u('s', 's', 'Seconds', 1),
  u('min', 'min', 'Minutes', 60),
  u('h', 'h', 'Hours', 3600),
  u('day', 'day', 'Days', 86400),
  u('week', 'wk', 'Weeks', 604800),
  u('year', 'yr', 'Years (365 days)', 31536000),
];

const PSI = 6894.757293168; // lbf/in², with g = 9.80665 m/s²
export const PRESSURE: readonly ConvUnit[] = [
  u('Pa', 'Pa', 'Pascals', 1),
  u('kPa', 'kPa', 'Kilopascals', 1000),
  u('bar', 'bar', 'Bar', 1e5),
  u('psi', 'psi', 'Pounds per square inch', PSI),
  u('atm', 'atm', 'Atmospheres', 101325),
  u('inHg', 'inHg', 'Inches of mercury', 3386.389),
  u('mmHg', 'mmHg', 'Millimetres of mercury', 133.322387415),
];

export const ANGLE: readonly ConvUnit[] = [
  u('deg', '°', 'Degrees', 1),
  u('rad', 'rad', 'Radians', 180 / Math.PI),
  u('grad', 'grad', 'Gradians', 0.9),
  u('mil', 'mil', 'Mils (NATO)', 360 / 6400),
];

const FTLB = 4.4482216152605 * 0.3048; // exact 1 ft·lb = 1.3558179483314004 N·m
export const TORQUE: readonly ConvUnit[] = [
  u('Nm', 'N·m', 'Newton metres', 1),
  u('ftlb', 'ft·lb', 'Foot-pounds', FTLB),
  u('inlb', 'in·lb', 'Inch-pounds', FTLB / 12),
  u('kgfm', 'kgf·m', 'Kilogram-force metres', 9.80665),
];

/** Fuel economy. factor is km/L per unit, except L/100 km, which is inverse. */
const MI_KM = 1.609344;
export const FUEL: readonly ConvUnit[] = [
  u('mpgUS', 'mpg (US)', 'Miles per US gallon', MI_KM / (US_GAL * 1000)),
  u('mpgUK', 'mpg (UK)', 'Miles per imperial gallon', MI_KM / (IMP_GAL * 1000)),
  u('l100', 'L/100 km', 'Litres per 100 km', 1),
  u('kml', 'km/L', 'Kilometres per litre', 1),
];

const CAL = 4.184; // thermochemical calorie
const BTU = 1055.05585262; // International Table BTU
export const ENERGY: readonly ConvUnit[] = [
  u('J', 'J', 'Joules', 1),
  u('kJ', 'kJ', 'Kilojoules', 1000),
  u('cal', 'cal', 'Calories', CAL),
  u('kcal', 'kcal', 'Kilocalories', 1000 * CAL),
  u('Wh', 'Wh', 'Watt hours', 3600),
  u('kWh', 'kWh', 'Kilowatt hours', 3.6e6),
  u('BTU', 'BTU', 'British thermal units', BTU),
];

const HP = 745.6998715822702; // mechanical horsepower, 550 ft·lbf/s
export const POWER: readonly ConvUnit[] = [
  u('W', 'W', 'Watts', 1),
  u('kW', 'kW', 'Kilowatts', 1000),
  u('hp', 'hp', 'Horsepower (mechanical)', HP),
  u('BTUh', 'BTU/h', 'BTU per hour', BTU / 3600),
];

const speedAsConv = (mode: SpeedMode): ConvUnit[] => speedUnits(mode).map((s) => ({ value: s.value, label: s.label, name: s.name, factor: s.factor, group: s.group }));

/** The mode a category starts in, or '' for categories without modes. */
export function defaultMode(category: ConverterCategory): string {
  if (category === 'speed') return 'travel';
  if (category === 'energy') return 'energy';
  return '';
}

export function isMode(category: ConverterCategory, mode: string | undefined): boolean {
  const def = CONVERTER_CATEGORIES.find((c) => c.id === category);
  return !!def?.modes?.some((m) => m.id === mode);
}

export function converterUnits(category: ConverterCategory, mode = defaultMode(category)): readonly ConvUnit[] {
  switch (category) {
    case 'length':
      return LENGTH;
    case 'area':
      return AREA;
    case 'volume':
      return VOLUME;
    case 'cooking':
      return COOKING;
    case 'weight':
      return WEIGHT;
    case 'temperature':
      return TEMPERATURE;
    case 'speed':
      return speedAsConv(isSpeedMode(mode) ? mode : 'travel');
    case 'data':
      return DATA_SIZE;
    case 'time':
      return TIME;
    case 'pressure':
      return PRESSURE;
    case 'angle':
      return ANGLE;
    case 'torque':
      return TORQUE;
    case 'fuel':
      return FUEL;
    case 'energy':
      return mode === 'power' ? POWER : ENERGY;
  }
}

export const isConverterUnit = (category: ConverterCategory, mode: string, unit: string | undefined): boolean =>
  converterUnits(category, mode).some((x) => x.value === unit);

/** Saved-input key prefixes: each category (and mode) keeps its own from-unit and value. */
export function inputPrefix(category: ConverterCategory, mode: string): string {
  if (category === 'speed') return mode === 'data' ? 'data' : 'travel';
  if (category === 'energy') return mode === 'power' ? 'power' : 'energy';
  return category;
}

export type ConvResult = { ok: true; base: number } | { ok: false; error: string } | null;

const ABS_ZERO_C = -273.15;

function toCelsius(n: number, unit: string): number {
  if (unit === 'F') return ((n - 32) * 5) / 9;
  if (unit === 'K') return n - 273.15;
  return n;
}

function fromCelsius(c: number, unit: string): number {
  if (unit === 'F') return (c * 9) / 5 + 32;
  if (unit === 'K') return c + 273.15;
  return c;
}

/** km/L for a fuel economy value. */
function toKmPerL(n: number, unit: ConvUnit): number {
  return unit.value === 'l100' ? 100 / n : n * unit.factor;
}

function fromKmPerL(kml: number, unit: ConvUnit): number {
  return unit.value === 'l100' ? 100 / kml : kml / unit.factor;
}

/** Reads a typed value in one unit and returns it in the category's base unit. Null when empty. */
export function parseConverted(text: string | undefined, category: ConverterCategory, mode: string, unit: string): ConvResult {
  if (category === 'speed') {
    const m: SpeedMode = mode === 'data' ? 'data' : 'travel';
    return parseSpeed(text, m, isSpeedUnit(m, unit) ? unit : speedUnits(m)[0].value);
  }
  if (!(text ?? '').trim()) return null;
  const n = num(text);
  if (n === null) return { ok: false, error: "That isn't a number." };
  const units = converterUnits(category, mode);
  const from = units.find((x) => x.value === unit) ?? units[0];
  if (category === 'temperature') {
    const c = toCelsius(n, from.value);
    if (c < ABS_ZERO_C - 1e-9) return { ok: false, error: 'Below absolute zero.' };
    return { ok: true, base: c };
  }
  if (category === 'fuel') {
    if (n <= 0) return { ok: false, error: 'Fuel economy must be above 0.' };
    return { ok: true, base: toKmPerL(n, from) };
  }
  if (n < 0) return { ok: false, error: "Can't be negative." };
  const base = n * from.factor;
  if (!Number.isFinite(base)) return { ok: false, error: 'That value is too large.' };
  return { ok: true, base };
}

/** A base-unit value shown in one unit, without the unit label. */
export function convertedIn(base: number, category: ConverterCategory, mode: string, unit: ConvUnit, sig = 6): string {
  if (category === 'speed') {
    const m: SpeedMode = mode === 'data' ? 'data' : 'travel';
    const su = speedUnits(m).find((x) => x.value === unit.value) ?? speedUnits(m)[0];
    return speedIn(base, su, sig);
  }
  if (category === 'temperature') {
    const v = fromCelsius(base, unit.value);
    return fmt(Math.abs(v) < 1e-10 ? 0 : v, sig);
  }
  if (category === 'fuel') return fmt(fromKmPerL(base, unit), sig);
  return fmt(base / unit.factor, sig);
}

/** What a calculator or reference module tells the app about itself. Pure TypeScript. */
export type CategoryId = 'general' | 'finance' | 'rf' | 'network' | 'welding';
export type ReferenceGroupId = 'rf' | 'network' | 'hardware' | 'electronics' | 'finance' | 'welding';

export type FieldValues = Record<string, string>;

export interface Field {
  key: string;
  label: string;
  /** `number` shows a decimal keypad, `text` a plain box, `select` a list. */
  type: 'number' | 'text' | 'select';
  options?: readonly { value: string; label: string }[];
  default?: string;
  placeholder?: string;
  /** Unit shown beside the label. */
  unit?: string;
  /** Hides the field unless this returns true. */
  showIf?: (values: FieldValues) => boolean;
}

export interface OutputRow {
  label: string;
  value: string;
  /** Shown large. */
  primary?: boolean;
  /** Long text, such as an address in binary, on its own line. */
  wide?: boolean;
}

export interface OutputCard {
  title?: string;
  rows: OutputRow[];
}

/** `null` means there isn't enough input yet. */
export type ComputeResult = { ok: true; cards: OutputCard[] } | { ok: false; error: string } | null;

export interface CalculatorSchema {
  fields: readonly Field[];
  /** Pure: gets every field's text (defaults filled in). */
  compute: (values: FieldValues) => ComputeResult;
}

interface CalculatorBase {
  id: string;
  name: string;
  category: CategoryId;
  blurb: string;
  /** Reference charts linked from this calculator, by id. */
  refs: readonly string[];
}

export type CustomViewId = 'standard' | 'bases' | 'ohms' | 'converter' | 'graph' | 'datetime' | 'coords' | 'tip' | 'discount' | 'pay' | 'loan' | 'compound' | 'azel' | 'link'
  | 'welding';

export type CalculatorDef = CalculatorBase & ({ kind: 'schema'; schema: CalculatorSchema } | { kind: 'custom'; view: CustomViewId });

export type ReferenceViewId =
  | 'spectrum'
  | 'db'
  | 'vswr'
  | 'modcod'
  | 'waveguide'
  | 'cidr'
  | 'ip-ports'
  | 'cables'
  | 'headers'
  | 'ram-pcie'
  | 'resistor'
  | 'electrical'
  | 'awg'
  | 'prefixes'
  | 'bases'
  | 'speed'
  | 'finance'
  | 'fractions'
  | 'drill-tap'
  | 'bolt-torque'
  | 'weld-rods'
  | 'weld-gases'
  | 'weld-aluminum'
  | 'weld-tungsten';

export interface ReferenceDef {
  id: ReferenceViewId;
  name: string;
  group: ReferenceGroupId;
  blurb: string;
  /** Extra words the search box matches. */
  keywords: string;
}

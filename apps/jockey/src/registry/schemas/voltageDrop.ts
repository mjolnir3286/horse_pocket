import { fmt, num } from '../../lib/format.ts';
import { AWG } from '../../lib/tables.ts';
import { voltageDrop, type Conductor, type LengthUnit, type VdSystem } from '../../lib/vdrop.ts';
import type { CalculatorSchema, ComputeResult, FieldValues } from '../types.ts';

const SYSTEMS = [
  { value: 'dc', label: 'DC or single-phase AC' },
  { value: 'three', label: 'Three-phase AC' },
] as const;

function positive(values: FieldValues, key: string, label: string): number | null | { error: string } {
  const t = values[key];
  if (!t?.trim()) return null;
  const n = num(t);
  if (n === null) return { error: label + " isn't a number." };
  if (n <= 0) return { error: label + ' must be above 0.' };
  return n;
}
const isErr = (v: unknown): v is { error: string } => typeof v === 'object' && v !== null;

function compute(values: FieldValues): ComputeResult {
  const voltage = positive(values, 'voltage', 'Voltage');
  const current = positive(values, 'current', 'Current');
  const length = positive(values, 'length', 'Length');
  for (const v of [voltage, current, length]) if (isErr(v)) return { ok: false, error: v.error };
  if (voltage === null || current === null || length === null || isErr(voltage) || isErr(current) || isErr(length)) return null;
  const system: VdSystem = values.system === 'three' ? 'three' : 'dc';
  const conductor: Conductor = values.conductor === 'aluminum' ? 'aluminum' : 'copper';
  const lengthUnit: LengthUnit = values.lengthUnit === 'm' ? 'm' : 'ft';
  const awg = AWG.some((w) => w.name === values.awg) ? values.awg : '12';
  const r = voltageDrop({ system, voltage, current, length, lengthUnit, conductor, awg })!;
  const rows = [
    { label: 'Voltage drop', value: fmt(r.drop) + ' V', primary: true },
    { label: 'Voltage drop (%)', value: fmt(r.percent) + '%' },
    { label: 'Voltage at the load', value: fmt(r.loadVoltage) + ' V' },
    { label: 'Smallest wire for 3% or less', value: r.suggested === null ? 'None: even 0000 drops more than 3%' : 'AWG ' + r.suggested },
  ];
  return { ok: true, cards: [{ rows }] };
}

export const voltageDropSchema: CalculatorSchema = {
  fields: [
    { key: 'system', label: 'System', type: 'select', default: 'dc', options: SYSTEMS },
    { key: 'voltage', label: 'Voltage', type: 'number', unit: 'V' },
    { key: 'current', label: 'Current', type: 'number', unit: 'A' },
    { key: 'length', label: 'One-way length', type: 'number' },
    {
      key: 'lengthUnit',
      label: 'Length unit',
      type: 'select',
      default: 'ft',
      options: [
        { value: 'ft', label: 'ft' },
        { value: 'm', label: 'm' },
      ],
    },
    {
      key: 'conductor',
      label: 'Conductor',
      type: 'select',
      default: 'copper',
      options: [
        { value: 'copper', label: 'Copper' },
        { value: 'aluminum', label: 'Aluminum' },
      ],
    },
    { key: 'awg', label: 'Wire size', type: 'select', default: '12', options: AWG.map((w) => ({ value: w.name, label: 'AWG ' + w.name })) },
  ],
  compute,
};

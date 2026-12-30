import { fmt, num } from '../../lib/format.ts';
import type { CalculatorSchema, ComputeResult, FieldValues } from '../types.ts';

export const PERCENT_MODES = [
  { value: 'of', label: 'X% of Y' },
  { value: 'change', label: 'Percent change from A to B' },
  { value: 'what', label: 'A is what percent of B' },
] as const;

type Mode = (typeof PERCENT_MODES)[number]['value'];

function read(values: FieldValues, key: string, label: string): number | null | { error: string } {
  const t = values[key];
  if (!t?.trim()) return null;
  const n = num(t);
  if (n === null) return { error: label + " isn't a number." };
  return n;
}

const isErr = (v: unknown): v is { error: string } => typeof v === 'object' && v !== null;

function compute(values: FieldValues): ComputeResult {
  const mode = (PERCENT_MODES.some((m) => m.value === values.mode) ? values.mode : 'of') as Mode;
  if (mode === 'of') {
    const x = read(values, 'x', 'X');
    const y = read(values, 'y', 'Y');
    if (isErr(x)) return { ok: false, error: x.error };
    if (isErr(y)) return { ok: false, error: y.error };
    if (x === null || y === null) return null;
    const part = (x / 100) * y;
    return {
      ok: true,
      cards: [
        {
          rows: [
            { label: fmt(x) + '% of ' + fmt(y), value: fmt(part), primary: true },
          ],
        },
      ],
    };
  }
  const a = read(values, 'a', 'A');
  const b = read(values, 'b', 'B');
  if (isErr(a)) return { ok: false, error: a.error };
  if (isErr(b)) return { ok: false, error: b.error };
  if (a === null || b === null) return null;
  if (mode === 'change') {
    if (a === 0) return { ok: false, error: "Percent change from 0 isn't defined." };
    const change = ((b - a) / Math.abs(a)) * 100;
    return {
      ok: true,
      cards: [
        {
          rows: [
            { label: 'Change from ' + fmt(a) + ' to ' + fmt(b), value: (change > 0 ? '+' : '') + fmt(change) + '%', primary: true },
          ],
        },
      ],
    };
  }
  if (b === 0) return { ok: false, error: "Can't divide by zero." };
  return {
    ok: true,
    cards: [{ rows: [{ label: fmt(a) + ' is this percent of ' + fmt(b), value: fmt((a / b) * 100) + '%', primary: true }] }],
  };
}

export const percentSchema: CalculatorSchema = {
  fields: [
    { key: 'mode', label: 'Find', type: 'select', default: 'of', options: PERCENT_MODES },
    { key: 'x', label: 'X', type: 'number', unit: '%', showIf: (v) => (v.mode ?? 'of') === 'of' },
    { key: 'y', label: 'Y', type: 'number', showIf: (v) => (v.mode ?? 'of') === 'of' },
    { key: 'a', label: 'A', type: 'number', showIf: (v) => v.mode === 'change' || v.mode === 'what' },
    { key: 'b', label: 'B', type: 'number', showIf: (v) => v.mode === 'change' || v.mode === 'what' },
  ],
  compute,
};

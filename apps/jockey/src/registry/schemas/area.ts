import { fmt, num } from '../../lib/format.ts';
import { AREA_UNITS, LENGTH_UNITS, unitFactor } from '../../lib/units.ts';
import type { CalculatorSchema, ComputeResult, Field, FieldValues } from '../types.ts';

export const AREA_SHAPES = {
  rectangle: { label: 'Rectangle', dims: [['a', 'Length'], ['b', 'Width']], area: ([a, b]: number[]) => a * b },
  triangle: { label: 'Triangle', dims: [['a', 'Base'], ['b', 'Height']], area: ([a, b]: number[]) => (a * b) / 2 },
  circle: { label: 'Circle', dims: [['a', 'Radius']], area: ([r]: number[]) => Math.PI * r * r },
  trapezoid: { label: 'Trapezoid', dims: [['a', 'Side a'], ['b', 'Side b'], ['c', 'Height']], area: ([a, b, h]: number[]) => ((a + b) / 2) * h },
  ellipse: { label: 'Ellipse', dims: [['a', 'Half width'], ['b', 'Half height']], area: ([a, b]: number[]) => Math.PI * a * b },
  polygon: {
    label: 'Regular polygon',
    dims: [['n', 'Number of sides'], ['a', 'Side length']],
    area: ([n, s]: number[]) => (n * s * s) / (4 * Math.tan(Math.PI / n)),
  },
} as const;

type ShapeId = keyof typeof AREA_SHAPES;

const dimFields: Field[] = Object.entries(AREA_SHAPES).flatMap(([shape, def]) =>
  def.dims.map(([key, label]) => ({
    key: `${shape}_${key}`,
    label,
    type: 'number' as const,
    showIf: (v: FieldValues) => v.shape === shape,
  }))
);

function compute(values: FieldValues): ComputeResult {
  const shape = (values.shape in AREA_SHAPES ? values.shape : 'rectangle') as ShapeId;
  const def = AREA_SHAPES[shape];
  const length = unitFactor(LENGTH_UNITS, values.unit);
  const dims: number[] = [];
  for (const [key, label] of def.dims) {
    const text = values[`${shape}_${key}`];
    if (!text?.trim()) return null;
    const n = num(text);
    if (n === null || n <= 0) return { ok: false, error: `${label} must be above 0.` };
    if (key === 'n') {
      if (!Number.isInteger(n) || n < 3) return { ok: false, error: 'A polygon has 3 or more whole sides.' };
      dims.push(n);
    } else dims.push(n * length);
  }
  const m2 = def.area(dims);
  const out = AREA_UNITS.find((u) => u.value === values.out) ?? AREA_UNITS[0];
  return {
    ok: true,
    cards: [
      { rows: [{ label: 'Area', value: `${fmt(m2 / out.factor)} ${out.label}`, primary: true }] },
      { title: 'All units', rows: AREA_UNITS.map((u) => ({ label: u.label, value: fmt(m2 / u.factor) })) },
    ],
  };
}

export const areaSchema: CalculatorSchema = {
  fields: [
    { key: 'shape', label: 'Shape', type: 'select', default: 'rectangle', options: Object.entries(AREA_SHAPES).map(([value, d]) => ({ value, label: d.label })) },
    { key: 'unit', label: 'Measured in', type: 'select', default: 'm', options: LENGTH_UNITS },
    ...dimFields,
    { key: 'out', label: 'Answer in', type: 'select', default: 'm2', options: AREA_UNITS },
  ],
  compute,
};

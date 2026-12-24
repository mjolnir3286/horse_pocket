import { fmt, num } from '../../lib/format.ts';
import { LENGTH_UNITS, VOLUME_UNITS, unitFactor } from '../../lib/units.ts';
import type { CalculatorSchema, ComputeResult, Field, FieldValues } from '../types.ts';

export const VOLUME_SHAPES = {
  box: { label: 'Box / rectangular prism', dims: [['a', 'Length'], ['b', 'Width'], ['c', 'Height']], volume: ([a, b, c]: number[]) => a * b * c },
  cylinder: { label: 'Cylinder', dims: [['a', 'Radius'], ['b', 'Height']], volume: ([r, h]: number[]) => Math.PI * r * r * h },
  sphere: { label: 'Sphere', dims: [['a', 'Radius']], volume: ([r]: number[]) => (4 / 3) * Math.PI * r ** 3 },
  cone: { label: 'Cone', dims: [['a', 'Radius'], ['b', 'Height']], volume: ([r, h]: number[]) => (Math.PI * r * r * h) / 3 },
  pyramid: {
    label: 'Pyramid',
    dims: [['a', 'Base length'], ['b', 'Base width'], ['c', 'Height']],
    volume: ([a, b, h]: number[]) => (a * b * h) / 3,
  },
} as const;

type ShapeId = keyof typeof VOLUME_SHAPES;

const dimFields: Field[] = Object.entries(VOLUME_SHAPES).flatMap(([shape, def]) =>
  def.dims.map(([key, label]) => ({
    key: `${shape}_${key}`,
    label,
    type: 'number' as const,
    showIf: (v: FieldValues) => v.shape === shape,
  }))
);

function compute(values: FieldValues): ComputeResult {
  const shape = (values.shape in VOLUME_SHAPES ? values.shape : 'box') as ShapeId;
  const def = VOLUME_SHAPES[shape];
  const length = unitFactor(LENGTH_UNITS, values.unit);
  const dims: number[] = [];
  for (const [key, label] of def.dims) {
    const text = values[`${shape}_${key}`];
    if (!text?.trim()) return null;
    const n = num(text);
    if (n === null || n <= 0) return { ok: false, error: `${label} must be above 0.` };
    dims.push(n * length);
  }
  const m3 = def.volume(dims);
  const out = VOLUME_UNITS.find((u) => u.value === values.out) ?? VOLUME_UNITS[0];
  return {
    ok: true,
    cards: [
      { rows: [{ label: 'Volume', value: `${fmt(m3 / out.factor)} ${out.label}`, primary: true }] },
      { title: 'All units', rows: VOLUME_UNITS.map((u) => ({ label: u.label, value: fmt(m3 / u.factor) })) },
    ],
  };
}

export const volumeSchema: CalculatorSchema = {
  fields: [
    { key: 'shape', label: 'Shape', type: 'select', default: 'box', options: Object.entries(VOLUME_SHAPES).map(([value, d]) => ({ value, label: d.label })) },
    { key: 'unit', label: 'Measured in', type: 'select', default: 'm', options: LENGTH_UNITS },
    ...dimFields,
    { key: 'out', label: 'Answer in', type: 'select', default: 'm3', options: VOLUME_UNITS },
  ],
  compute,
};

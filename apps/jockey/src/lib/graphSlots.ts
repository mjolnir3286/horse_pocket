import type { Mark } from './graph.ts';

export const GRAPH_COLORS = [
  { value: '#8b5cf6', label: 'Purple' },
  { value: '#ec4899', label: 'Pink' },
  { value: '#ef4444', label: 'Red' },
  { value: '#f97316', label: 'Orange' },
  { value: '#eab308', label: 'Yellow' },
  { value: '#22c55e', label: 'Green' },
  { value: '#14b8a6', label: 'Teal' },
  { value: '#3b82f6', label: 'Blue' },
] as const;

export const GRAPH_MAX = GRAPH_COLORS.length;

export interface GraphSlot {
  expr: string;
  label: string;
  color: string;
  visible: boolean;
}

export const slotLabel = (s: { label?: string }, i: number): string => s.label?.trim() || 'y' + (i + 1);

export function readSlots(saved: Record<string, string>): GraphSlot[] {
  const n = Number(saved.count ?? 1);
  const count = Number.isInteger(n) && n >= 0 && n <= GRAPH_MAX ? n : 1;
  return Array.from({ length: count }, (_, i) => ({
    expr: saved['eq' + i] ?? '',
    label: saved['label' + i] ?? '',
    color: GRAPH_COLORS.some((c) => c.value === saved['color' + i]) ? saved['color' + i] : GRAPH_COLORS[i].value,
    visible: saved['visible' + i] !== '0',
  }));
}

export function saveSlots(current: Record<string, string>, slots: readonly GraphSlot[]): Record<string, string> {
  const next: Record<string, string> = { ...current, count: String(slots.length) };
  for (let i = 0; i < GRAPH_MAX; i++) {
    for (const k of ['eq', 'label', 'color', 'visible']) delete next[k + i];
  }
  slots.forEach((s, i) => {
    next['eq' + i] = s.expr;
    next['label' + i] = s.label;
    next['color' + i] = s.color;
    next['visible' + i] = s.visible ? '1' : '0';
  });
  return next;
}

export function addSlot(slots: readonly GraphSlot[]): GraphSlot[] {
  if (slots.length >= GRAPH_MAX) return [...slots];
  const used = new Set(slots.map((s) => s.color));
  const color = (GRAPH_COLORS.find((c) => !used.has(c.value)) ?? GRAPH_COLORS[0]).value;
  return [...slots, { expr: '', label: '', color, visible: true }];
}

export function legendItems(curves: readonly { expr: string; label?: string; color: string; visible: boolean }[]) {
  return curves.flatMap((c, i) => (c.visible && c.expr.trim() ? [{ i, label: slotLabel(c, i), color: c.color }] : []));
}

export const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;
export type Corner = (typeof CORNERS)[number];
export const readCorner = (v: string | undefined): Corner => (CORNERS as readonly string[]).includes(v ?? '') ? (v as Corner) : 'bottom-right';

export function nearestCorner(x: number, y: number, w: number, h: number): Corner {
  return (y < h / 2 ? 'top-' : 'bottom-') + (x < w / 2 ? 'left' : 'right') as Corner;
}

export interface NumberedMark extends Mark {
  id: number;
}

const sameMark = (a: Mark, b: Mark) =>
  a.kind === b.kind && Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6 && a.curves.join(',') === b.curves.join(',');

/** Adds a numbered marker, or removes it if that point already has one. */
export function toggleMark(list: readonly NumberedMark[], m: Mark): NumberedMark[] {
  const existing = list.find((x) => sameMark(x, m));
  if (existing) return list.filter((x) => x !== existing);
  const id = list.reduce((n, x) => Math.max(n, x.id), 0) + 1;
  return [...list, { ...m, id }];
}

export function markText(m: NumberedMark, curves: readonly { label?: string }[]): string {
  if (m.kind === 'zero') return 'M' + m.id + ' Zero x ' + m.x.toFixed(2);
  const [a, b] = m.curves;
  return 'M' + m.id + ' ' + slotLabel(curves[a] ?? {}, a) + ' ∩ ' + slotLabel(curves[b] ?? {}, b) + ' ' + m.x.toFixed(2) + ', ' + m.y.toFixed(2);
}

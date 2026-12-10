/**
 * Slice colors for the wheel: one per entry (up to the 12-entry cap), in an order where
 * neighbors differ clearly. Each has a text color with enough contrast.
 */
export const SLICE_COLORS: readonly { fill: string; text: string }[] = [
  { fill: '#6366f1', text: '#ffffff' },
  { fill: '#f59e0b', text: '#1c1917' },
  { fill: '#0d9488', text: '#ffffff' },
  { fill: '#ec4899', text: '#ffffff' },
  { fill: '#84cc16', text: '#1c1917' },
  { fill: '#7c3aed', text: '#ffffff' },
  { fill: '#38bdf8', text: '#0c1a2a' },
  { fill: '#dc2626', text: '#ffffff' },
  { fill: '#facc15', text: '#1c1917' },
  { fill: '#2563eb', text: '#ffffff' },
  { fill: '#fb923c', text: '#1c1917' },
  { fill: '#475569', text: '#ffffff' },
];

export function sliceColor(entry: number) {
  return SLICE_COLORS[entry % SLICE_COLORS.length];
}

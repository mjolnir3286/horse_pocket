export interface RowRect {
  top: number;
  bottom: number;
}

const mid = (rect: RowRect) => (rect.top + rect.bottom) / 2;

/** Dragged row center: pointer Y, minus the grab offset from the row center, which is recorded at pointerdown. */
export function draggedRowCenter(pointerY: number, grabOffset: number): number {
  return pointerY - grabOffset;
}

/**
 * Slot rectangles for the current order. Heights come from the rects recorded at drag start,
 * stacked from the first recorded top, so a live reorder is reflected in the slot positions.
 */
export function reorderSlots(startRects: readonly RowRect[], order: readonly number[]): RowRect[] {
  if (startRects.length === 0) return [];
  let top = startRects[0].top;
  return order.map((originalIndex) => {
    const rect = startRects[originalIndex] ?? startRects[0];
    const height = rect.bottom - rect.top;
    const slot = { top, bottom: top + height };
    top += height;
    return slot;
  });
}

/**
 * Next index for a dragged row. The index changes only when the row's center crosses
 * the midpoint of an adjacent slot, and stays within 0..n-1.
 */
export function reorderIndexFromCenter(centerY: number, currentIndex: number, slots: readonly RowRect[]): number {
  if (slots.length === 0) return 0;
  let index = Math.min(Math.max(currentIndex, 0), slots.length - 1);
  while (index < slots.length - 1 && centerY >= mid(slots[index + 1])) index += 1;
  while (index > 0 && centerY <= mid(slots[index - 1])) index -= 1;
  return index;
}

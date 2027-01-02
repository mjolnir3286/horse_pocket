/** Target row index for a pointer's clientY against the current row rectangles. */
export function reorderIndexFromY(clientY: number, rects: readonly { top: number; bottom: number }[]): number {
  if (rects.length === 0) return 0;
  for (let i = 0; i < rects.length; i += 1) {
    const mid = (rects[i].top + rects[i].bottom) / 2;
    if (clientY < mid) return i;
  }
  return rects.length - 1;
}

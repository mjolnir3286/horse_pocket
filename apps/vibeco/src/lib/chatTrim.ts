/**
 * AI Chat keeps only the messages that still fit on screen. A message that has scrolled fully
 * above the top of the chat area is dropped. `bottoms` are the bottom edges of the rendered
 * messages, top to bottom, in the same coordinates as `top` (the chat area's top edge).
 */
export function chatDropCount(top: number, bottoms: readonly number[]): number {
  let drop = 0;
  while (drop < bottoms.length - 1 && bottoms[drop]! <= top + 0.5) drop++;
  return drop;
}

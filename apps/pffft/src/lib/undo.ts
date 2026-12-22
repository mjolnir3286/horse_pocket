import type { Creation } from './data.ts';

/** Puts a deleted saved creation back at its old spot, or at the end if the list got shorter. Does nothing if it is back already. */
export function restoreCreationAt(list: readonly Creation[], item: Creation, index: number): Creation[] {
  if (list.some((c) => c.id === item.id)) return [...list];
  const next = [...list];
  next.splice(Math.max(0, Math.min(index, next.length)), 0, item);
  return next;
}

/** Finds a saved creation and where it is, so Undo can put it back. */
export function captureCreation(list: readonly Creation[], id: string): { item: Creation; index: number } | null {
  const index = list.findIndex((c) => c.id === id);
  return index < 0 ? null : { item: list[index], index };
}

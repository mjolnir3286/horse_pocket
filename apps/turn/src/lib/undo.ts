import type { SavedList } from './data.ts';

/** Puts a deleted saved list back at its old spot, or at the end if the lists got fewer. Does nothing if it is back already. */
export function restoreListAt(lists: readonly SavedList[], item: SavedList, index: number): SavedList[] {
  if (lists.some((l) => l.id === item.id)) return [...lists];
  const next = [...lists];
  next.splice(Math.max(0, Math.min(index, next.length)), 0, item);
  return next;
}

/** Finds a saved list and where it is, so Undo can put it back. */
export function captureList(lists: readonly SavedList[], id: string): { item: SavedList; index: number } | null {
  const index = lists.findIndex((l) => l.id === id);
  return index < 0 ? null : { item: lists[index], index };
}

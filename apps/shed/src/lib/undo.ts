/** Puts a deleted item back at its old position, or at the end if the list got shorter. Does nothing if it is back already. */
export function restoreAt<T extends { id: string }>(list: readonly T[], item: T, index: number): T[] {
  if (list.some((x) => x.id === item.id)) return [...list];
  const next = [...list];
  next.splice(Math.max(0, Math.min(index, next.length)), 0, item);
  return next;
}

/** Finds a deleted item and where it was, so Undo can put it back. */
export function captureAt<T extends { id: string }>(list: readonly T[], id: string): { item: T; index: number } | null {
  const index = list.findIndex((x) => x.id === id);
  return index < 0 ? null : { item: list[index], index };
}

/** Puts back planned items that were removed, each in its old spot, skipping any that are back already. */
export function restoreManyAt<T extends { id: string }>(list: readonly T[], removed: readonly { item: T; index: number }[]): T[] {
  const next = [...list];
  for (const { item, index } of [...removed].sort((a, b) => a.index - b.index)) {
    if (next.some((x) => x.id === item.id)) continue;
    next.splice(Math.max(0, Math.min(index, next.length)), 0, item);
  }
  return next;
}

/** Finds every item the removal drops, with its old spot. */
export function captureWhere<T>(list: readonly T[], drop: (item: T) => boolean): { item: T; index: number }[] {
  return list.flatMap((item, index) => (drop(item) ? [{ item, index }] : []));
}

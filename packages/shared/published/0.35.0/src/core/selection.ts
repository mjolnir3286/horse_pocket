/** Multi-select state (0.30.0, #444). Selection mode is on while anything is selected. */
export function toggleSelected(selected: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(selected);
  if (!next.delete(id)) next.add(id);
  return next;
}

/** Drops ids that are no longer on screen. Returns the same set when nothing changed. */
export function pruneSelected(selected: ReadonlySet<string>, ids: Iterable<string>): ReadonlySet<string> {
  const known = new Set(ids);
  const next = new Set([...selected].filter((id) => known.has(id)));
  return next.size === selected.size ? selected : next;
}

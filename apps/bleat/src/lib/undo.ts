import type { AppData, Note, Tag } from './data.ts';

/** Puts an item back at its old position, or at the end if the list got shorter. */
function insertAt<T>(list: readonly T[], item: T, index: number): T[] {
  const next = [...list];
  next.splice(Math.max(0, Math.min(index, next.length)), 0, item);
  return next;
}

/** A deleted note and where it was in the notes list, so Undo can put it back. */
export interface DeletedNote {
  note: Note;
  index: number;
}

export function captureDeletedNote(data: AppData, id: string): DeletedNote | null {
  const index = data.notes.findIndex((n) => n.id === id);
  return index < 0 ? null : { note: data.notes[index], index };
}

/** Restores a deleted note in its old spot. Tags deleted since then are left off it. Does nothing if the note is back already. */
export function restoreDeletedNote(data: AppData, deleted: DeletedNote): AppData {
  if (data.notes.some((n) => n.id === deleted.note.id)) return data;
  const known = new Set(data.tags.map((t) => t.id));
  const note = { ...deleted.note, tags: deleted.note.tags.filter((t) => known.has(t)) };
  return { ...data, notes: insertAt(data.notes, note, deleted.index) };
}

/** A deleted tag, where it was, and which notes had it (with its place in each note's tags), so Undo restores the tag and its links. */
export interface DeletedTag {
  tag: Tag;
  index: number;
  links: { noteId: string; at: number }[];
}

export function captureDeletedTag(data: AppData, id: string): DeletedTag | null {
  const index = data.tags.findIndex((t) => t.id === id);
  if (index < 0) return null;
  const links = data.notes.flatMap((n) => {
    const at = n.tags.indexOf(id);
    return at < 0 ? [] : [{ noteId: n.id, at }];
  });
  return { tag: data.tags[index], index, links };
}

/** Restores a deleted tag in its old spot and puts it back on the notes that had it and still exist. */
export function restoreDeletedTag(data: AppData, deleted: DeletedTag): AppData {
  const id = deleted.tag.id;
  const tags = data.tags.some((t) => t.id === id) ? data.tags : insertAt(data.tags, deleted.tag, deleted.index);
  const links = new Map(deleted.links.map((l) => [l.noteId, l.at]));
  const notes = data.notes.map((n) => {
    const at = links.get(n.id);
    if (at === undefined || n.tags.includes(id)) return n;
    return { ...n, tags: insertAt(n.tags, id, at) };
  });
  return { tags, notes };
}

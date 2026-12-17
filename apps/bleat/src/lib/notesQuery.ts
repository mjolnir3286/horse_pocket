import type { DateFilter, NoteSort } from './data';

/** The Notes tab's filters and sort. Not saved: each visit starts with all notes, newest first. */
export interface NotesQuery {
  date: DateFilter;
  range: { from: string; to: string };
  tag: string;
  sort: NoteSort;
}

export const DEFAULT_QUERY: NotesQuery = { date: 'all', range: { from: '', to: '' }, tag: 'all', sort: 'newest' };

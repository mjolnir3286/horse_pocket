import { useMemo, useRef, type RefObject } from 'react';
import { Pencil } from 'lucide-react';
import {
  EmptyMatches,
  FilterChips,
  ListControls,
  SortSelect,
  TrashDeleteButton,
  applyListQuery,
  type ChipOption,
  type SortOption,
} from '@hp/shared';
import { compareNotes, matchesDate, type DateFilter, type Note, type NoteSort, type Tag } from '../lib/data';
import { TagDot } from './TagDot';
import { displayTitle, plainText } from '../lib/markdown';
import type { NotesQuery } from '../lib/notesQuery';

const DATE_OPTIONS: ChipOption<DateFilter>[] = [
  { value: 'all', label: 'Any date' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: '7 days' },
  { value: 'month', label: '30 days' },
  { value: 'range', label: 'Dates' },
];

const SORT_OPTIONS: SortOption<NoteSort>[] = [
  { value: 'newest', label: 'Newest first', shortLabel: 'Newest' },
  { value: 'oldest', label: 'Oldest first', shortLabel: 'Oldest' },
  { value: 'edited', label: 'Recently edited', shortLabel: 'Edited' },
  { value: 'title', label: 'Title A–Z', shortLabel: 'Title' },
];

const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

interface NotesViewProps {
  notes: readonly Note[];
  tags: readonly Tag[];
  search: string;
  query: NotesQuery;
  onQuery: (query: NotesQuery) => void;
  onOpen: (note: Note, trigger: HTMLElement) => void;
  onDelete: (note: Note) => void;
  onEditTags: () => void;
  editTagsRef: RefObject<HTMLButtonElement | null>;
}

/** All notes, latest first by default, with search (in the header), date and tag filters, and sort. */
export function NotesView({ notes, tags, search, query, onQuery, onOpen, onDelete, onEditTags, editTagsRef }: NotesViewProps) {
  const tagById = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags]);
  // Built from the live tag list, so new, renamed and deleted tags show at once.
  const tagOptions: ChipOption<string>[] = useMemo(
    () => [{ value: 'all', label: 'All tags' }, ...tags.map((t) => ({ value: t.id, label: t.name }))],
    [tags]
  );
  const tag = tagById.has(query.tag) ? query.tag : 'all';
  const visible = applyListQuery(notes, {
    query: search,
    textOf: (n) => [n.title, n.text, ...n.tags.map((id) => tagById.get(id)?.name)],
    filters: [(n) => matchesDate(n.createdAt, query.date, query.range), (n) => tag === 'all' || n.tags.includes(tag)],
    compare: compareNotes(query.sort),
  });
  const listRef = useRef<HTMLUListElement>(null);

  return (
    <section className="view" aria-labelledby="notes-title">
      <h2 id="notes-title" className="visually-hidden">
        Notes
      </h2>
      <ListControls
        filters={<FilterChips label="Filter by date" options={DATE_OPTIONS} value={query.date} onChange={(date) => onQuery({ ...query, date })} />}
        sort={<SortSelect options={SORT_OPTIONS} value={query.sort} onChange={(sort) => onQuery({ ...query, sort })} />}
      />
      {query.date === 'range' && (
        <div className="date-range">
          <label className="hp-field">
            <span className="hp-field-label">From</span>
            <input className="hp-input" type="date" value={query.range.from} onChange={(e) => onQuery({ ...query, range: { ...query.range, from: e.target.value } })} />
          </label>
          <label className="hp-field">
            <span className="hp-field-label">To</span>
            <input className="hp-input" type="date" value={query.range.to} onChange={(e) => onQuery({ ...query, range: { ...query.range, to: e.target.value } })} />
          </label>
        </div>
      )}
      <div className="tag-filter-row">
        <FilterChips label="Filter by tag" options={tagOptions} value={tag} onChange={(value) => onQuery({ ...query, tag: value })} />
        <button ref={editTagsRef} type="button" className="ghost-btn icon-btn" aria-label="Edit tags" title="Edit tags" onClick={onEditTags}>
          <Pencil size={16} aria-hidden="true" />
        </button>
      </div>

      {notes.length === 0 ? (
        <p className="muted empty-note">No notes yet. Tap + to write one.</p>
      ) : visible.length === 0 ? (
        <EmptyMatches listName="Notes" />
      ) : (
        <ul ref={listRef} className="note-list">
          {visible.map((note) => (
            <li key={note.id} className="note-row">
              <button type="button" className="note-open" onClick={(e) => onOpen(note, e.currentTarget)}>
                <span className="note-title">{displayTitle(note)}</span>
                <span className="note-preview muted small">{preview(note)}</span>
                <span className="note-meta small">
                  <span className="muted">{dateFormat.format(new Date(note.createdAt))}</span>
                  {note.tags.map((id) => {
                    const t = tagById.get(id);
                    return t ? (
                      <span key={id} className="note-tag">
                        <TagDot color={t.color} />
                        {t.name}
                      </span>
                    ) : null;
                  })}
                </span>
              </button>
              <TrashDeleteButton className="row-delete" label={`Delete note ${displayTitle(note)}`} onClick={() => onDelete(note)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The text after the title line, on one line. */
function preview(note: Note): string {
  const lines = note.text.split('\n').map((l) => l.trim()).filter(Boolean);
  const rest = note.title.trim() ? lines : lines.slice(1);
  return plainText(rest.join('\n')).replace(/\s+/g, ' ').trim().slice(0, 160);
}

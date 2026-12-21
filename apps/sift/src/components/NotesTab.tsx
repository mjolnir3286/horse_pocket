import { useMemo, useState } from 'react';
import { Pencil } from 'lucide-react';
import { EmptyMatches, FilterChips, SortSelect, TrashDeleteButton } from '@hp/shared';
import { BOOKS, bookById } from '../lib/books';
import { formatRef, verseText, type BibleText, type Ref } from '../lib/bible';
import { HIGHLIGHT_COLORS, type Highlight, type HighlightColor, type Note } from '../lib/data';

type Kind = 'all' | 'notes' | 'highlights';
type ColorFilter = 'any' | HighlightColor;

interface Props {
  bible: BibleText | null;
  notes: readonly Note[];
  highlights: readonly Highlight[];
  query: string;
  onOpen: (ref: Ref) => void;
  onEdit: (note: Note) => void;
  onDeleteNote: (id: string) => void;
  onDeleteHighlight: (id: string) => void;
}

/** One row: a note (with its verse's highlight color, if any) or a highlight with no note. */
interface Entry {
  key: string;
  ref: Ref | null;
  note: Note | null;
  highlight: Highlight | null;
  color: HighlightColor | null;
  sortKey: string;
}

function refOrder(ref: Ref | null): string {
  if (!ref) return 'zz';
  const b = bookById(ref.bookId)!;
  return `${String(b.index).padStart(2, '0')}.${String(ref.chapter).padStart(3, '0')}.${String(ref.verse ?? 0).padStart(3, '0')}`;
}

/** Notes and highlights, newest notes first, then highlights in Bible order. */
export function NotesTab({ bible, notes, highlights, query, onOpen, onEdit, onDeleteNote, onDeleteHighlight }: Props) {
  const [kind, setKind] = useState<Kind>('all');
  const [color, setColor] = useState<ColorFilter>('any');
  const [book, setBook] = useState('all');

  const entries = useMemo(() => {
    const byVerse = new Map(highlights.map((h) => [h.id, h]));
    const covered = new Set<string>();
    const list: Entry[] = [];
    for (const n of [...notes].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))) {
      const r = n.ref;
      const h = r?.verse ? byVerse.get(`${r.bookId}.${r.chapter}.${r.verse}`) ?? null : null;
      if (h) covered.add(h.id);
      list.push({ key: `n-${n.id}`, ref: r, note: n, highlight: h, color: h?.color ?? null, sortKey: '' });
    }
    const rest = highlights
      .filter((h) => !covered.has(h.id))
      .map<Entry>((h) => ({ key: `h-${h.id}`, ref: { bookId: h.bookId, chapter: h.chapter, verse: h.verse }, note: null, highlight: h, color: h.color, sortKey: '' }));
    rest.forEach((e) => (e.sortKey = refOrder(e.ref)));
    rest.sort((a, b) => (a.sortKey < b.sortKey ? -1 : 1));
    return [...list, ...rest];
  }, [notes, highlights]);

  const q = query.trim().toLowerCase();
  const shown = entries.filter((e) => {
    if (kind === 'notes' && !e.note) return false;
    if (kind === 'highlights' && !e.color) return false;
    if (color !== 'any' && e.color !== color) return false;
    if (book !== 'all' && e.ref?.bookId !== book) return false;
    if (!q) return true;
    const quote = bible && e.ref?.verse ? verseText(bible, e.ref) : '';
    return (e.note?.text ?? '').toLowerCase().includes(q) || quote.toLowerCase().includes(q) || (e.ref ? formatRef(e.ref).toLowerCase().includes(q) : false);
  });

  const usedBooks = BOOKS.filter((b) => entries.some((e) => e.ref?.bookId === b.id));

  return (
    <section className="view notes" aria-labelledby="notes-title">
      <h2 id="notes-title" className="view-title">
        Notes
      </h2>
      {entries.length === 0 ? (
        <p className="hp-list-empty">No notes or highlights yet.</p>
      ) : (
        <>
          <div className="notes-controls">
            <FilterChips<Kind>
              label="Show"
              options={[
                { value: 'all', label: 'All' },
                { value: 'notes', label: 'With notes' },
                { value: 'highlights', label: 'Highlights' },
              ]}
              value={kind}
              onChange={setKind}
            />
            <div className="notes-controls-row">
              <div className="swatches" role="group" aria-label="Highlight color">
                <button type="button" className={`swatch swatch-any${color === 'any' ? ' is-on' : ''}`} aria-pressed={color === 'any'} aria-label="Any color" onClick={() => setColor('any')} />
                {HIGHLIGHT_COLORS.map((c) => (
                  <button key={c} type="button" className={`swatch hl-${c}${color === c ? ' is-on' : ''}`} aria-pressed={color === c} aria-label={`Only ${c}`} onClick={() => setColor(color === c ? 'any' : c)} />
                ))}
              </div>
              <SortSelect<string>
                label="Book"
                options={[{ value: 'all', label: 'All books', shortLabel: 'All' }, ...usedBooks.map((b) => ({ value: b.id, label: b.name, shortLabel: b.short }))]}
                value={usedBooks.some((b) => b.id === book) ? book : 'all'}
                onChange={setBook}
              />
            </div>
          </div>
          {shown.length === 0 ? (
            <EmptyMatches listName="Notes" />
          ) : (
            <ul className="notes-list">
              {shown.map((e) => {
                const quote = bible && e.ref?.verse ? verseText(bible, e.ref) : '';
                return (
                  <li key={e.key} className={`card note-item${e.color ? ` has-hl hl-edge-${e.color}` : ''}`}>
                    <div className="note-item-head">
                      {e.ref ? (
                        <button type="button" className="ref-chip" onClick={() => onOpen(e.ref!)} aria-label={`Open ${formatRef(e.ref)}`}>
                          {formatRef(e.ref, true)}
                        </button>
                      ) : (
                        <span className="muted small">Study note</span>
                      )}
                      <span className="note-item-actions">
                        {e.note && (
                          <button type="button" className="ghost-btn icon-btn" aria-label="Edit note" title="Edit" onClick={() => onEdit(e.note!)}>
                            <Pencil size={16} aria-hidden="true" />
                          </button>
                        )}
                        <TrashDeleteButton
                          label={e.note ? 'Delete note' : `Remove highlight from ${e.ref ? formatRef(e.ref) : 'verse'}`}
                          onClick={() => (e.note ? onDeleteNote(e.note.id) : onDeleteHighlight(e.highlight!.id))}
                        />
                      </span>
                    </div>
                    {quote && <blockquote className={`note-quote${e.color ? ` hl-${e.color}` : ''}`}>{quote}</blockquote>}
                    {e.note?.text && <p className="note-text">{e.note.text}</p>}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

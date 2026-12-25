import { useEffect, useMemo, useRef, useState, type Dispatch, type PointerEvent as ReactPointerEvent, type SetStateAction } from 'react';
import { ArrowLeft, Bookmark, BookmarkCheck, Check, ChevronDown, ChevronLeft, ChevronRight, Eraser, NotebookPen, Search, X } from 'lucide-react';
import { BookmarkMarkerButton, CheckMarkerButton, FilterChips, ModalSheet } from '@hp/shared';
import { SearchResults } from './SearchSheet';
import { BOOKS, TOTAL_CHAPTERS, bookById, chapterKey, stepChapter, type BookDef } from '../lib/books';
import { chapterVerses, formatRef, type BibleText, type Ref } from '../lib/bible';
import { FigureCard } from './FigureCard';
import { figureById, type Figure } from '../lib/figures';
import { nameSegments } from '../lib/readNames';
import { HIGHLIGHT_COLORS, bookProgress, type Bookmark as SavedBookmark, type Highlight, type HighlightColor, type LastRead, type Note } from '../lib/data';

/** Where Read is: the table of contents, or one chapter. `focus` scrolls to a verse and pulses it; `nonce` repeats a jump. */
export type ReadView = { kind: 'toc' } | { kind: 'chapter'; bookId: string; chapter: number; focus?: number; nonce?: number };

export interface ReadActions {
  setView: (view: ReadView) => void;
  setChapterRead: (bookId: string, chapter: number, on: boolean) => void;
  setBookRead: (bookId: string, on: boolean) => void;
  toggleBookmark: (bookId: string, chapter: number, verse: number | null) => void;
  setHighlight: (bookId: string, chapter: number, verses: number[], color: HighlightColor | null) => void;
  addNote: (ref: Ref) => void;
  openSearch: () => void;
  retry: () => void;
  /** Opens a scripture reference from a person card. */
  onOpenRef: (ref: Ref) => void;
}

interface Props extends ReadActions {
  view: ReadView;
  bible: BibleText | null;
  failed: boolean;
  read: ReadonlySet<string>;
  lastRead: LastRead | null;
  bookmarks: readonly SavedBookmark[];
  highlights: readonly Highlight[];
  notes: readonly Note[];
  /** The Read tab's header search text (#404). While it isn't empty, the contents show search results. */
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  onSearched: (query: string) => void;
  /** The reader's `←` arrow: returns to where the chapter was opened from (#404). */
  onBack: () => void;
}

export function ReadTab(props: Props) {
  const { view, bible, failed, retry } = props;
  if (failed && !bible) {
    return (
      <section className="view" aria-labelledby="read-title">
        <h2 id="read-title" className="view-title">
          Read
        </h2>
        <div className="card load-failed" role="alert">
          <p>Couldn't load the text.</p>
          <button type="button" className="secondary-btn" onClick={retry}>
            Try again
          </button>
        </div>
      </section>
    );
  }
  if (view.kind === 'chapter' && bookById(view.bookId)) return <Reader {...props} view={view} onBack={props.onBack} />;
  return <Contents {...props} />;
}

// ---------- Table of contents ----------

type TapMode = 'open' | 'mark';

function Contents({ bible, read, lastRead, setView, setChapterRead, setBookRead, searchQuery, onSearchQueryChange, onSearched }: Props) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const [mode, setMode] = useState<TapMode>('open');
  return (
    <section className="view read-toc" aria-labelledby="read-title">
      <h2 id="read-title" className="view-title">
        Read
      </h2>

      {searchQuery.trim() ? (
        <SearchResults
          bible={bible}
          text={searchQuery}
          onTextChange={onSearchQueryChange}
          currentBookId={null}
          onOpen={(ref) => setView({ kind: 'chapter', bookId: ref.bookId, chapter: ref.chapter, focus: ref.verse, nonce: Date.now() })}
          onSearched={onSearched}
          showInput={false}
        />
      ) : (
        <ContentsList read={read} lastRead={lastRead} setView={setView} setChapterRead={setChapterRead} setBookRead={setBookRead} open={open} setOpen={setOpen} mode={mode} setMode={setMode} />
      )}
    </section>
  );
}

function ContentsList({
  read,
  lastRead,
  setView,
  setChapterRead,
  setBookRead,
  open,
  setOpen,
  mode,
  setMode,
}: Pick<Props, 'read' | 'lastRead' | 'setView' | 'setChapterRead' | 'setBookRead'> & {
  open: ReadonlySet<string>;
  setOpen: Dispatch<SetStateAction<ReadonlySet<string>>>;
  mode: TapMode;
  setMode: (mode: TapMode) => void;
}) {
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const total = read.size;
  const last = lastRead ? bookById(lastRead.bookId) : undefined;

  return (
    <>
      <div className="card continue-card">
        {last && lastRead ? (
          <button type="button" className="continue-btn" onClick={() => setView({ kind: 'chapter', bookId: last.id, chapter: lastRead.chapter })}>
            <span className="continue-label">Continue reading</span>
            <span className="continue-ref">
              {last.name} {lastRead.chapter}
            </span>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        ) : (
          <button type="button" className="continue-btn" onClick={() => setView({ kind: 'chapter', bookId: 'GEN', chapter: 1 })}>
            <span className="continue-label">Start reading</span>
            <span className="continue-ref">Genesis 1</span>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        )}
        <div className="progress-line" aria-label={`${total} of ${TOTAL_CHAPTERS} chapters read`}>
          <span className="progress-track">
            <span className="progress-fill" style={{ width: `${(total / TOTAL_CHAPTERS) * 100}%` }} />
          </span>
          <span className="muted small">
            {total.toLocaleString()} / {TOTAL_CHAPTERS.toLocaleString()} chapters
          </span>
        </div>
      </div>

      {(['OT', 'NT'] as const).map((testament) => (
        <div key={testament} className="toc-testament">
          <h3 className="toc-heading">{testament === 'OT' ? 'Old Testament' : 'New Testament'}</h3>
          <ul className="toc-books">
            {BOOKS.filter((b) => b.testament === testament).map((book) => (
              <BookRow
                key={book.id}
                book={book}
                read={read}
                expanded={open.has(book.id)}
                mode={mode}
                onToggle={() => toggle(book.id)}
                onMode={setMode}
                onOpenChapter={(chapter) => setView({ kind: 'chapter', bookId: book.id, chapter })}
                onMarkChapter={(chapter, on) => setChapterRead(book.id, chapter, on)}
                onMarkBook={(on) => setBookRead(book.id, on)}
              />
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

interface BookRowProps {
  book: BookDef;
  read: ReadonlySet<string>;
  expanded: boolean;
  mode: TapMode;
  onToggle: () => void;
  onMode: (mode: TapMode) => void;
  onOpenChapter: (chapter: number) => void;
  onMarkChapter: (chapter: number, on: boolean) => void;
  onMarkBook: (on: boolean) => void;
}

function BookRow({ book, read, expanded, mode, onToggle, onMode, onOpenChapter, onMarkChapter, onMarkBook }: BookRowProps) {
  const { done, total } = bookProgress(read, book.id);
  const finished = done === total;
  const panelId = `toc-${book.id}`;
  return (
    <li className={`toc-book${finished ? ' is-finished' : ''}`}>
      <div className="toc-book-row">
        <button type="button" className="toc-book-toggle" aria-expanded={expanded} aria-controls={panelId} onClick={onToggle}>
          <ChevronDown size={16} className={`toc-chevron${expanded ? ' is-open' : ''}`} aria-hidden="true" />
          <span className="toc-book-name">{book.name}</span>
          <span className="toc-book-count muted small">
            {done}/{total}
          </span>
        </button>
        <CheckMarkerButton on={finished} onToggle={() => onMarkBook(!finished)} label={finished ? `Mark ${book.name} as unread` : `Mark all of ${book.name} as read`} />
      </div>
      {expanded && (
        <div id={panelId} className="toc-chapters">
          <FilterChips<TapMode>
            label={`Tapping a chapter of ${book.name}`}
            options={[
              { value: 'open', label: 'Open' },
              { value: 'mark', label: 'Mark read' },
            ]}
            value={mode}
            onChange={onMode}
          />
          <div className="chapter-grid">
            {Array.from({ length: book.chapters }, (_, i) => i + 1).map((c) => {
              const isRead = read.has(chapterKey(book.id, c));
              const label =
                mode === 'open' ? `Open ${book.name} ${c}${isRead ? ', read' : ''}` : `Mark ${book.name} ${c} as ${isRead ? 'unread' : 'read'}`;
              return (
                <button
                  key={c}
                  type="button"
                  className={`chapter-tile${isRead ? ' is-read' : ''}${mode === 'mark' ? ' is-marking' : ''}`}
                  aria-label={label}
                  aria-pressed={mode === 'mark' ? isRead : undefined}
                  onClick={() => (mode === 'open' ? onOpenChapter(c) : onMarkChapter(c, !isRead))}
                >
                  <span>{c}</span>
                  {isRead && <Check className="chapter-tile-check" size={11} strokeWidth={3} aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </li>
  );
}

// ---------- Chapter reader ----------

const SWIPE_MIN_PX = 70;

function Reader({
  view,
  bible,
  read,
  bookmarks,
  highlights,
  notes,
  setView,
  setChapterRead,
  toggleBookmark,
  setHighlight,
  addNote,
  openSearch,
  onOpenRef,
  onBack,
}: Props & { view: Extract<ReadView, { kind: 'chapter' }>; onBack: () => void }) {
  const book = bookById(view.bookId)!;
  const { chapter } = view;
  const verses = bible ? chapterVerses(bible, book.id, chapter) : null;
  const isRead = read.has(chapterKey(book.id, chapter));
  const chapterBookmarked = bookmarks.some((b) => b.bookId === book.id && b.chapter === chapter && b.verse === null);
  const [selection, setSelection] = useState<{ start: number; end: number } | null>(null);
  /** A tapped name: the people it can mean, and the one whose card shows. */
  const [person, setPerson] = useState<{ ids: readonly string[]; current: string } | null>(null);
  const figure = person ? figureById(person.current) : undefined;
  const articleRef = useRef<HTMLElement>(null);
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null);
  const prev = stepChapter(book.id, chapter, -1);
  const next = stepChapter(book.id, chapter, 1);

  const highlightByVerse = useMemo(() => {
    const map = new Map<number, HighlightColor>();
    for (const h of highlights) if (h.bookId === book.id && h.chapter === chapter) map.set(h.verse, h.color);
    return map;
  }, [highlights, book.id, chapter]);
  const bookmarkedVerses = useMemo(
    () => new Set(bookmarks.filter((b) => b.bookId === book.id && b.chapter === chapter && b.verse !== null).map((b) => b.verse!)),
    [bookmarks, book.id, chapter]
  );
  const notedVerses = useMemo(() => {
    const set = new Set<number>();
    for (const n of notes) {
      const r = n.ref;
      if (!r || r.bookId !== book.id || r.chapter !== chapter || !r.verse) continue;
      for (let v = r.verse; v <= (r.verseEnd ?? r.verse); v++) set.add(v);
    }
    return set;
  }, [notes, book.id, chapter]);

  // A new chapter starts at the top with nothing selected; a jump scrolls to its verse and pulses it.
  const selectionKey = book.id + '.' + chapter + '.' + (view.nonce ?? '');
  const [selectionFor, setSelectionFor] = useState(selectionKey);
  if (selectionFor !== selectionKey) {
    setSelectionFor(selectionKey);
    setSelection(null);
    setPerson(null);
  }
  useEffect(() => {
    const focus = view.focus;
    if (!focus || !verses) {
      window.scrollTo({ top: 0 });
      return;
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const frame = window.requestAnimationFrame(() => {
      const el = articleRef.current?.querySelector<HTMLElement>(`[data-verse="${focus}"]`);
      if (!el) return;
      el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
      el.classList.remove('verse-pulse');
      void el.offsetWidth;
      el.classList.add('verse-pulse');
      window.setTimeout(() => el.classList.remove('verse-pulse'), 1800);
    });
    return () => window.cancelAnimationFrame(frame);
    // verses turns from null to loaded once after a translation loads; focus and nonce repeat a jump.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id, chapter, view.focus, view.nonce, verses === null]);

  const go = (to: { bookId: string; chapter: number } | null) => {
    if (to) setView({ kind: 'chapter', bookId: to.bookId, chapter: to.chapter });
  };

  // Sideways swipe on the text changes chapter. The bottom tab bar has its own swipe, so the two never overlap.
  const onPointerDown = (e: ReactPointerEvent) => {
    if (!e.isPrimary || e.pointerType === 'mouse') return;
    swipe.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) >= SWIPE_MIN_PX && Math.abs(dx) >= Math.abs(dy) * 1.8) go(dx < 0 ? next : prev);
  };

  const tapVerse = (v: number) => {
    setSelection((sel) => {
      if (!sel) return { start: v, end: v };
      if (sel.start === v && sel.end === v) return null;
      if (v >= sel.start && v <= sel.end) return { start: v, end: v };
      return { start: Math.min(sel.start, v), end: Math.max(sel.end, v) };
    });
  };

  const selected = selection ? Array.from({ length: selection.end - selection.start + 1 }, (_, i) => selection.start + i) : [];
  const selectedRef: Ref | null = selection
    ? { bookId: book.id, chapter, verse: selection.start, ...(selection.end > selection.start ? { verseEnd: selection.end } : {}) }
    : null;
  const firstBookmarked = selection ? bookmarkedVerses.has(selection.start) : false;
  const title = `${book.name} ${chapter}`;

  return (
    <section className="view reader" aria-labelledby="reader-title">
      <div className="reader-bar">
        <button type="button" className="ghost-btn icon-btn reader-back" aria-label="Back" title="Back" onClick={onBack}>
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <h2 id="reader-title" className="reader-title">
          {title}
        </h2>
        <button type="button" className="ghost-btn icon-btn" aria-label="Search the Bible" title="Search (Ctrl+Shift+F)" onClick={openSearch}>
          <Search size={18} aria-hidden="true" />
        </button>
        <CheckMarkerButton on={isRead} onToggle={() => setChapterRead(book.id, chapter, !isRead)} label={isRead ? `Mark ${title} as unread` : `Mark ${title} as read`} />
        <BookmarkMarkerButton
          on={chapterBookmarked}
          onToggle={() => toggleBookmark(book.id, chapter, null)}
          label={chapterBookmarked ? `Remove bookmark for ${title}` : `Bookmark ${title}`}
        />
      </div>

      <article
        ref={articleRef}
        className="chapter-text"
        lang="en"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (swipe.current = null)}
      >
        {!verses ? (
          <p className="muted">…</p>
        ) : (
          <p>
            {verses.map((text, i) => {
              const v = i + 1;
              if (!text) return null;
              const color = highlightByVerse.get(v);
              const isSelected = selection !== null && v >= selection.start && v <= selection.end;
              return (
                <span
                  key={v}
                  data-verse={v}
                  tabIndex={0}
                  className={`verse${color ? ` hl-${color}` : ''}${isSelected ? ' is-selected' : ''}`}
                  onClick={() => tapVerse(v)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      tapVerse(v);
                    }
                  }}
                >
                  <sup className="verse-num">{v}</sup>
                  {bookmarkedVerses.has(v) && <BookmarkCheck className="verse-mark" size={12} aria-hidden="true" />}
                  {notedVerses.has(v) && <NotebookPen className="verse-mark" size={12} aria-hidden="true" />}
                  {nameSegments(text, { bookId: book.id, chapter, verse: v }).map((seg, si) =>
                    seg.ids ? (
                      <button
                        key={si}
                        type="button"
                        className="verse-name"
                        aria-label={`${seg.text}: ${seg.ids.map((id) => figureById(id)?.name ?? id).join(' or ')}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setPerson({ ids: seg.ids!, current: seg.ids![0] });
                        }}
                        onKeyDown={(e) => e.stopPropagation()}
                      >
                        {seg.text}
                      </button>
                    ) : (
                      <span key={si}>{seg.text}</span>
                    )
                  )}{' '}
                </span>
              );
            })}
          </p>
        )}
      </article>

      <nav className="chapter-nav" aria-label="Chapters">
        <button type="button" className="round-nav-btn" disabled={!prev} onClick={() => go(prev)} aria-label={prev ? `Previous: ${bookById(prev.bookId)!.name} ${prev.chapter}` : 'Previous chapter'}>
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <button type="button" className="round-nav-btn" disabled={!next} onClick={() => go(next)} aria-label={next ? `Next: ${bookById(next.bookId)!.name} ${next.chapter}` : 'Next chapter'}>
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </nav>

      {selection && selectedRef && (
        <div className="verse-actions" role="toolbar" aria-label={`Actions for ${formatRef(selectedRef)}`}>
          <span className="verse-actions-ref">{formatRef(selectedRef, true)}</span>
          <div className="swatches">
            {HIGHLIGHT_COLORS.map((c) => {
              const on = selected.every((v) => highlightByVerse.get(v) === c);
              return (
                <button
                  key={c}
                  type="button"
                  className={`swatch hl-${c}${on ? ' is-on' : ''}`}
                  aria-label={`Highlight ${c}`}
                  aria-pressed={on}
                  onClick={() => setHighlight(book.id, chapter, selected, on ? null : c)}
                />
              );
            })}
            <button
              type="button"
              className="ghost-btn icon-btn"
              aria-label="Remove highlight"
              title="Remove highlight"
              disabled={!selected.some((v) => highlightByVerse.has(v))}
              onClick={() => setHighlight(book.id, chapter, selected, null)}
            >
              <Eraser size={16} aria-hidden="true" />
            </button>
          </div>
          <button
            type="button"
            className="ghost-btn icon-btn"
            aria-label={firstBookmarked ? `Remove bookmark for verse ${selection.start}` : `Bookmark verse ${selection.start}`}
            aria-pressed={firstBookmarked}
            title={firstBookmarked ? 'Remove bookmark' : 'Bookmark'}
            onClick={() => toggleBookmark(book.id, chapter, selection.start)}
          >
            {firstBookmarked ? <BookmarkCheck size={17} aria-hidden="true" /> : <Bookmark size={17} aria-hidden="true" />}
          </button>
          <button type="button" className="ghost-btn icon-btn" aria-label="Add note" title="Add note" onClick={() => addNote(selectedRef)}>
            <NotebookPen size={17} aria-hidden="true" />
          </button>
          <button type="button" className="ghost-btn icon-btn" aria-label="Done" title="Done" onClick={() => setSelection(null)}>
            <X size={17} aria-hidden="true" />
          </button>
        </div>
      )}
      <ModalSheet
        open={!!figure}
        onClose={() => setPerson(null)}
        kicker={figure?.era ?? ''}
        title={figure?.name ?? ''}
        className="title-card-sheet"
        dismissStyle="x"
      >
        {person && figure && (
          <>
            {person.ids.length > 1 && (
              <div className="name-choice" role="group" aria-label="Which person?">
                {person.ids.map((id) => {
                  const f = figureById(id);
                  if (!f) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`name-pill${id === person.current ? ' is-current' : ''}`}
                      aria-pressed={id === person.current}
                      onClick={() => setPerson({ ids: person.ids, current: id })}
                    >
                      {f.name}
                    </button>
                  );
                })}
              </div>
            )}
            <FigureCard
              figure={figure}
              onPick={(f: Figure) => setPerson({ ids: [f.id], current: f.id })}
              onOpen={(ref) => {
                setPerson(null);
                onOpenRef(ref);
              }}
            />
          </>
        )}
      </ModalSheet>
    </section>
  );
}


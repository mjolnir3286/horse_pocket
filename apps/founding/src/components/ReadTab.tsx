import { useEffect, useMemo, useRef, useState, type Dispatch, type PointerEvent as ReactPointerEvent, type SetStateAction } from 'react';
import { ArrowLeft, Bookmark, BookmarkCheck, Check, ChevronDown, ChevronLeft, ChevronRight, Eraser, NotebookPen, Search, X } from 'lucide-react';
import { BookmarkMarkerButton, CheckMarkerButton, FilterChips } from '@hp/shared';
import { SearchResults } from './SearchSheet';
import { DOCS, GROUPS, TOTAL_SECTIONS, docById, sectionKey, sectionName, sectionOf, stepSection, type DocDef, type SectionDef } from '../lib/catalog';
import { docText, formatRef, sectionText, type Library, type Ref } from '../lib/library';
import { longDate } from '../lib/dates';
import { HIGHLIGHT_COLORS, docProgress, type Bookmark as SavedBookmark, type Highlight, type HighlightColor, type LastRead, type Note } from '../lib/data';

/** Where Read is: the table of contents, or one section. `focus` scrolls to a paragraph and pulses it; `nonce` repeats a jump. */
export type ReadView = { kind: 'toc' } | { kind: 'section'; docId: string; sectionId: string; focus?: number; nonce?: number };

export interface ReadActions {
  setView: (view: ReadView) => void;
  setSectionRead: (docId: string, sectionId: string, on: boolean) => void;
  setDocRead: (docId: string, on: boolean) => void;
  toggleBookmark: (docId: string, sectionId: string, para: number | null) => void;
  setHighlight: (docId: string, sectionId: string, paras: number[], color: HighlightColor | null) => void;
  addNote: (ref: Ref) => void;
  openSearch: () => void;
  retry: () => void;
}

interface Props extends ReadActions {
  view: ReadView;
  library: Library | null;
  failed: boolean;
  read: ReadonlySet<string>;
  lastRead: LastRead | null;
  bookmarks: readonly SavedBookmark[];
  highlights: readonly Highlight[];
  notes: readonly Note[];
  /** The Read tab's header search text. While it isn't empty, the contents show search results. */
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  onSearched: (query: string) => void;
  /** The reader's `←` arrow: returns to where the section was opened from. */
  onBack: () => void;
}

export function ReadTab(props: Props) {
  const { view, library, failed, retry } = props;
  if (failed && !library) {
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
  if (view.kind === 'section' && sectionOf(view.docId, view.sectionId)) return <Reader {...props} view={view} />;
  return <Contents {...props} />;
}

// ---------- Table of contents ----------

type TapMode = 'open' | 'mark';

function Contents({ library, read, lastRead, setView, setSectionRead, setDocRead, searchQuery, onSearchQueryChange, onSearched }: Props) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const [mode, setMode] = useState<TapMode>('open');
  return (
    <section className="view read-toc" aria-labelledby="read-title">
      <h2 id="read-title" className="view-title">
        Read
      </h2>

      {searchQuery.trim() ? (
        <SearchResults
          library={library}
          text={searchQuery}
          onTextChange={onSearchQueryChange}
          currentDocId={null}
          onOpen={(ref) => setView({ kind: 'section', docId: ref.docId, sectionId: ref.sectionId, focus: ref.para, nonce: Date.now() })}
          onSearched={onSearched}
          showInput={false}
        />
      ) : (
        <ContentsList read={read} lastRead={lastRead} setView={setView} setSectionRead={setSectionRead} setDocRead={setDocRead} open={open} setOpen={setOpen} mode={mode} setMode={setMode} />
      )}
    </section>
  );
}

function ContentsList({
  read,
  lastRead,
  setView,
  setSectionRead,
  setDocRead,
  open,
  setOpen,
  mode,
  setMode,
}: Pick<Props, 'read' | 'lastRead' | 'setView' | 'setSectionRead' | 'setDocRead'> & {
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
  const spot = lastRead ?? { docId: 'declaration', sectionId: 'text' };

  return (
    <>
      <div className="card continue-card">
        <button type="button" className="continue-btn" onClick={() => setView({ kind: 'section', docId: spot.docId, sectionId: spot.sectionId })}>
          <span className="continue-label">{lastRead ? 'Continue reading' : 'Start reading'}</span>
          <span className="continue-ref">{sectionName(spot.docId, spot.sectionId)}</span>
          <ChevronRight size={18} aria-hidden="true" />
        </button>
        <div className="progress-line" aria-label={`${total} of ${TOTAL_SECTIONS} sections read`}>
          <span className="progress-track">
            <span className="progress-fill" style={{ width: `${(total / TOTAL_SECTIONS) * 100}%` }} />
          </span>
          <span className="muted small">
            {total} / {TOTAL_SECTIONS} sections
          </span>
        </div>
      </div>

      {GROUPS.map((group) => (
        <div key={group.id} className="toc-group">
          <h3 className="toc-heading">{group.name}</h3>
          <ul className="toc-books">
            {DOCS.filter((d) => d.group === group.id).map((doc) => (
              <DocRow
                key={doc.id}
                doc={doc}
                read={read}
                expanded={open.has(doc.id)}
                mode={mode}
                onToggle={() => toggle(doc.id)}
                onMode={setMode}
                onOpenSection={(sectionId) => setView({ kind: 'section', docId: doc.id, sectionId })}
                onMarkSection={(sectionId, on) => setSectionRead(doc.id, sectionId, on)}
                onMarkDoc={(on) => setDocRead(doc.id, on)}
              />
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

interface DocRowProps {
  doc: DocDef;
  read: ReadonlySet<string>;
  expanded: boolean;
  mode: TapMode;
  onToggle: () => void;
  onMode: (mode: TapMode) => void;
  onOpenSection: (sectionId: string) => void;
  onMarkSection: (sectionId: string, on: boolean) => void;
  onMarkDoc: (on: boolean) => void;
}

function DocRow({ doc, read, expanded, mode, onToggle, onMode, onOpenSection, onMarkSection, onMarkDoc }: DocRowProps) {
  const { done, total } = docProgress(read, doc.id);
  const finished = done === total;
  const single = total === 1;
  const panelId = `toc-${doc.id}`;
  const parts = [...new Set(doc.sections.map((s) => s.part ?? ''))];
  const tile = (s: SectionDef) => {
    const isRead = read.has(sectionKey(doc.id, s.id));
    const label = mode === 'open' ? `Open ${sectionName(doc.id, s.id)}${isRead ? ', read' : ''}` : `Mark ${sectionName(doc.id, s.id)} as ${isRead ? 'unread' : 'read'}`;
    return (
      <button
        key={s.id}
        type="button"
        className={`chapter-tile${isRead ? ' is-read' : ''}${mode === 'mark' ? ' is-marking' : ''}${s.tile.length > 5 ? ' is-wide' : ''}`}
        aria-label={label}
        aria-pressed={mode === 'mark' ? isRead : undefined}
        onClick={() => (mode === 'open' ? onOpenSection(s.id) : onMarkSection(s.id, !isRead))}
      >
        <span>{s.tile}</span>
        {isRead && <Check className="chapter-tile-check" size={11} strokeWidth={3} aria-hidden="true" />}
      </button>
    );
  };
  return (
    <li className={`toc-book${finished ? ' is-finished' : ''}`}>
      <div className="toc-book-row">
        {single ? (
          <button type="button" className="toc-book-toggle" onClick={() => onOpenSection(doc.sections[0].id)}>
            <ChevronRight size={16} className="toc-open" aria-hidden="true" />
            <span className="toc-book-name">{doc.title}</span>
          </button>
        ) : (
          <button type="button" className="toc-book-toggle" aria-expanded={expanded} aria-controls={panelId} onClick={onToggle}>
            <ChevronDown size={16} className={`toc-chevron${expanded ? ' is-open' : ''}`} aria-hidden="true" />
            <span className="toc-book-name">{doc.title}</span>
            <span className="toc-book-count muted small">
              {done}/{total}
            </span>
          </button>
        )}
        <CheckMarkerButton on={finished} onToggle={() => onMarkDoc(!finished)} label={finished ? `Mark ${doc.short} as unread` : `Mark all of ${doc.short} as read`} />
      </div>
      {expanded && !single && (
        <div id={panelId} className="toc-chapters">
          <FilterChips<TapMode>
            label={`Tapping a part of ${doc.short}`}
            options={[
              { value: 'open', label: 'Open' },
              { value: 'mark', label: 'Mark read' },
            ]}
            value={mode}
            onChange={onMode}
          />
          {parts.map((part) => (
            <div key={part}>
              {part && <h4 className="toc-part">{part}</h4>}
              <div className="chapter-grid">{doc.sections.filter((s) => (s.part ?? '') === part).map(tile)}</div>
            </div>
          ))}
        </div>
      )}
    </li>
  );
}

// ---------- Section reader ----------

const SWIPE_MIN_PX = 70;

function Reader({
  view,
  library,
  read,
  bookmarks,
  highlights,
  notes,
  setView,
  setSectionRead,
  toggleBookmark,
  setHighlight,
  addNote,
  openSearch,
  onBack,
}: Props & { view: Extract<ReadView, { kind: 'section' }> }) {
  const { docId, sectionId } = view;
  const doc = docById(docId)!;
  const def = sectionOf(docId, sectionId)!;
  const meta = library ? docText(library, docId) : undefined;
  const text = library ? sectionText(library, docId, sectionId) : undefined;
  const isRead = read.has(sectionKey(docId, sectionId));
  const sectionBookmarked = bookmarks.some((b) => b.docId === docId && b.sectionId === sectionId && b.para === null);
  const [selection, setSelection] = useState<{ start: number; end: number } | null>(null);
  const articleRef = useRef<HTMLElement>(null);
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null);
  const prev = stepSection(docId, sectionId, -1);
  const next = stepSection(docId, sectionId, 1);
  const title = sectionName(docId, sectionId);

  const highlightByPara = useMemo(() => {
    const map = new Map<number, HighlightColor>();
    for (const h of highlights) if (h.docId === docId && h.sectionId === sectionId) map.set(h.para, h.color);
    return map;
  }, [highlights, docId, sectionId]);
  const bookmarkedParas = useMemo(
    () => new Set(bookmarks.filter((b) => b.docId === docId && b.sectionId === sectionId && b.para !== null).map((b) => b.para!)),
    [bookmarks, docId, sectionId]
  );
  const notedParas = useMemo(() => {
    const set = new Set<number>();
    for (const n of notes) {
      const r = n.ref;
      if (!r || r.docId !== docId || r.sectionId !== sectionId || !r.para) continue;
      for (let p = r.para; p <= (r.paraEnd ?? r.para); p++) set.add(p);
    }
    return set;
  }, [notes, docId, sectionId]);

  // A new section starts at the top with nothing selected; a jump scrolls to its paragraph and pulses it.
  const selectionKey = docId + '/' + sectionId + '/' + (view.nonce ?? '');
  const [selectionFor, setSelectionFor] = useState(selectionKey);
  if (selectionFor !== selectionKey) {
    setSelectionFor(selectionKey);
    setSelection(null);
  }
  const loaded = text !== undefined;
  useEffect(() => {
    const focus = view.focus;
    if (!focus || !loaded) {
      window.scrollTo({ top: 0 });
      return;
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const frame = window.requestAnimationFrame(() => {
      const el = articleRef.current?.querySelector<HTMLElement>(`[data-para="${focus}"]`);
      if (!el) return;
      // A paragraph can be taller than the screen, so bring its first line into view.
      el.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
      el.classList.remove('verse-pulse');
      void el.offsetWidth;
      el.classList.add('verse-pulse');
      window.setTimeout(() => el.classList.remove('verse-pulse'), 1800);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [docId, sectionId, view.focus, view.nonce, loaded]);

  const go = (to: { docId: string; sectionId: string } | null) => {
    if (to) setView({ kind: 'section', docId: to.docId, sectionId: to.sectionId });
  };

  // Sideways swipe on the text changes section. The bottom tab bar has its own swipe, so the two never overlap.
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

  const tapPara = (p: number) => {
    setSelection((sel) => {
      if (!sel) return { start: p, end: p };
      if (sel.start === p && sel.end === p) return null;
      if (p >= sel.start && p <= sel.end) return { start: p, end: p };
      return { start: Math.min(sel.start, p), end: Math.max(sel.end, p) };
    });
  };

  const selected = selection ? Array.from({ length: selection.end - selection.start + 1 }, (_, i) => selection.start + i) : [];
  const selectedRef: Ref | null = selection ? { docId, sectionId, para: selection.start, ...(selection.end > selection.start ? { paraEnd: selection.end } : {}) } : null;
  const firstBookmarked = selection ? bookmarkedParas.has(selection.start) : false;

  return (
    <section className="view reader" aria-labelledby="reader-title">
      <div className="reader-bar">
        <button type="button" className="ghost-btn icon-btn reader-back" aria-label="Back" title="Back" onClick={onBack}>
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <h2 id="reader-title" className="reader-title">
          {title}
        </h2>
        <button type="button" className="ghost-btn icon-btn" aria-label="Search the library" title="Search (Ctrl+Shift+F)" onClick={openSearch}>
          <Search size={18} aria-hidden="true" />
        </button>
        <CheckMarkerButton on={isRead} onToggle={() => setSectionRead(docId, sectionId, !isRead)} label={isRead ? `Mark ${title} as unread` : `Mark ${title} as read`} />
        <BookmarkMarkerButton
          on={sectionBookmarked}
          onToggle={() => toggleBookmark(docId, sectionId, null)}
          label={sectionBookmarked ? `Remove bookmark for ${title}` : `Bookmark ${title}`}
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
        {!text || !meta ? (
          <p className="muted">…</p>
        ) : (
          <>
            <header className="text-head">
              <h3 className="text-title">{text.title ?? (doc.sections.length === 1 ? doc.title : def.label)}</h3>
              <p className="muted small">
                {text.author ?? meta.author}
                {/* The amendments and essays carry their own dates, so a document-wide date would mislead. */}
                {docId !== 'amendments' && docId !== 'federalist' && ` · ${longDate(meta.date)}`}
              </p>
            </header>
            {text.paras.map((para, i) => {
              const p = i + 1;
              const color = highlightByPara.get(p);
              const isSelected = selection !== null && p >= selection.start && p <= selection.end;
              const head = text.heads?.[String(i)];
              return (
                <div key={p}>
                  {head && <h4 className="text-subhead">{head}</h4>}
                  <p
                    data-para={p}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    className={`verse${color ? ` hl-${color}` : ''}${isSelected ? ' is-selected' : ''}`}
                    onClick={() => tapPara(p)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        tapPara(p);
                      }
                    }}
                  >
                    {bookmarkedParas.has(p) && <BookmarkCheck className="verse-mark" size={12} aria-hidden="true" />}
                    {notedParas.has(p) && <NotebookPen className="verse-mark" size={12} aria-hidden="true" />}
                    {para}
                  </p>
                </div>
              );
            })}
            {text.notes && (
              <footer className="text-notes">
                {text.notes.map((n) => (
                  <p key={n}>{n}</p>
                ))}
              </footer>
            )}
          </>
        )}
      </article>

      <nav className="chapter-nav" aria-label="Sections">
        <button type="button" className="round-nav-btn" disabled={!prev} onClick={() => go(prev)} aria-label={prev ? `Previous: ${sectionName(prev.docId, prev.sectionId)}` : 'Previous section'}>
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <button type="button" className="round-nav-btn" disabled={!next} onClick={() => go(next)} aria-label={next ? `Next: ${sectionName(next.docId, next.sectionId)}` : 'Next section'}>
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </nav>

      {selection && selectedRef && (
        <div className="verse-actions" role="toolbar" aria-label={`Actions for ${formatRef(selectedRef)}`}>
          <span className="verse-actions-ref">{formatRef(selectedRef)}</span>
          <div className="swatches">
            {HIGHLIGHT_COLORS.map((c) => {
              const on = selected.every((p) => highlightByPara.get(p) === c);
              return (
                <button
                  key={c}
                  type="button"
                  className={`swatch hl-${c}${on ? ' is-on' : ''}`}
                  aria-label={`Highlight ${c}`}
                  aria-pressed={on}
                  onClick={() => setHighlight(docId, sectionId, selected, on ? null : c)}
                />
              );
            })}
            <button
              type="button"
              className="ghost-btn icon-btn"
              aria-label="Remove highlight"
              title="Remove highlight"
              disabled={!selected.some((p) => highlightByPara.has(p))}
              onClick={() => setHighlight(docId, sectionId, selected, null)}
            >
              <Eraser size={16} aria-hidden="true" />
            </button>
          </div>
          <button
            type="button"
            className="ghost-btn icon-btn"
            aria-label={firstBookmarked ? `Remove bookmark for paragraph ${selection.start}` : `Bookmark paragraph ${selection.start}`}
            aria-pressed={firstBookmarked}
            title={firstBookmarked ? 'Remove bookmark' : 'Bookmark'}
            onClick={() => toggleBookmark(docId, sectionId, selection.start)}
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
    </section>
  );
}

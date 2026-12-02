import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import type { Book, LibraryItem } from '../lib/books';
import { TTL, errorMessage, getJson, isAbort } from '../lib/client';
import { authorsWorksUrl, parseSearchResponse, subjectSearchUrl } from '../lib/openLibrary';
import { planReadNext, rankReadNext, type Suggestion } from '../lib/readNext';
import {
  DEFAULT_VIEW,
  FORMAT_FILTERS,
  RATING_FILTERS,
  READLIST_SORTS,
  SHELF_FILTERS,
  applyReadlistView,
  parseSort,
  readlistAuthors,
  type LoftView,
} from '../lib/views';
import { BookCard, BookRow } from './BookItems';
import { ChipGroup, SortSelect, Toggle, ViewControls } from './ViewControls';

interface Props {
  view: LoftView['readlist'];
  setView: (v: LoftView['readlist']) => void;
  library: readonly LibraryItem[];
  onOpen: (b: Book) => void;
  onQuickAdd: (b: Book) => void;
  onManualAdd: () => void;
}

/** Read Next: collapsed until tapped, then loads a few paced, cached searches. */
function ReadNext({ library, onOpen, onQuickAdd }: Pick<Props, 'library' | 'onOpen' | 'onQuickAdd'>) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<{ status: 'idle' | 'loading' | 'done' | 'error'; items: Suggestion[]; error?: string }>({ status: 'idle', items: [] });
  const readCount = library.filter((b) => b.shelf === 'read').length;
  const byKey = useMemo(() => new Map(library.map((b) => [b.key, b])), [library]);

  const load = async () => {
    const plan = planReadNext(library);
    const year = new Date().getFullYear();
    const urls = [authorsWorksUrl(plan.authorKeys, year, 30), ...plan.subjects.map((s) => subjectSearchUrl(s, 15))].filter((u): u is string => u !== null);
    if (urls.length === 0) {
      setState({ status: 'done', items: [] });
      return;
    }
    setState({ status: 'loading', items: [] });
    const candidates: Book[] = [];
    let failed: unknown = null;
    for (const url of urls) {
      try {
        candidates.push(...(await getJson(url, TTL.readNext, parseSearchResponse)));
      } catch (e) {
        if (isAbort(e)) return;
        failed = e;
      }
    }
    const items = rankReadNext(library, candidates);
    setState(items.length === 0 && failed ? { status: 'error', items: [], error: errorMessage(failed) } : { status: 'done', items });
  };

  return (
    <div className="panel compact-panel read-next">
      <button
        type="button"
        className="read-next-toggle"
        aria-expanded={open}
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next && state.status === 'idle') void load();
        }}
      >
        {open ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
        <span className="panel-title">Read Next</span>
        <span className="section-meta">From your Read books</span>
      </button>
      {open &&
        (readCount === 0 ? (
          <p className="muted small">Mark a few books as Read to get ideas here.</p>
        ) : state.status === 'loading' ? (
          <p className="muted small">Finding ideas…</p>
        ) : state.status === 'error' ? (
          <p className="muted small">{state.error}</p>
        ) : state.items.length === 0 ? (
          <p className="muted small">No ideas yet. Open Library's subject tags are sparse for some books.</p>
        ) : (
          <div className="book-row-scroll" role="list" aria-label="Read Next ideas">
            {state.items.map((s) => (
              <BookCard key={s.book.key} book={s.book} saved={byKey.get(s.book.key)} note={s.because} onOpen={onOpen} onQuickAdd={onQuickAdd} />
            ))}
          </div>
        ))}
    </div>
  );
}

export function ReadlistView({ view, setView, library, onOpen, onQuickAdd, onManualAdd }: Props) {
  const visible = applyReadlistView(library, view);
  const authors = useMemo(() => readlistAuthors(library), [library]);
  const counts = { toRead: library.filter((b) => b.shelf === 'toRead').length, read: library.filter((b) => b.shelf === 'read').length };
  const activeFilters = (view.minRating ? 1 : 0) + (view.author ? 1 : 0) + (view.format !== 'any' ? 1 : 0) + (view.hideRead ? 1 : 0);

  return (
    <section className="view" aria-labelledby="readlist-title">
      <ReadNext library={library} onOpen={onOpen} onQuickAdd={onQuickAdd} />
      <div className="section-heading">
        <h2 id="readlist-title">Your Readlist</h2>
        <span className="section-meta">
          {counts.toRead} to read • {counts.read} read
        </span>
      </div>
      {library.length > 0 && (
        <ViewControls
          leading={<ChipGroup label="Shelf" options={SHELF_FILTERS} value={view.shelf} onChange={(shelf) => setView({ ...view, shelf })} />}
          sort={<SortSelect options={READLIST_SORTS} value={view.sort} onChange={(raw) => setView({ ...view, sort: parseSort(READLIST_SORTS, raw, DEFAULT_VIEW.readlist.sort) })} />}
          activeCount={activeFilters}
          filters={
            <>
              <Toggle label="Hide read" checked={view.hideRead} onChange={(hideRead) => setView({ ...view, hideRead })} />
              <ChipGroup label="Rating" options={RATING_FILTERS} value={view.minRating} onChange={(minRating) => setView({ ...view, minRating })} />
              <ChipGroup label="Format" options={FORMAT_FILTERS} value={view.format} onChange={(format) => setView({ ...view, format })} />
              {authors.length > 0 && (
                <label className="author-filter">
                  <span className="section-meta">Author</span>
                  <select className="sort-select" value={authors.includes(view.author) ? view.author : ''} onChange={(e) => setView({ ...view, author: e.target.value })}>
                    <option value="">All authors</option>
                    {authors.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </>
          }
        />
      )}
      {library.length === 0 ? (
        <div className="panel empty-panel">Nothing here yet. Find a book in Discover and add it to To Read or Read.</div>
      ) : visible.length === 0 ? (
        <div className="panel empty-panel">
          No books match.
          <button type="button" className="text-btn" onClick={() => setView({ ...DEFAULT_VIEW.readlist, sort: view.sort })}>
            Clear filters
          </button>
        </div>
      ) : (
        <div className="book-list" role="list" aria-label="Readlist">
          {visible.map((b) => (
            <BookRow key={b.key} book={b} saved={b} onOpen={onOpen} />
          ))}
        </div>
      )}
      <button type="button" className="text-btn manual-link" onClick={onManualAdd}>
        <Plus size={14} aria-hidden="true" /> Add a book yourself
      </button>
    </section>
  );
}

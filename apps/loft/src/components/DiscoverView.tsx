import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Plus, Search, UserCheck, UserPlus, X } from 'lucide-react';
import type { Book, FollowedAuthor, LibraryItem } from '../lib/books';
import { TTL, errorMessage, getJson, isAbort } from '../lib/client';
import { authorSearchUrl, parseAuthorSearch, parseSearchResponse, parseTrendingResponse, searchUrl, trendingUrl, type AuthorHit } from '../lib/openLibrary';
import { freshBooks, popularFromFile, type LoftListsFile } from '../lib/prebuilt';
import { DEFAULT_VIEW, DISCOVER_SORTS, FORMAT_FILTERS, SEARCH_MODES, applyDiscoverView, parseSort, type LoftView } from '../lib/views';
import { BookCard, BookRow } from './BookItems';
import { ChipGroup, SortSelect, Toggle, ViewControls } from './ViewControls';

interface Props {
  view: LoftView['discover'];
  setView: (v: LoftView['discover']) => void;
  /** Undefined while the daily file is loading. Null when it is missing or unreadable. */
  listsFile: LoftListsFile | null | undefined;
  library: readonly LibraryItem[];
  follows: readonly FollowedAuthor[];
  onOpen: (b: Book) => void;
  onQuickAdd: (b: Book) => void;
  onToggleFollow: (a: { key: string; name: string }) => void;
  onManualAdd: (title: string) => void;
}

type Load<T> = { status: 'idle' | 'loading' | 'done' | 'error'; data: T; error?: string };

export function DiscoverView({ view, setView, listsFile, library, follows, onOpen, onQuickAdd, onToggleFollow, onManualAdd }: Props) {
  const [input, setInput] = useState('');
  const [submitted, setSubmitted] = useState<{ q: string; mode: typeof view.mode } | null>(null);
  const [results, setResults] = useState<Load<Book[]>>({ status: 'idle', data: [] });
  const [authors, setAuthors] = useState<AuthorHit[]>([]);
  const [popular, setPopular] = useState<Load<Book[]>>({ status: 'idle', data: [] });
  const ctrlRef = useRef<AbortController | null>(null);

  const byKey = useMemo(() => new Map(library.map((b) => [b.key, b])), [library]);
  const onList = useMemo(() => new Set(byKey.keys()), [byKey]);
  const followed = useMemo(() => new Set(follows.map((f) => f.key)), [follows]);

  // Popular row: the weekly list from the daily file, or one live read when that file is missing or stale.
  const fileBooks = listsFile && popularFromFile(listsFile) === 'file' ? freshBooks(listsFile.popular) : null;
  useEffect(() => {
    if (submitted || listsFile === undefined) return;
    const fromFile = listsFile && popularFromFile(listsFile) === 'file' ? freshBooks(listsFile.popular) : null;
    if (fromFile) {
      setPopular({ status: 'done', data: fromFile });
      return;
    }
    const ctrl = new AbortController();
    setPopular({ status: 'loading', data: [] });
    getJson(trendingUrl(), TTL.trending, parseTrendingResponse, ctrl.signal)
      .then((data) => setPopular({ status: 'done', data }))
      .catch((e: unknown) => {
        if (!isAbort(e)) setPopular({ status: 'error', data: [], error: errorMessage(e) });
      });
    return () => ctrl.abort();
  }, [submitted, listsFile]);

  // Search on submit only. A new search aborts the one in flight.
  useEffect(() => {
    if (!submitted) return;
    ctrlRef.current?.abort();
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    const url = searchUrl(submitted.mode, submitted.q);
    if (!url) return;
    setResults({ status: 'loading', data: [] });
    setAuthors([]);
    getJson(url, TTL.search, parseSearchResponse, ctrl.signal)
      .then((data) => setResults({ status: 'done', data }))
      .catch((e: unknown) => {
        if (!isAbort(e)) setResults({ status: 'error', data: [], error: errorMessage(e) });
      });
    const aUrl = submitted.mode === 'author' ? authorSearchUrl(submitted.q) : null;
    if (aUrl) {
      getJson(aUrl, TTL.search, parseAuthorSearch, ctrl.signal)
        .then(setAuthors)
        .catch(() => setAuthors([]));
    }
    return () => ctrl.abort();
  }, [submitted]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    setSubmitted(q ? { q, mode: view.mode } : null);
  };

  const visible = applyDiscoverView(results.data, view, onList);
  const activeFilters = (view.hideOnList ? 1 : 0) + (view.format !== 'any' ? 1 : 0);

  return (
    <section className="view" aria-labelledby="discover-title">
      <h2 id="discover-title" className="sr-only">
        Discover
      </h2>
      <form className="search-row" role="search" onSubmit={submit}>
        <div className="search-box">
          <Search size={17} className="search-icon" aria-hidden="true" />
          <input
            type="search"
            className="search-input"
            placeholder={view.mode === 'author' ? 'Search authors' : view.mode === 'title' ? 'Search titles' : 'Search books or ISBN'}
            aria-label="Search Open Library"
            enterKeyHint="search"
            value={input}
            maxLength={200}
            onChange={(e) => setInput(e.target.value)}
          />
          {input && (
            <button
              type="button"
              className="search-clear"
              aria-label="Clear search"
              onClick={() => {
                setInput('');
                setSubmitted(null);
                ctrlRef.current?.abort();
                setResults({ status: 'idle', data: [] });
              }}
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </form>
      <ChipGroup
        label="Search in"
        options={SEARCH_MODES}
        value={view.mode}
        onChange={(mode) => {
          setView({ ...view, mode });
          if (submitted) setSubmitted({ q: submitted.q, mode });
        }}
      />

      {!submitted ? (
        <>
          <div className="section-heading">
            <h3>Popular on Open Library</h3>
          </div>
          {listsFile === undefined || (!fileBooks && popular.status === 'loading' && popular.data.length === 0) || (!fileBooks && popular.status === 'idle') ? (
            <div className="panel empty-panel">Loading…</div>
          ) : !fileBooks && popular.status === 'error' ? (
            <div className="panel empty-panel">{popular.error}</div>
          ) : (
            <div className="book-grid" role="list" aria-label="Popular books">
              {(fileBooks ?? popular.data).map((b) => (
                <BookCard key={b.key} book={b} saved={byKey.get(b.key)} onOpen={onOpen} onQuickAdd={onQuickAdd} />
              ))}
            </div>
          )}
          <button type="button" className="text-btn manual-link" onClick={() => onManualAdd('')}>
            <Plus size={14} aria-hidden="true" /> Add a book yourself
          </button>
        </>
      ) : (
        <>
          {authors.length > 0 && (
            <div className="panel compact-panel">
              <div className="detail-section-label">Authors</div>
              <div className="author-hits">
                {authors.slice(0, 5).map((a) => (
                  <div key={a.key} className="author-hit">
                    <span className="author-hit-text">
                      <span className="book-row-title">{a.name}</span>
                      <span className="muted tiny one-line">
                        {[a.birthDate ? `b. ${a.birthDate}` : null, a.workCount !== null ? `${a.workCount} works` : null, a.topWork].filter(Boolean).join(' • ')}
                      </span>
                    </span>
                    <button type="button" className={`secondary-btn follow-btn ${followed.has(a.key) ? 'on' : ''}`} aria-pressed={followed.has(a.key)} onClick={() => onToggleFollow(a)}>
                      {followed.has(a.key) ? <UserCheck size={15} aria-hidden="true" /> : <UserPlus size={15} aria-hidden="true" />}
                      {followed.has(a.key) ? 'Following' : 'Follow'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
          <ViewControls
            sort={<SortSelect options={DISCOVER_SORTS} value={view.sort} onChange={(raw) => setView({ ...view, sort: parseSort(DISCOVER_SORTS, raw, DEFAULT_VIEW.discover.sort) })} />}
            activeCount={activeFilters}
            filters={
              <>
                <ChipGroup label="Format" options={FORMAT_FILTERS} value={view.format} onChange={(format) => setView({ ...view, format })} />
                <Toggle label="Hide books on my Readlist" checked={view.hideOnList} onChange={(hideOnList) => setView({ ...view, hideOnList })} />
              </>
            }
          />
          {results.status === 'loading' ? (
            <div className="panel empty-panel">Searching…</div>
          ) : results.status === 'error' ? (
            <div className="panel empty-panel">{results.error}</div>
          ) : visible.length === 0 ? (
            <div className="panel empty-panel">
              {results.data.length === 0 ? 'No books found.' : 'No books match these filters.'}
              <button type="button" className="text-btn" onClick={() => onManualAdd(submitted.q)}>
                <Plus size={14} aria-hidden="true" /> Add a book yourself
              </button>
            </div>
          ) : (
            <>
              <div className="book-list" role="list" aria-label="Search results">
                {visible.map((b) => (
                  <BookRow key={b.key} book={b} saved={byKey.get(b.key)} onOpen={onOpen} />
                ))}
              </div>
              <button type="button" className="text-btn manual-link" onClick={() => onManualAdd(submitted.q)}>
                <Plus size={14} aria-hidden="true" /> Not here? Add a book yourself
              </button>
            </>
          )}
        </>
      )}
    </section>
  );
}

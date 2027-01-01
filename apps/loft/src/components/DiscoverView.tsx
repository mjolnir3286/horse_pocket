import { useEffect, useMemo, useRef, useState, type HTMLAttributes } from 'react';
import { Search, TrendingUp, UserCheck, UserPlus } from 'lucide-react';
import { FilterChips, SortSelect, applyListQuery } from '@hp/shared';
import type { Book, FollowedAuthor, LibraryItem } from '../lib/books';
import { TTL, errorMessage, getJson, isAbort } from '../lib/client';
import { authorSearchUrl, parseAuthorSearch, parseSearchResponse, parseTrendingResponse, searchUrl, trendingUrl, type AuthorHit } from '../lib/openLibrary';
import { freshBooks, popularFromFile, type LoftListsFile } from '../lib/prebuilt';
import { DISCOVER_SORTS, SEARCH_MODES, discoverQuery, type LoftView } from '../lib/views';
import { BookCard, BookRow, type BookItemProps } from './BookItems';
import { HideFinishedToggle } from './Markers';

interface Props extends BookItemProps {
  view: LoftView['discover'];
  setView: (v: LoftView['discover']) => void;
  hideFinished: boolean;
  onHideFinishedChange: (hide: boolean) => void;
  /** The search submitted from the header field, or null for the Discover home. */
  submitted: { q: string; nonce: number } | null;
  onSearchingChange: (busy: boolean) => void;
  /** Undefined while the daily file is loading. Null when it is missing or unreadable. */
  listsFile: LoftListsFile | null | undefined;
  library: readonly LibraryItem[];
  follows: readonly FollowedAuthor[];
  onOpen: (b: Book) => void;
  onToggleFollow: (a: { key: string; name: string }) => void;
  /** Tap-and-hold multi-select props for a book (Popular row and search results). */
  selectProps: (b: Book) => HTMLAttributes<HTMLDivElement>;
}

type Load<T> = { status: 'idle' | 'loading' | 'done' | 'error'; data: T; error?: string };

/**
 * Discover, like Couch's: the header field searches Open Library when submitted, the chips choose where
 * to look (instead of Couch's Shows / Movies), and the Finished eye hides finished books. With no search,
 * the weekly Popular row shows.
 */
export function DiscoverView({
  view,
  setView,
  hideFinished,
  onHideFinishedChange,
  submitted,
  onSearchingChange,
  listsFile,
  library,
  follows,
  onOpen,
  onToggleFollow,
  selectProps,
  ...markers
}: Props) {
  const [results, setResults] = useState<Load<Book[]>>({ status: 'idle', data: [] });
  const [authors, setAuthors] = useState<AuthorHit[]>([]);
  const [popular, setPopular] = useState<Load<Book[]>>({ status: 'idle', data: [] });
  const ctrlRef = useRef<AbortController | null>(null);

  const finished = useMemo(() => new Set(library.filter((b) => b.finished).map((b) => b.key)), [library]);
  const followed = useMemo(() => new Set(follows.map((f) => f.key)), [follows]);

  // Popular row: the weekly list from the daily file, or one live read when that file is missing or stale.
  const fileBooks = listsFile && popularFromFile(listsFile) === 'file' ? freshBooks(listsFile.popular) : null;
  useEffect(() => {
    if (submitted || listsFile === undefined) return;
    const fromFile = listsFile && popularFromFile(listsFile) === 'file' ? freshBooks(listsFile.popular) : null;
    if (fromFile) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- preserves existing state synchronization and its timing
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

  // Search on submit only, and again when the chips change where to look. A new search aborts the one in flight.
  useEffect(() => {
    ctrlRef.current?.abort();
    if (!submitted) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- preserves existing state synchronization and its timing
      setResults({ status: 'idle', data: [] });
      setAuthors([]);
      onSearchingChange(false);
      return;
    }
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    const url = searchUrl(view.mode, submitted.q);
    if (!url) return;
    setResults({ status: 'loading', data: [] });
    setAuthors([]);
    onSearchingChange(true);
    getJson(url, TTL.search, parseSearchResponse, ctrl.signal)
      .then((data) => setResults({ status: 'done', data }))
      .catch((e: unknown) => {
        if (!isAbort(e)) setResults({ status: 'error', data: [], error: errorMessage(e) });
      })
      .finally(() => {
        if (!ctrl.signal.aborted) onSearchingChange(false);
      });
    const aUrl = view.mode === 'author' ? authorSearchUrl(submitted.q) : null;
    if (aUrl) {
      getJson(aUrl, TTL.search, parseAuthorSearch, ctrl.signal)
        .then(setAuthors)
        .catch(() => setAuthors([]));
    }
    return () => {
      ctrl.abort();
      onSearchingChange(false);
    };
  }, [submitted, view.mode, onSearchingChange]);

  const visible = useMemo(() => applyListQuery(results.data, discoverQuery(view, hideFinished, finished)), [results.data, view, hideFinished, finished]);
  const popularBooks = useMemo(
    () => applyListQuery(fileBooks ?? popular.data, discoverQuery({ ...view, sort: 'relevance' }, hideFinished, finished)),
    [fileBooks, popular.data, view, hideFinished, finished]
  );

  return (
    <section className="view" aria-labelledby="discover-title">
      <h2 id="discover-title" className="sr-only">
        Discover
      </h2>
      <div className="discover-controls">
        <FilterChips label="Search in" options={SEARCH_MODES} value={view.mode} onChange={(mode) => setView({ ...view, mode })} />
        <HideFinishedToggle hidden={hideFinished} onChange={onHideFinishedChange} />
      </div>

      {!submitted ? (
        <>
          <div className="section-heading">
            <h3 className="row-heading">
              <TrendingUp size={16} aria-hidden="true" /> Popular this week
            </h3>
          </div>
          {listsFile === undefined || (!fileBooks && (popular.status === 'loading' || popular.status === 'idle')) ? (
            <div className="panel empty-panel">Loading…</div>
          ) : !fileBooks && popular.status === 'error' ? (
            <div className="panel empty-panel">{popular.error}</div>
          ) : popularBooks.length === 0 ? (
            <div className="panel empty-panel">
              You’ve finished everything here.
              <button type="button" className="text-btn" onClick={() => onHideFinishedChange(false)}>
                Show finished
              </button>
            </div>
          ) : (
            <div className="book-grid" role="list" aria-label="Popular books this week">
              {popularBooks.map((b) => (
                <BookCard key={b.key} book={b} onOpen={onOpen} selectProps={selectProps(b)} {...markers} />
              ))}
            </div>
          )}
          <p className="discover-hint">
            <Search size={14} aria-hidden="true" />
            <span>Search from the field above by title, author, or ISBN.</span>
          </p>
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
                    <button
                      type="button"
                      className={`secondary-btn follow-btn ${followed.has(a.key) ? 'on' : ''}`}
                      aria-pressed={followed.has(a.key)}
                      aria-label={followed.has(a.key) ? `Unfollow ${a.name}` : `Follow ${a.name}`}
                      onClick={() => onToggleFollow(a)}
                    >
                      {followed.has(a.key) ? <UserCheck size={15} aria-hidden="true" /> : <UserPlus size={15} aria-hidden="true" />}
                      {followed.has(a.key) ? 'Following' : 'Follow'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="section-heading results-heading">
            <h3>Books</h3>
            <div className="results-heading-right">
              <span className="section-meta">{results.status === 'loading' ? 'Searching…' : `${visible.length} results`}</span>
              <SortSelect options={DISCOVER_SORTS} value={view.sort} onChange={(sort) => setView({ ...view, sort })} />
            </div>
          </div>
          {results.status === 'loading' ? (
            <div className="panel empty-panel">Searching…</div>
          ) : results.status === 'error' ? (
            <div className="panel empty-panel">{results.error}</div>
          ) : visible.length === 0 ? (
            results.data.length === 0 ? (
              <div className="panel empty-panel">No matches. Check the spelling or try another title, author, or ISBN.</div>
            ) : (
              <div className="panel empty-panel">
                Every match is a book you’ve finished.
                <button type="button" className="text-btn" onClick={() => onHideFinishedChange(false)}>
                  Show finished
                </button>
              </div>
            )
          ) : (
            <div className="book-list" role="list" aria-label="Search results">
              {visible.map((b) => (
                <BookRow key={b.key} book={b} onOpen={onOpen} selectProps={selectProps(b)} {...markers} />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

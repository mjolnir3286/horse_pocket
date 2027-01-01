import { useEffect, useMemo, useRef, useState } from 'react';
import { UserCheck, UserMinus, UserPlus } from 'lucide-react';
import { EmptyMatches, ListControls, ModalSheet, SortSelect, applyListQuery } from '@hp/shared';
import type { Book, FollowedAuthor, LibraryItem } from '../lib/books';
import { authorBooks } from '../lib/authorBooks';
import { TTL, errorMessage, getJson, isAbort } from '../lib/client';
import { authorSearchUrl, authorsWorksUrl, parseAuthorSearch, parseSearchResponse, type AuthorHit } from '../lib/openLibrary';
import { AUTHOR_SORTS, authorRowText, buildAuthorRows, sortAuthorRows, type LoftView } from '../lib/views';
import { Cover } from './Cover';
import { BookActionsMenu, type BookListActions } from './BookActionsMenu';

/** An online author search from the header, with a nonce so the same text can be searched again. */
export interface AuthorSearch {
  q: string;
  nonce: number;
}

interface Props {
  view: LoftView['authors'];
  setView: (v: LoftView['authors']) => void;
  /** Header search text. With Followed only on, it filters followed authors by name as you type. */
  query: string;
  /** Followed only toggle: on filters followed authors, off searches all authors online. */
  followedOnly: boolean;
  onFollowedOnlyChange: (on: boolean) => void;
  /** Last online author search submitted from the header (Followed only off). */
  authorSearch: AuthorSearch | null;
  onSearchingChange: (busy: boolean) => void;
  follows: readonly FollowedAuthor[];
  library: readonly LibraryItem[];
  latest: { status: 'idle' | 'loading' | 'done' | 'error'; map: ReadonlyMap<string, Book>; error?: unknown };
  /** The followed authors' works already loaded for the Authors tab and alerts. */
  followedWorks: readonly Book[];
  onLoad: () => void;
  onOpen: (b: Book) => void;
  onMarkSeen: (authorKey: string, workKey: string) => void;
  onToggleFollow: (author: { key: string; name: string }) => void;
  /** The ⋮ menu on the books in an author's sheet (#444). */
  byKey: ReadonlyMap<string, LibraryItem>;
  actions: BookListActions;
  onToggleFinished: (b: Book) => void;
  onUnfollow: (authorKey: string) => void;
}

type Hits = { status: 'idle' | 'loading' | 'done' | 'error'; data: AuthorHit[]; error?: string };

export function AuthorsView({
  view,
  setView,
  query,
  followedOnly,
  onFollowedOnlyChange,
  authorSearch,
  onSearchingChange,
  follows,
  library,
  latest,
  followedWorks,
  onLoad,
  onOpen,
  onMarkSeen,
  onToggleFollow,
  byKey,
  actions,
  onToggleFinished,
  onUnfollow,
}: Props) {
  const [sheetAuthor, setSheetAuthor] = useState<FollowedAuthor | null>(null);
  const [hits, setHits] = useState<Hits>({ status: 'idle', data: [] });
  // A load that failed is tried again the next time the Authors tab is opened, not again while it stays open.
  const latestStatus = useRef(latest.status);
  // eslint-disable-next-line react-hooks/refs -- keeps the ref current for callbacks that need the latest value
  latestStatus.current = latest.status;
  useEffect(() => {
    if ((latestStatus.current === 'idle' || latestStatus.current === 'error') && follows.length > 0) onLoad();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const year = new Date().getFullYear();
  const rows = useMemo(() => sortAuthorRows(buildAuthorRows(follows, latest.map, library, year), view.sort), [follows, latest.map, library, year, view.sort]);
  const shown = useMemo(() => applyListQuery(rows, { query: followedOnly ? query : '', textOf: authorRowText }), [rows, query, followedOnly]);
  const newCount = rows.filter((r) => r.isNew).length;
  const followed = useMemo(() => new Set(follows.map((f) => f.key)), [follows]);

  // Online author search (Followed only off), through the same paced, cached client as Discover.
  useEffect(() => {
    if (followedOnly || !authorSearch) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- preserves existing state synchronization and its timing
      setHits({ status: 'idle', data: [] });
      onSearchingChange(false);
      return;
    }
    const url = authorSearchUrl(authorSearch.q, 20);
    if (!url) return;
    const ctrl = new AbortController();
    setHits({ status: 'loading', data: [] });
    onSearchingChange(true);
    getJson(url, TTL.search, parseAuthorSearch, ctrl.signal)
      .then((data) => setHits({ status: 'done', data }))
      .catch((e: unknown) => {
        if (!isAbort(e)) setHits({ status: 'error', data: [], error: errorMessage(e) });
      })
      .finally(() => {
        if (!ctrl.signal.aborted) onSearchingChange(false);
      });
    return () => {
      ctrl.abort();
      onSearchingChange(false);
    };
  }, [followedOnly, authorSearch, onSearchingChange]);

  const toggleLabel = followedOnly ? 'Followed authors only: on. Tap to search all authors' : 'Followed authors only: off. Tap to show followed authors';
  const toggle = (
    <button
      type="button"
      className={`control-btn followed-only-toggle ${followedOnly ? 'active' : ''}`}
      aria-label={toggleLabel}
      aria-pressed={followedOnly}
      title={toggleLabel}
      onClick={() => onFollowedOnlyChange(!followedOnly)}
    >
      <UserCheck size={15} aria-hidden="true" />
      <span className="control-btn-label">Followed only</span>
    </button>
  );


  return (
    <section className="view" aria-labelledby="authors-title">
      {!followedOnly ? (
        <>
          <div className="section-heading">
            <h2 id="authors-title">All authors</h2>
            {toggle}
          </div>
          {!authorSearch ? (
            <div className="panel empty-panel">Search all authors from the field above.</div>
          ) : hits.status === 'loading' ? (
            <div className="panel empty-panel">Searching…</div>
          ) : hits.status === 'error' ? (
            <div className="panel empty-panel">{hits.error}</div>
          ) : hits.data.length === 0 ? (
            <div className="panel empty-panel">No authors found. Check the spelling or try another name.</div>
          ) : (
            <div className="panel compact-panel">
              <div className="author-hits" role="list" aria-label="Author search results">
                {hits.data.map((a) => {
                  const on = followed.has(a.key);
                  return (
                    <div key={a.key} className="author-hit" role="listitem">
                      <span className="author-hit-text">
                        <span className="book-row-title">{a.name}</span>
                        <span className="muted tiny one-line">
                          {[a.birthDate ? `b. ${a.birthDate}` : null, a.workCount !== null ? `${a.workCount} works` : null, a.topWork].filter(Boolean).join(' • ')}
                        </span>
                      </span>
                      <button
                        type="button"
                        className={`secondary-btn follow-btn ${on ? 'on' : ''}`}
                        aria-pressed={on}
                        aria-label={on ? `Unfollow ${a.name}` : `Follow ${a.name}`}
                        onClick={() => onToggleFollow(a)}
                      >
                        {on ? <UserCheck size={15} aria-hidden="true" /> : <UserPlus size={15} aria-hidden="true" />}
                        {on ? 'Following' : 'Follow'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="section-heading">
            <h2 id="authors-title">Followed authors</h2>
            <span className="authors-heading-right">
              <span className="section-meta">{newCount > 0 ? `${newCount} with a new release` : `${follows.length} followed`}</span>
              {follows.length === 0 && toggle}
            </span>
          </div>
          {follows.length === 0 ? (
            <div className="panel empty-panel">No authors yet. Open a book and tap the follow icon next to the author’s name, or turn off Followed only to search all authors.</div>
          ) : (
            <>
              <ListControls sort={<SortSelect options={AUTHOR_SORTS} value={view.sort} onChange={(sort) => setView({ sort })} />} extra={toggle} />
              {latest.status === 'error' && !isAbort(latest.error) && <p className="muted small">{errorMessage(latest.error)}</p>}
              {shown.length === 0 && <EmptyMatches listName="followed authors" />}
              <div className="book-list" role="list" aria-label="Followed authors">
                {shown.map(({ follow, latest: book, isNew, onListCount }) => (
                  <div key={follow.key} className="book-row" role="listitem">
                    <button
                      type="button"
                      className="book-row-main"
                      onClick={() => {
                        if (isNew && book) onMarkSeen(follow.key, book.key);
                        setSheetAuthor(follow);
                      }}
                    >
                      <Cover coverId={book?.coverId ?? null} title={follow.name} size="S" className="thumb" />
                      <span className="book-row-text">
                        <span className="book-row-title">
                          {follow.name} {isNew && <span className="new-badge">New</span>}
                        </span>
                        <span className="muted small one-line">
                          {latest.status === 'loading' && !book ? 'Checking…' : book ? `Latest: ${book.title}${book.year ? ` (${book.year})` : ''}` : 'No dated works found'}
                        </span>
                        {onListCount > 0 && <span className="muted tiny">{onListCount} on your Readlist</span>}
                      </span>
                    </button>
                    <button type="button" className="round-btn" aria-label={`Unfollow ${follow.name}`} title="Unfollow" onClick={() => onUnfollow(follow.key)}>
                      <UserMinus size={15} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
              <p className="fineprint">Open Library usually lists only a year, so new releases are found by year and can be late or noisy.</p>
            </>
          )}
        </>
      )}
      {sheetAuthor && (
        <AuthorBooksSheet
          author={sheetAuthor}
          followedWorks={followedWorks}
          worksLoaded={latest.status === 'done'}
          year={year}
          onOpen={(b) => {
            setSheetAuthor(null);
            onOpen(b);
          }}
          onClose={() => setSheetAuthor(null)}
          byKey={byKey}
          actions={actions}
          onToggleFinished={onToggleFinished}
        />
      )}
    </section>
  );
}

/**
 * A followed author's books: upcoming ones when there are any, otherwise their latest. Uses the works
 * already loaded for followed authors; when those aren't loaded, it asks for this one author's works
 * (cached like the other lookups).
 */
function AuthorBooksSheet({
  author,
  followedWorks,
  worksLoaded,
  year,
  onOpen,
  onClose,
  byKey,
  actions,
  onToggleFinished,
}: {
  author: FollowedAuthor;
  followedWorks: readonly Book[];
  worksLoaded: boolean;
  year: number;
  onOpen: (b: Book) => void;
  onClose: () => void;
  byKey: ReadonlyMap<string, LibraryItem>;
  actions: BookListActions;
  onToggleFinished: (b: Book) => void;
}) {
  const [own, setOwn] = useState<{ status: 'idle' | 'loading' | 'done' | 'error'; data: Book[]; error?: string }>({ status: 'idle', data: [] });
  useEffect(() => {
    if (worksLoaded) return;
    const url = authorsWorksUrl([author.key], year);
    if (!url) return;
    const ctrl = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preserves existing state synchronization and its timing
    setOwn({ status: 'loading', data: [] });
    getJson(url, TTL.upcoming, parseSearchResponse, ctrl.signal)
      .then((data) => setOwn({ status: 'done', data }))
      .catch((e: unknown) => {
        if (!isAbort(e)) setOwn({ status: 'error', data: [], error: errorMessage(e) });
      });
    return () => ctrl.abort();
  }, [author.key, worksLoaded, year]);

  const picked = useMemo(() => authorBooks(worksLoaded ? followedWorks : own.data, author.key, year), [worksLoaded, followedWorks, own.data, author.key, year]);
  const loading = !worksLoaded && (own.status === 'loading' || own.status === 'idle');

  return (
    <ModalSheet open onClose={onClose} kicker="Author" title={author.name} closeLabel="Close author" className="author-books" dismissStyle="x">
      {loading ? (
        <div className="panel empty-panel">Loading…</div>
      ) : !worksLoaded && own.status === 'error' ? (
        <div className="panel empty-panel">{own.error}</div>
      ) : picked.books.length === 0 ? (
        <div className="panel empty-panel">No dated books found for {author.name}.</div>
      ) : (
        <>
          <div className="detail-section-label">
            {picked.kind === 'upcoming' ? 'Upcoming' : 'Latest'}
          </div>
          <div className="book-list" role="list" aria-label={`${picked.kind === 'upcoming' ? 'Upcoming' : 'Latest'} books by ${author.name}`}>
            {picked.books.map((b) => (
              <div key={b.key} className="book-row" role="listitem">
                <button type="button" className="book-row-main" onClick={() => onOpen(b)}>
                  <Cover coverId={b.coverId} title={b.title} size="S" className="thumb" />
                  <span className="book-row-text">
                    <span className="book-row-title">
                      {b.title}
                      {b.year ? <span className="muted"> ({b.year})</span> : null}
                    </span>
                    {b.series && <span className="muted small one-line">Series: {b.series}</span>}
                  </span>
                </button>
                <BookActionsMenu book={b} saved={byKey.get(b.key)} actions={actions} onToggleFinished={onToggleFinished} />
              </div>
            ))}
          </div>
        </>
      )}
    </ModalSheet>
  );
}

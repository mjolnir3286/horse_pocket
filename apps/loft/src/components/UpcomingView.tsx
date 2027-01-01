import { useEffect, useRef, useMemo } from 'react';
import { EmptyMatches, FilterChips, ListControls, SortSelect, applyListQuery } from '@hp/shared';
import type { Book, FollowedAuthor, LibraryItem } from '../lib/books';
import { errorMessage } from '../lib/client';
import { UPCOMING_FILTERS, UPCOMING_SORTS, upcomingQuery, type LoftView } from '../lib/views';
import { BookCard, type BookItemProps } from './BookItems';
import { HideFinishedToggle, ReadlistOnlyToggle } from './Markers';

type Load = { status: 'idle' | 'loading' | 'done' | 'error'; data: Book[]; error?: unknown };

interface Props extends BookItemProps {
  view: LoftView['upcoming'];
  setView: (v: LoftView['upcoming']) => void;
  hideFinished: boolean;
  onHideFinishedChange: (hide: boolean) => void;
  /** Header search text. Filters the loaded list on the device as you type. */
  query: string;
  library: readonly LibraryItem[];
  follows: readonly FollowedAuthor[];
  recent: Load;
  followedWorks: Load;
  /** When the daily lists file was generated, for the "Updated <date>" line. */
  generatedAt: string | null;
  /** False until the daily lists file has loaded or failed, so Upcoming does not call Open Library early. */
  listsReady: boolean;
  onLoadRecent: () => void;
  onLoadFollowed: () => void;
  onOpen: (b: Book) => void;
}

/** Upcoming, like Couch's: chips, sort, the Finished eye, and Readlist only above a list of new books. */
export function UpcomingView({
  view,
  setView,
  hideFinished,
  onHideFinishedChange,
  query,
  library,
  follows,
  recent,
  followedWorks,
  generatedAt,
  listsReady,
  onLoadRecent,
  onLoadFollowed,
  onOpen,
  ...markers
}: Props) {
  const followedMode = view.filter === 'followed';
  const source = followedMode ? followedWorks : recent;
  // A load that failed is tried again the next time this list is opened (the tab or the filter is entered), but not
  // again and again while it stays open, so a failing request can't loop.
  const followedStatus = useRef(followedWorks.status);
  // eslint-disable-next-line react-hooks/refs -- keeps the ref current for callbacks that need the latest value
  followedStatus.current = followedWorks.status;
  useEffect(() => {
    if (followedMode && (followedStatus.current === 'idle' || followedStatus.current === 'error') && follows.length > 0) onLoadFollowed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [followedMode]);
  useEffect(() => {
    if (!followedMode && listsReady && recent.status === 'idle') onLoadRecent();
  }, [followedMode, recent.status, listsReady, onLoadRecent]);

  const year = new Date().getFullYear();
  const sets = useMemo(
    () => ({
      followed: new Set(follows.map((f) => f.key)),
      onList: new Set(library.map((b) => b.key)),
      finished: new Set(library.filter((b) => b.finished).map((b) => b.key)),
    }),
    [follows, library]
  );
  // Followed-authors mode shows only recent work (last year onward), like the Authors badge.
  const pool = useMemo(() => (followedMode ? source.data.filter((b) => b.year !== null && b.year >= year - 1) : source.data), [followedMode, source.data, year]);
  const visible = useMemo(() => applyListQuery(pool, upcomingQuery(view, hideFinished, sets, query, year)), [pool, view, hideFinished, sets, query, year]);

  return (
    <section className="view" aria-labelledby="upcoming-title">
      <div className="section-heading">
        <h2 id="upcoming-title">{followedMode ? 'New from authors you follow' : 'Recent and newly listed books'}</h2>
      </div>
      <ListControls
        filters={<FilterChips label="Filter Upcoming" options={UPCOMING_FILTERS} value={view.filter} onChange={(filter) => setView({ ...view, filter })} />}
        sort={<SortSelect options={UPCOMING_SORTS} value={view.sort} onChange={(sort) => setView({ ...view, sort })} />}
        extra={
          <>
            <HideFinishedToggle hidden={hideFinished} onChange={onHideFinishedChange} />
            <ReadlistOnlyToggle on={view.readlistOnly} onChange={(readlistOnly) => setView({ ...view, readlistOnly })} />
          </>
        }
      />
      <div className="section-meta">
        {source.status === 'done' && generatedAt
          ? `Updated ${new Date(generatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`
          : '\u00a0'}
      </div>
      {followedMode && follows.length === 0 ? (
        <div className="panel empty-panel">You don’t follow any authors yet. Tap the follow icon next to an author’s name on a book.</div>
      ) : source.status === 'loading' || source.status === 'idle' ? (
        <div className="panel empty-panel">Loading…</div>
      ) : source.status === 'error' ? (
        <div className="panel empty-panel">{errorMessage(source.error)}</div>
      ) : visible.length === 0 ? (
        query.trim() ? (
          <EmptyMatches listName="Upcoming list" />
        ) : (
          <div className="panel empty-panel">
            {view.filter === 'series' ? 'No series books here. Open Library often has no series data.' : 'Nothing matches these filters right now.'}
            {(view.readlistOnly || view.filter !== 'all') && (
              <button type="button" className="text-btn" onClick={() => setView({ ...view, filter: 'all', readlistOnly: false })}>
                Show all
              </button>
            )}
          </div>
        )
      ) : (
        <div className="book-grid" role="list" aria-label="Upcoming books">
          {visible.map((b) => (
            <BookCard key={b.key} book={b} onOpen={onOpen} {...markers} />
          ))}
        </div>
      )}
      <p className="fineprint">
        Open Library has no release calendar. Dates are usually a year, the catalog is volunteer-edited, and new editions or translations can look like new books.
      </p>
    </section>
  );
}

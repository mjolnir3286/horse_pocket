import { useEffect, useMemo } from 'react';
import type { Book, FollowedAuthor, LibraryItem } from '../lib/books';
import { errorMessage } from '../lib/client';
import { DEFAULT_VIEW, UPCOMING_SORTS, applyUpcomingView, parseSort, type LoftView } from '../lib/views';
import { BookCard } from './BookItems';
import { SortSelect, Toggle, ViewControls } from './ViewControls';

type Load = { status: 'idle' | 'loading' | 'done' | 'error'; data: Book[]; error?: unknown };

interface Props {
  view: LoftView['upcoming'];
  setView: (v: LoftView['upcoming']) => void;
  library: readonly LibraryItem[];
  follows: readonly FollowedAuthor[];
  recent: Load;
  followedWorks: Load;
  /** False until the daily lists file has loaded or failed, so Upcoming does not call Open Library early. */
  listsReady: boolean;
  onLoadRecent: () => void;
  onLoadFollowed: () => void;
  onOpen: (b: Book) => void;
  onQuickAdd: (b: Book) => void;
}

export function UpcomingView({ view, setView, library, follows, recent, followedWorks, listsReady, onLoadRecent, onLoadFollowed, onOpen, onQuickAdd }: Props) {
  const source = view.followedOnly ? followedWorks : recent;
  useEffect(() => {
    if (view.followedOnly) {
      if (followedWorks.status === 'idle' && follows.length > 0) onLoadFollowed();
    } else if (listsReady && recent.status === 'idle') onLoadRecent();
  }, [view.followedOnly, followedWorks.status, recent.status, follows.length, listsReady, onLoadFollowed, onLoadRecent]);

  const year = new Date().getFullYear();
  const byKey = useMemo(() => new Map(library.map((b) => [b.key, b])), [library]);
  const followed = useMemo(() => new Set(follows.map((f) => f.key)), [follows]);
  // Followed-authors mode shows only recent work (last year onward), like the Authors badge.
  const pool = view.followedOnly ? source.data.filter((b) => b.year !== null && b.year >= year - 1) : source.data;
  const visible = applyUpcomingView(pool, view, followed, new Set(byKey.keys()), year);
  const activeFilters = (view.seriesOnly ? 1 : 0) + (view.hideOnList ? 1 : 0);

  return (
    <section className="view" aria-labelledby="upcoming-title">
      <div className="section-heading">
        <h2 id="upcoming-title">{view.followedOnly ? 'New from authors you follow' : 'Recent and newly listed books'}</h2>
      </div>
      <ViewControls
        leading={<Toggle label="Followed authors only" checked={view.followedOnly} onChange={(followedOnly) => setView({ ...view, followedOnly })} />}
        sort={<SortSelect options={UPCOMING_SORTS} value={view.sort} onChange={(raw) => setView({ ...view, sort: parseSort(UPCOMING_SORTS, raw, DEFAULT_VIEW.upcoming.sort) })} />}
        activeCount={activeFilters}
        filters={
          <>
            <Toggle label="Series only" checked={view.seriesOnly} onChange={(seriesOnly) => setView({ ...view, seriesOnly })} />
            <Toggle label="Hide books on my Readlist" checked={view.hideOnList} onChange={(hideOnList) => setView({ ...view, hideOnList })} />
          </>
        }
      />
      {view.followedOnly && follows.length === 0 ? (
        <div className="panel empty-panel">You don't follow any authors yet. Follow one from a book's details or the Discover tab.</div>
      ) : source.status === 'loading' || source.status === 'idle' ? (
        <div className="panel empty-panel">Loading…</div>
      ) : source.status === 'error' ? (
        <div className="panel empty-panel">{errorMessage(source.error)}</div>
      ) : visible.length === 0 ? (
        <div className="panel empty-panel">{view.seriesOnly ? 'No series books here. Open Library often has no series data.' : 'Nothing new here right now.'}</div>
      ) : (
        <div className="book-grid" role="list" aria-label="Upcoming books">
          {visible.map((b) => (
            <BookCard key={b.key} book={b} saved={byKey.get(b.key)} onOpen={onOpen} onQuickAdd={onQuickAdd} />
          ))}
        </div>
      )}
      <p className="fineprint">
        Open Library has no release calendar. Dates are usually a year, the catalog is volunteer-edited, and new editions or translations can look like new books.
      </p>
    </section>
  );
}

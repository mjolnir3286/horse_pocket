import { useEffect, useMemo, useRef, useState } from 'react';
import { UserMinus } from 'lucide-react';
import { EmptyMatches, ListControls, SortSelect, applyListQuery } from '@hp/shared';
import type { Book, FollowedAuthor, LibraryItem } from '../lib/books';
import { errorMessage, isAbort } from '../lib/client';
import { AUTHOR_SORTS, authorRowText, buildAuthorRows, sortAuthorRows, type LoftView } from '../lib/views';
import { Cover } from './Cover';

interface Props {
  view: LoftView['authors'];
  setView: (v: LoftView['authors']) => void;
  /** Header search text. Filters followed authors by name on the device as you type. */
  query: string;
  follows: readonly FollowedAuthor[];
  library: readonly LibraryItem[];
  latest: { status: 'idle' | 'loading' | 'done' | 'error'; map: ReadonlyMap<string, Book>; error?: unknown };
  onLoad: () => void;
  onOpen: (b: Book) => void;
  onMarkSeen: (authorKey: string, workKey: string) => void;
  onUnfollow: (authorKey: string) => void;
}

export function AuthorsView({ view, setView, query, follows, library, latest, onLoad, onOpen, onMarkSeen, onUnfollow }: Props) {
  const [confirm, setConfirm] = useState<string | null>(null);
  // A load that failed is tried again the next time the Authors tab is opened, not again while it stays open.
  const latestStatus = useRef(latest.status);
  latestStatus.current = latest.status;
  useEffect(() => {
    if ((latestStatus.current === 'idle' || latestStatus.current === 'error') && follows.length > 0) onLoad();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const year = new Date().getFullYear();
  const rows = useMemo(() => sortAuthorRows(buildAuthorRows(follows, latest.map, library, year), view.sort), [follows, latest.map, library, year, view.sort]);
  const shown = useMemo(() => applyListQuery(rows, { query, textOf: authorRowText }), [rows, query]);
  const newCount = rows.filter((r) => r.isNew).length;

  return (
    <section className="view" aria-labelledby="authors-title">
      <div className="section-heading">
        <h2 id="authors-title">Followed authors</h2>
        <span className="section-meta">{newCount > 0 ? `${newCount} with a new release` : `${follows.length} followed`}</span>
      </div>
      {follows.length === 0 ? (
        <div className="panel empty-panel">No authors yet. Open a book and tap the follow icon next to the author’s name, or search by Author on Discover.</div>
      ) : (
        <>
          <ListControls sort={<SortSelect options={AUTHOR_SORTS} value={view.sort} onChange={(sort) => setView({ sort })} />} />
          {latest.status === 'error' && !isAbort(latest.error) && <p className="muted small">{errorMessage(latest.error)}</p>}
          {shown.length === 0 && <EmptyMatches listName="followed authors" />}
          <div className="book-list" role="list" aria-label="Followed authors">
            {shown.map(({ follow, latest: book, isNew, onListCount }) => (
              <div key={follow.key} className="book-row" role="listitem">
                <button
                  type="button"
                  className="book-row-main"
                  disabled={!book}
                  onClick={() => {
                    if (!book) return;
                    if (isNew) onMarkSeen(follow.key, book.key);
                    onOpen(book);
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
                {confirm === follow.key ? (
                  <span className="confirm-inline">
                    <button type="button" className="text-btn danger-text" onClick={() => onUnfollow(follow.key)}>
                      Unfollow
                    </button>
                    <button type="button" className="text-btn" onClick={() => setConfirm(null)}>
                      Keep
                    </button>
                  </span>
                ) : (
                  <button type="button" className="round-btn" aria-label={`Unfollow ${follow.name}`} title="Unfollow" onClick={() => setConfirm(follow.key)}>
                    <UserMinus size={15} aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
          </div>
          <p className="fineprint">Open Library usually lists only a year, so new releases are found by year and can be late or noisy.</p>
        </>
      )}
    </section>
  );
}

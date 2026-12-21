import { useState, type RefObject } from 'react';
import { EmptyMatches, FullScreenView, HeaderSearch, ListControls, SortSelect, TrashDeleteButton } from '@hp/shared';
import { bookById } from '../lib/books';
import { formatRef, verseText, type BibleText, type Ref } from '../lib/bible';
import type { Bookmark } from '../lib/data';

interface Props {
  open: boolean;
  onClose: () => void;
  bookmarks: readonly Bookmark[];
  bible: BibleText | null;
  onOpen: (ref: Ref) => void;
  onDelete: (id: string) => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

type BookmarkSort = 'newest' | 'oldest' | 'bible';

const SORTS: readonly { value: BookmarkSort; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'bible', label: 'Bible order' },
];

const refOf = (b: Bookmark): Ref => (b.verse ? { bookId: b.bookId, chapter: b.chapter, verse: b.verse } : { bookId: b.bookId, chapter: b.chapter });

/** Position in the Bible: book, then chapter, then verse (a whole-chapter bookmark comes before its verses). */
function bibleOrder(a: Bookmark, b: Bookmark): number {
  const bookA = bookById(a.bookId)?.index ?? 0;
  const bookB = bookById(b.bookId)?.index ?? 0;
  return bookA - bookB || a.chapter - b.chapter || (a.verse ?? 0) - (b.verse ?? 0);
}

/** The header Bookmarks list, a full-screen view laid out like the Alerts list (#404): search, sort, tap to jump, trash to remove. */
export function BookmarksSheet({ open, onClose, bookmarks, bible, onOpen, onDelete, restoreFocusRef }: Props) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<BookmarkSort>('newest');

  // Start fresh each time Bookmarks opens (adjusted while rendering, not in an effect).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setQuery('');
      setSort('newest');
    }
  }

  const textOf = (b: Bookmark) => (bible ? verseText(bible, { ...refOf(b), verse: b.verse ?? 1 }) : '');
  const q = query.trim().toLowerCase();
  const list = bookmarks
    .filter((b) => !q || formatRef(refOf(b)).toLowerCase().includes(q) || textOf(b).toLowerCase().includes(q))
    .sort((a, b) => {
      if (sort === 'bible') return bibleOrder(a, b);
      const byDate = a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0;
      return sort === 'oldest' ? -byDate : byDate;
    });

  return (
    <FullScreenView open={open} onClose={onClose} kicker="Saved" title="Bookmarks" className="bookmarks-view" restoreFocusRef={restoreFocusRef}>
      {bookmarks.length === 0 ? (
        <p className="hp-list-empty">No bookmarks yet.</p>
      ) : (
        <>
          <HeaderSearch tabKey="bookmarks" mode="local" placeholder="Search bookmarks" value={query} onValueChange={setQuery} />
          <ListControls sort={<SortSelect<BookmarkSort> options={SORTS} value={sort} onChange={setSort} />} />
          {list.length === 0 ? (
            <EmptyMatches listName="Bookmarks" />
          ) : (
            <ul className="bookmark-list">
              {list.map((b) => {
                const ref = refOf(b);
                const text = textOf(b);
                return (
                  <li key={b.id} className="bookmark-row">
                    <button
                      type="button"
                      className="bookmark-open"
                      onClick={() => {
                        onOpen(ref);
                        onClose();
                      }}
                    >
                      <span className="bookmark-ref">{formatRef(ref)}</span>
                      {text && <span className="bookmark-text">{text}</span>}
                    </button>
                    <TrashDeleteButton label={`Remove bookmark for ${formatRef(ref)}`} onClick={() => onDelete(b.id)} />
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </FullScreenView>
  );
}

import type { HTMLAttributes, ReactNode } from 'react';
import type { Book, LibraryItem } from '../lib/books';
import { Cover } from './Cover';
import { BookActionsMenu, type BookListActions } from './BookActionsMenu';

const authorLine = (b: Book) => b.authors.map((a) => a.name).slice(0, 2).join(', ');

/** What every book card or row needs to show a book's markers and offer its ⋮ menu. */
export interface BookItemProps {
  byKey: ReadonlyMap<string, LibraryItem>;
  actions: BookListActions;
  onToggleFinished: (b: Book) => void;
}

interface CardProps extends BookItemProps {
  book: Book;
  note?: string;
  onOpen: (b: Book) => void;
  /** Tap-and-hold multi-select props for the card (Discover). */
  selectProps?: HTMLAttributes<HTMLDivElement>;
}

/** Cover card for grids and rows (Popular, Read Next, Upcoming), like Couch's PosterCard. */
export function BookCard({ book, note, onOpen, byKey, actions, onToggleFinished, selectProps }: CardProps) {
  const saved = byKey.get(book.key);
  return (
    <div className={`book-card ${saved?.finished ? 'is-finished' : ''}`} role="listitem" {...selectProps}>
      <button type="button" className="book-card-cover" onClick={() => onOpen(book)} aria-label={`${book.title}, details`}>
        <Cover coverId={book.coverId} title={book.title} />
      </button>
      <div className="book-card-meta">
        <span className="book-card-title" title={book.title}>
          {book.title}
        </span>
        <span className="muted tiny one-line">
          {authorLine(book) || 'Unknown author'}
          {book.year ? ` • ${book.year}` : ''}
        </span>
        {note !== undefined && <span className="muted tiny one-line">{note}</span>}
      </div>
      <BookActionsMenu book={book} saved={saved} actions={actions} onToggleFinished={onToggleFinished} className="book-card-menu" size={16} />
    </div>
  );
}

interface RowProps extends BookItemProps {
  book: Book;
  onOpen: (b: Book) => void;
  extra?: ReactNode;
  /** Tap-and-hold multi-select props for the row (Readlist, Discover search results). */
  selectProps?: HTMLAttributes<HTMLDivElement>;
}

const finishedLine = (item: LibraryItem) => {
  if (!item.finished) return null;
  const d = item.readAt ? new Date(item.readAt) : null;
  return d && !Number.isNaN(d.getTime()) ? `Finished ${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}` : 'Finished';
};

/** List row (Readlist, search results), like Couch's Watchlist row. */
export function BookRow({ book, onOpen, extra, byKey, actions, onToggleFinished, selectProps }: RowProps) {
  const saved = byKey.get(book.key);
  return (
    <div className={`book-row ${saved?.finished ? 'is-finished' : ''}`} role="listitem" {...selectProps}>
      <button type="button" className="book-row-main" onClick={() => onOpen(book)}>
        <Cover coverId={book.coverId} title={book.title} size="S" className="thumb" />
        <span className="book-row-text">
          <span className="book-row-title">
            {book.title}
            {book.year ? <span className="muted"> ({book.year})</span> : null}
          </span>
          <span className="muted small one-line">{authorLine(book) || 'Unknown author'}</span>
          {saved && (saved.finished || saved.rating) ? (
            <span className="tiny tag-line">
              {saved.finished && <span className="finished-tag">{finishedLine(saved)}</span>}
              {saved.rating ? <span className="muted" aria-label={`Rated ${saved.rating} of 5`}>{'★'.repeat(saved.rating)}</span> : null}
            </span>
          ) : null}
        </span>
      </button>
      {extra}
      <BookActionsMenu book={book} saved={saved} actions={actions} onToggleFinished={onToggleFinished} />
    </div>
  );
}

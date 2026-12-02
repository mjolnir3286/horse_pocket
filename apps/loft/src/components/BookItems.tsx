import type { ReactNode } from 'react';
import { Bookmark, BookmarkCheck } from 'lucide-react';
import type { Book, LibraryItem } from '../lib/books';
import { Cover } from './Cover';

const authorLine = (b: Book) => b.authors.map((a) => a.name).slice(0, 2).join(', ');
const shelfLabel = (item: LibraryItem | undefined) => (item ? (item.shelf === 'read' ? 'Read' : 'To Read') : null);

interface CardProps {
  book: Book;
  saved?: LibraryItem;
  note?: string;
  onOpen: (b: Book) => void;
  onQuickAdd: (b: Book) => void;
}

/** Cover card for rows and grids (Popular, Read Next, Upcoming, results on wide screens). */
export function BookCard({ book, saved, note, onOpen, onQuickAdd }: CardProps) {
  return (
    <div className="book-card" role="listitem">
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
      <button
        type="button"
        className={`round-btn book-card-add ${saved ? 'on' : ''}`}
        aria-label={saved ? `${book.title} is on your Readlist (${shelfLabel(saved)}). Open details` : `Add ${book.title} to To Read`}
        title={saved ? shelfLabel(saved)! : 'Add to To Read'}
        onClick={() => (saved ? onOpen(book) : onQuickAdd(book))}
      >
        {saved ? <BookmarkCheck size={14} aria-hidden="true" /> : <Bookmark size={14} aria-hidden="true" />}
      </button>
    </div>
  );
}

interface RowProps {
  book: Book;
  saved?: LibraryItem;
  onOpen: (b: Book) => void;
  extra?: ReactNode;
}

/** List row (search results, Readlist). */
export function BookRow({ book, saved, onOpen, extra }: RowProps) {
  return (
    <div className={`book-row ${saved?.shelf === 'read' ? 'is-read' : ''}`} role="listitem">
      <button type="button" className="book-row-main" onClick={() => onOpen(book)}>
        <Cover coverId={book.coverId} title={book.title} size="S" className="thumb" />
        <span className="book-row-text">
          <span className="book-row-title">
            {book.title}
            {book.year ? <span className="muted"> ({book.year})</span> : null}
          </span>
          <span className="muted small one-line">{authorLine(book) || 'Unknown author'}</span>
          {saved && (
            <span className="tiny tag-line">
              <span className={`shelf-tag ${saved.shelf}`}>{shelfLabel(saved)}</span>
              {saved.rating ? <span className="muted">{'★'.repeat(saved.rating)}</span> : null}
            </span>
          )}
        </span>
      </button>
      {extra}
    </div>
  );
}

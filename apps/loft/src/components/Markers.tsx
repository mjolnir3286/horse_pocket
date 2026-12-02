/**
 * Readlist and Finished markers, the Finished eye, and Readlist only. They follow Couch's Watchlist
 * bookmark, WatchedButton, HideWatchedToggle, and WatchlistOnlyToggle. Couch keeps its own copies for
 * now; these are candidates for @hp/shared (noted on #108).
 */
import { Bookmark, BookmarkCheck, Check, Eye, EyeOff } from 'lucide-react';
import type { Book, LibraryItem } from '../lib/books';

/** What every list needs to show and change a book's markers. */
export interface MarkerProps {
  byKey: ReadonlyMap<string, LibraryItem>;
  onToggleReadlist: (b: Book) => void;
  onToggleFinished: (b: Book) => void;
}

interface ButtonProps {
  title: string;
  on: boolean;
  onToggle: () => void;
  className?: string;
}

/** Bookmark: on means the book is on the Readlist. Turning it off removes the book. */
export function ReadlistButton({ title, on, onToggle, className }: ButtonProps) {
  return (
    <button
      type="button"
      className={`marker-btn readlist-btn ${on ? 'is-on' : ''}${className ? ` ${className}` : ''}`}
      aria-pressed={on}
      aria-label={on ? `Remove ${title} from Readlist` : `Add ${title} to Readlist`}
      title={on ? 'On your Readlist' : 'Add to Readlist'}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
    >
      {on ? <BookmarkCheck size={15} aria-hidden="true" /> : <Bookmark size={15} aria-hidden="true" />}
    </button>
  );
}

/** Round check: on means Finished. Marking Finished also adds the book to the Readlist. */
export function FinishedButton({ title, on, onToggle, className }: ButtonProps) {
  return (
    <button
      type="button"
      className={`marker-btn finished-btn ${on ? 'is-on' : ''}${className ? ` ${className}` : ''}`}
      aria-pressed={on}
      aria-label={on ? `Mark ${title} as not finished` : `Mark ${title} as finished`}
      title={on ? 'Finished' : 'Mark finished'}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
    >
      <Check size={15} strokeWidth={on ? 3 : 2} aria-hidden="true" />
    </button>
  );
}

/** Both markers for one book, Finished first like Couch's cards. */
export function BookMarkers({ book, byKey, onToggleReadlist, onToggleFinished, className }: MarkerProps & { book: Book; className?: string }) {
  const saved = byKey.get(book.key);
  return (
    <span className={`card-actions${className ? ` ${className}` : ''}`}>
      <FinishedButton title={book.title} on={!!saved?.finished} onToggle={() => onToggleFinished(book)} />
      <ReadlistButton title={book.title} on={!!saved} onToggle={() => onToggleReadlist(book)} />
    </span>
  );
}

/** "Finished" eye toggle in the filter row. Eye = shown, crossed-out eye = hidden (the default). */
export function HideFinishedToggle({ hidden, onChange }: { hidden: boolean; onChange: (hidden: boolean) => void }) {
  const label = hidden ? 'Show finished' : 'Hide finished';
  return (
    <button type="button" className={`control-btn finished-toggle ${hidden ? 'active' : ''}`} aria-label={label} title={label} onClick={() => onChange(!hidden)}>
      {hidden ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
      <span className="control-btn-label">Finished</span>
    </button>
  );
}

/** Bookmark toggle in Upcoming's filter row, like Couch's Watchlist only. */
export function ReadlistOnlyToggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" className={`control-btn readlist-only-toggle ${on ? 'active' : ''}`} aria-label="Readlist only" aria-pressed={on} title="Readlist only" onClick={() => onChange(!on)}>
      {on ? <BookmarkCheck size={15} aria-hidden="true" /> : <Bookmark size={15} aria-hidden="true" />}
      <span className="control-btn-label">Readlist only</span>
    </button>
  );
}

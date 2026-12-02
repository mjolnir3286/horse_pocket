import { useEffect, useId, useRef, useState, type FormEvent, type RefObject } from 'react';
import { ModalSheet } from '@hp/shared';
import { manualBook, type Book } from '../lib/books';
import { TTL, errorMessage, getJson } from '../lib/client';
import { checkIsbn } from '../lib/isbn';
import { createIsbnLookup, type IsbnLookupResult } from '../lib/isbnLookup';
import { FinishedButton, ReadlistButton } from './Markers';

/** One lookup memo for the whole session, so reopening the card never asks about the same ISBN twice. */
const isbnLookup = createIsbnLookup(getJson, TTL.isbn);

/** Wait this long after the last keystroke before looking up a valid ISBN. Blur looks it up at once. */
export const ISBN_PAUSE_MS = 600;

interface Props {
  onClose: () => void;
  /** Called with the book to add and its markers. Readlist is always on when this is called. */
  onAdd: (book: Book, finished: boolean) => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

type Lookup = { isbn: string; state: 'loading' } | { isbn: string; state: 'done'; result: IsbnLookupResult };

/**
 * "Add a Book by Title or ISBN#". A valid ISBN is looked up once on Open Library to fill empty fields.
 * When the title still matches what Open Library found, the Open Library book is added (with its cover);
 * otherwise a book of your own is saved on this device, keeping the ISBN.
 */
export function AddBookSheet({ onClose, onAdd, restoreFocusRef }: Props) {
  const [isbnText, setIsbnText] = useState('');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [year, setYear] = useState('');
  const [onReadlist, setOnReadlist] = useState(true);
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const [askIsbn, setAskIsbn] = useState<string | null>(null);
  const ids = { isbn: useId(), title: useId(), author: useId(), year: useId(), isbnHelp: useId() };
  const fields = useRef({ title, author, year });
  fields.current = { title, author, year };

  const check = checkIsbn(isbnText);
  const validIsbn = check.status === 'valid' ? check.isbn : null;

  // A pause in typing on a valid ISBN asks for a lookup. Blur asks at once (see onBlur below).
  useEffect(() => {
    if (!validIsbn) return;
    const t = window.setTimeout(() => setAskIsbn(validIsbn), ISBN_PAUSE_MS);
    return () => window.clearTimeout(t);
  }, [validIsbn]);

  // One lookup per ISBN. Changing the ISBN or closing the card aborts the one in flight.
  useEffect(() => {
    if (!askIsbn || askIsbn !== validIsbn) return;
    const known = isbnLookup.peek(askIsbn);
    if (known) {
      setLookup({ isbn: askIsbn, state: 'done', result: known });
      return;
    }
    const ctrl = new AbortController();
    setLookup({ isbn: askIsbn, state: 'loading' });
    isbnLookup
      .lookup(askIsbn, ctrl.signal)
      .then((result) => {
        setLookup({ isbn: askIsbn, state: 'done', result });
        if (result.status !== 'match') return;
        // Fill only what is still empty, so nothing typed is overwritten.
        const b = result.book;
        const f = fields.current;
        if (!f.title.trim()) setTitle(b.title);
        if (!f.author.trim() && b.authors.length) setAuthor(b.authors.map((a) => a.name).slice(0, 3).join(', '));
        if (!f.year.trim() && b.year) setYear(String(b.year));
      })
      .catch(() => undefined); // aborted
    return () => ctrl.abort();
  }, [askIsbn, validIsbn]);

  const current = lookup && lookup.isbn === validIsbn ? lookup : null;
  const match = current?.state === 'done' && current.result.status === 'match' ? current.result.book : null;

  const isbnHint =
    check.status === 'invalid'
      ? 'That isn’t a valid ISBN. Check the digits.'
      : !validIsbn
        ? 'ISBN-10 or ISBN-13. Hyphens and spaces are fine.'
        : current?.state === 'loading'
          ? 'Looking it up on Open Library…'
          : current?.state === 'done'
            ? current.result.status === 'match'
              ? `Found on Open Library: ${current.result.book.title}`
              : current.result.status === 'none'
                ? 'Valid ISBN. Open Library has no match, so fill in the rest.'
                : `Valid ISBN. ${errorMessage(current.result.error)}`
            : 'Valid ISBN.';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (check.status === 'invalid') {
      setError('Fix the ISBN, or clear it.');
      return;
    }
    if (!onReadlist) return;
    const useMatch = match && title.trim() === match.title;
    const book = useMatch ? { ...match, isbn: validIsbn } : manualBook({ title, author, year, isbn: validIsbn });
    if (!book) {
      setError('Add a title.');
      return;
    }
    onAdd(book, finished);
    onClose();
  };

  return (
    <ModalSheet
      open
      onClose={onClose}
      kicker="Readlist"
      title="Add a Book by Title or ISBN#"
      closeLabel="Close add a book"
      intro="Type an ISBN to fill in the details from Open Library, or enter the book yourself. Books you enter are saved on this device only."
      className="add-book-sheet"
      restoreFocusRef={restoreFocusRef}
    >
      <form className="manual-form" onSubmit={submit} noValidate>
        <label htmlFor={ids.isbn}>ISBN</label>
        <input
          id={ids.isbn}
          className={`text-field ${check.status === 'invalid' ? 'is-invalid' : ''}`}
          value={isbnText}
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          maxLength={20}
          aria-invalid={check.status === 'invalid'}
          aria-describedby={ids.isbnHelp}
          onChange={(e) => {
            setIsbnText(e.target.value);
            setError(null);
          }}
          onBlur={() => {
            if (validIsbn) setAskIsbn(validIsbn);
          }}
        />
        <p id={ids.isbnHelp} className={`field-hint ${check.status === 'invalid' ? 'danger-text' : ''}`} aria-live="polite">
          {isbnHint}
        </p>
        <label htmlFor={ids.title}>Title</label>
        <input id={ids.title} className="text-field" value={title} maxLength={300} onChange={(e) => setTitle(e.target.value)} />
        <label htmlFor={ids.author}>Author</label>
        <input id={ids.author} className="text-field" value={author} maxLength={200} onChange={(e) => setAuthor(e.target.value)} />
        <label htmlFor={ids.year}>Published Year</label>
        <input id={ids.year} className="text-field" value={year} inputMode="numeric" maxLength={4} onChange={(e) => setYear(e.target.value.replace(/\D/g, ''))} />
        <div className="add-markers" role="group" aria-label="Markers">
          <span className="add-marker">
            <ReadlistButton
              title="this book"
              on={onReadlist}
              onToggle={() => {
                const next = !onReadlist;
                setOnReadlist(next);
                if (!next) setFinished(false);
              }}
            />
            Readlist
          </span>
          <span className="add-marker">
            <FinishedButton
              title="this book"
              on={finished}
              onToggle={() => {
                const next = !finished;
                setFinished(next);
                if (next) setOnReadlist(true);
              }}
            />
            Finished
          </span>
        </div>
        {!onReadlist && <p className="field-hint">Turn on Readlist to add the book.</p>}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="submit" className="primary-btn" disabled={!onReadlist}>
            Add
          </button>
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}

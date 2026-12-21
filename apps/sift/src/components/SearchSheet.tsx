import { useEffect, useMemo, useRef, useState } from 'react';
import { FilterChips, HeaderSearch, ModalSheet } from '@hp/shared';
import { bookById } from '../lib/books';
import { formatRef, highlightParts, searchBible, verseText, type BibleText, type Ref, type SearchScope } from '../lib/bible';

interface Props {
  open: boolean;
  onClose: () => void;
  bible: BibleText | null;
  /** The book open in Read, for the "This book" filter. */
  currentBookId: string | null;
  onOpen: (ref: Ref) => void;
  onSearched: (query: string) => void;
}

const LIMIT = 200;
const PLACEHOLDER = 'Words, "a phrase", or John 3:16';

interface ResultsProps {
  bible: BibleText | null;
  /** The text typed so far. */
  text: string;
  onTextChange: (text: string) => void;
  /** The book open in Read, for the "This book" filter. */
  currentBookId: string | null;
  onOpen: (ref: Ref) => void;
  onSearched: (query: string) => void;
  /** Focus the search field when shown. */
  autoFocus?: boolean;
  /** False when the search bar is elsewhere, such as the Read tab's header search (#404). */
  showInput?: boolean;
}

/** Full-Bible search in the active translation: words, a "quoted phrase", or a reference such as John 3:16. */
export function SearchSheet({ open, onClose, bible, currentBookId, onOpen, onSearched }: Props) {
  const [text, setText] = useState('');

  const go = (ref: Ref) => {
    onOpen(ref);
    onClose();
  };

  return (
    <ModalSheet open={open} onClose={onClose} kicker="Search" title="Search the Bible" className="search-sheet" dismissStyle="x">
      <SearchResults bible={bible} text={text} onTextChange={setText} currentBookId={currentBookId} onOpen={go} onSearched={onSearched} autoFocus={open} />
    </ModalSheet>
  );
}

/** The shared search bar, scope chips, and results. Used by the search sheet (from the reader) and the Read tab's header search (#404). */
export function SearchResults({ bible, text, onTextChange, currentBookId, onOpen, onSearched, autoFocus = false, showInput = true }: ResultsProps) {
  const [query, setQuery] = useState(text);
  const [scope, setScope] = useState<SearchScope>('all');
  const boxRef = useRef<HTMLDivElement>(null);
  const currentBook = currentBookId ? bookById(currentBookId) : undefined;

  // Search after a short pause in typing, so long searches don't run on every key.
  useEffect(() => {
    const t = window.setTimeout(() => setQuery(text), 220);
    return () => window.clearTimeout(t);
  }, [text]);

  useEffect(() => {
    if (query.trim()) onSearched(query);
  }, [query, onSearched]);

  useEffect(() => {
    if (!autoFocus) return;
    const t = window.setTimeout(() => boxRef.current?.querySelector('input')?.focus(), 50);
    return () => window.clearTimeout(t);
  }, [autoFocus]);

  // "This book" falls back to the whole Bible when no book is open.
  const activeScope: SearchScope = scope === 'book' && !currentBook ? 'all' : scope;

  const result = useMemo(
    () => (bible && query.trim() ? searchBible(bible, query, { scope: activeScope, bookId: currentBook?.id, limit: LIMIT }) : null),
    [bible, query, activeScope, currentBook]
  );

  const scopes: { value: SearchScope; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'OT', label: 'OT' },
    { value: 'NT', label: 'NT' },
    ...(currentBook ? [{ value: 'book' as const, label: currentBook.name }] : []),
  ];

  return (
    <>
      {showInput && (
        <div ref={boxRef} className="search-form">
          <HeaderSearch tabKey="bible-search" mode="local" placeholder={PLACEHOLDER} label="Search the Bible" value={text} onValueChange={onTextChange} />
        </div>
      )}
      <FilterChips<SearchScope> label="Search in" options={scopes} value={activeScope} onChange={setScope} />
      {!bible && query.trim() && <p className="muted small">…</p>}
      {result && (
        <div className="search-results">
          {result.reference && bible && (
            <button type="button" className="card search-hit search-ref" onClick={() => onOpen(result.reference!)}>
              <span className="search-hit-ref">Go to {formatRef(result.reference)}</span>
              <span className="search-hit-text">{verseText(bible, result.reference.verse ? result.reference : { ...result.reference, verse: 1 })}</span>
            </button>
          )}
          {!result.reference && (
            <p className="muted small" aria-live="polite">
              {result.total === 0
                ? 'No matches.'
                : result.total > LIMIT
                  ? `First ${LIMIT} of ${result.total.toLocaleString()} matches`
                  : `${result.total.toLocaleString()} ${result.total === 1 ? 'match' : 'matches'}`}
            </p>
          )}
          <ul className="search-list">
            {result.hits.map((hit) => (
              <li key={`${hit.ref.bookId}.${hit.ref.chapter}.${hit.ref.verse}`}>
                <button type="button" className="search-hit" onClick={() => onOpen(hit.ref)}>
                  <span className="search-hit-ref">{formatRef(hit.ref, true)}</span>
                  <span className="search-hit-text">
                    {highlightParts(hit.text, query).map((p, i) => (p.match ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

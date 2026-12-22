import { useEffect, useMemo, useRef, useState } from 'react';
import { FilterChips, HeaderSearch, ModalSheet } from '@hp/shared';
import { docById } from '../lib/catalog';
import { formatRef, highlightParts, refText, searchLibrary, type Library, type Ref, type SearchScope } from '../lib/library';

const LIMIT = 200;
const PLACEHOLDER = 'Words or Federalist 51';

interface ResultsProps {
  library: Library | null;
  /** The text typed so far. */
  text: string;
  onTextChange: (text: string) => void;
  /** The document open in Read, for the "This document" filter. */
  currentDocId: string | null;
  onOpen: (ref: Ref) => void;
  onSearched: (query: string) => void;
  /** Focus the search field when shown. */
  autoFocus?: boolean;
  /** False when the search bar is elsewhere, such as the Read tab's header search. */
  showInput?: boolean;
}

interface Props {
  open: boolean;
  onClose: () => void;
  library: Library | null;
  currentDocId: string | null;
  onOpen: (ref: Ref) => void;
  onSearched: (query: string) => void;
}

/** Full-library search: words, a "quoted phrase", or a reference such as Amendment IV or Federalist 51. */
export function SearchSheet({ open, onClose, library, currentDocId, onOpen, onSearched }: Props) {
  const [text, setText] = useState('');

  const go = (ref: Ref) => {
    onOpen(ref);
    onClose();
  };

  return (
    <ModalSheet open={open} onClose={onClose} kicker="Search" title="Search the library" className="search-sheet" dismissStyle="x">
      <SearchResults library={library} text={text} onTextChange={setText} currentDocId={currentDocId} onOpen={go} onSearched={onSearched} autoFocus={open} />
    </ModalSheet>
  );
}

/** The shared search bar, scope chips, and results. Used by the search sheet (from the reader) and the Read tab's header search. */
export function SearchResults({ library, text, onTextChange, currentDocId, onOpen, onSearched, autoFocus = false, showInput = true }: ResultsProps) {
  const [query, setQuery] = useState(text);
  const [scope, setScope] = useState<SearchScope>('all');
  const boxRef = useRef<HTMLDivElement>(null);
  const currentDoc = currentDocId ? docById(currentDocId) : undefined;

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

  // "This document" falls back to the whole library when nothing is open.
  const activeScope: SearchScope = scope === 'doc' && !currentDoc ? 'all' : scope;
  const result = useMemo(
    () => (library && query.trim() ? searchLibrary(library, query, { scope: activeScope, docId: currentDoc?.id, limit: LIMIT }) : null),
    [library, query, activeScope, currentDoc]
  );
  const scopes: { value: SearchScope; label: string }[] = [{ value: 'all', label: 'Everything' }, ...(currentDoc ? [{ value: 'doc' as const, label: 'This document' }] : [])];

  return (
    <>
      {showInput && (
        <div ref={boxRef} className="search-form">
          <HeaderSearch tabKey="library-search" mode="local" placeholder={PLACEHOLDER} label="Search the library" value={text} onValueChange={onTextChange} />
        </div>
      )}
      {scopes.length > 1 && <FilterChips<SearchScope> label="Search in" options={scopes} value={activeScope} onChange={setScope} />}
      {!library && query.trim() && <p className="muted small">…</p>}
      {result && (
        <div className="search-results">
          {result.reference && library && (
            <button type="button" className="card search-hit search-ref" onClick={() => onOpen(result.reference!)}>
              <span className="search-hit-ref">Go to {formatRef(result.reference)}</span>
              <span className="search-hit-text">{refText(library, result.reference)}</span>
            </button>
          )}
          {!result.reference && (
            <p className="muted small" aria-live="polite">
              {result.total === 0 ? 'No matches.' : result.total > LIMIT ? `First ${LIMIT} of ${result.total.toLocaleString()} matches` : `${result.total} ${result.total === 1 ? 'match' : 'matches'}`}
            </p>
          )}
          <ul className="search-list">
            {result.hits.map((hit) => (
              <li key={`${hit.ref.docId}/${hit.ref.sectionId}/${hit.ref.para}`}>
                <button type="button" className="search-hit" onClick={() => onOpen(hit.ref)}>
                  <span className="search-hit-ref">{formatRef(hit.ref)}</span>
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

import { useEffect, useId, useState, type RefObject } from 'react';
import { ChevronRight, Copy, Trash2, UserCheck, UserPlus } from 'lucide-react';
import { ModalSheet } from '@hp/shared';
import type { Book, FollowedAuthor, LibraryItem, Shelf } from '../lib/books';
import { TTL, errorMessage, getJson, isAbort } from '../lib/client';
import { authorNames, parseWork, workUrl, type WorkDetails } from '../lib/openLibrary';
import { Cover } from './Cover';

interface Props {
  book: Book | null;
  saved?: LibraryItem;
  follows: readonly FollowedAuthor[];
  onClose: () => void;
  onShelf: (book: Book, shelf: Shelf) => void;
  onRemove: (key: string) => void;
  onUpdate: (key: string, patch: { rating?: number | null; notes?: string }) => void;
  onToggleFollow: (author: { key: string; name: string }) => void;
  onToast: (msg: string) => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

const FORMAT_LABELS = { print: 'Print', ebook: 'Ebook', audio: 'Audiobook' } as const;

/** Book details: shelf, rating, notes, authors to follow, and copy icons for the title and authors. No store or library links. */
export function BookDetail({ book, saved, follows, onClose, onShelf, onRemove, onUpdate, onToggleFollow, onToast, restoreFocusRef }: Props) {
  const [work, setWork] = useState<WorkDetails | null>(null);
  const [workError, setWorkError] = useState<string | null>(null);
  const [notes, setNotes] = useState(saved?.notes ?? '');
  const notesId = useId();
  const key = book?.key ?? '';

  useEffect(() => {
    setNotes(saved?.notes ?? '');
    // Only reset when a different book opens (key changes).
  }, [key]);

  useEffect(() => {
    setWork(null);
    setWorkError(null);
    const url = workUrl(key);
    if (!url) return;
    const ctrl = new AbortController();
    getJson(url, TTL.work, parseWork, ctrl.signal)
      .then(setWork)
      .catch((e: unknown) => {
        if (!isAbort(e)) setWorkError(errorMessage(e));
      });
    return () => ctrl.abort();
  }, [key]);

  if (!book) return null;
  const followed = new Set(follows.map((f) => f.key));
  const authors = authorNames(book.authors);

  const copyText = async (text: string, copied: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onToast(copied);
    } catch {
      onToast(`Couldn’t copy. ${text}`);
    }
  };

  const saveNotes = () => {
    if (saved && notes !== saved.notes) onUpdate(book.key, { notes });
  };

  return (
    <ModalSheet
      open
      onClose={() => {
        saveNotes();
        onClose();
      }}
      kicker="Book"
      title={book.title}
      titleAside={
        <button type="button" className="copy-icon-btn" aria-label="Copy title" onClick={() => void copyText(book.title, 'Copied title.')}>
          <Copy size={16} aria-hidden="true" />
        </button>
      }
      closeLabel="Close book details"
      className="book-detail"
      restoreFocusRef={restoreFocusRef}
    >
      <div className="detail-head">
        <Cover coverId={book.coverId} title={book.title} size="M" className="detail-cover" />
        <div className="detail-facts">
          <div className="detail-author-line">
            <span className="muted small">{authors || 'Unknown author'}</span>
            {authors ? (
              <button type="button" className="copy-icon-btn" aria-label="Copy author" onClick={() => void copyText(authors, 'Copied author.')}>
                <Copy size={16} aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <div className="muted small">
            {book.year ? `First published ${book.year}` : 'No publish year listed'}
            {book.series ? ` • Series: ${book.series}` : ''}
          </div>
          {book.formats.length > 0 && <div className="muted tiny">Formats listed: {book.formats.map((f) => FORMAT_LABELS[f]).join(', ')}</div>}
          {book.isbn && <div className="muted tiny">ISBN {book.isbn}</div>}
          {book.key.startsWith('local:') && <div className="muted tiny">Added by you</div>}
        </div>
      </div>

      {work?.description ? (
        <details className="detail-description">
          <summary>
            <ChevronRight size={16} aria-hidden="true" className="detail-description-chevron" />
            Description
          </summary>
          <p className="detail-overview">{work.description}</p>
        </details>
      ) : null}
      {workError && <p className="muted tiny">{workError}</p>}

      <div className="detail-section-label">Shelf</div>
      <div className="segmented" role="group" aria-label="Shelf">
        {(['toRead', 'read'] as const).map((s) => (
          <button key={s} type="button" className={`seg-btn ${saved?.shelf === s ? 'active' : ''}`} aria-pressed={saved?.shelf === s} onClick={() => onShelf(book, s)}>
            {s === 'read' ? 'Read' : 'To Read'}
          </button>
        ))}
      </div>

      {saved && (
        <>
          <div className="detail-section-label">Your rating</div>
          <div className="rating-row" role="group" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                className={`star-btn ${saved.rating !== null && n <= saved.rating ? 'on' : ''}`}
                aria-label={`${n} star${n > 1 ? 's' : ''}`}
                aria-pressed={saved.rating === n}
                onClick={() => onUpdate(book.key, { rating: saved.rating === n ? null : n })}
              >
                ★
              </button>
            ))}
            {saved.rating !== null && (
              <button type="button" className="text-btn" onClick={() => onUpdate(book.key, { rating: null })}>
                Clear
              </button>
            )}
          </div>
          <label className="detail-section-label" htmlFor={notesId}>
            Notes
          </label>
          <textarea id={notesId} className="field" maxLength={4000} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={saveNotes} />
        </>
      )}

      {book.authors.some((a) => a.key) && (
        <>
          <div className="detail-section-label">Authors</div>
          <div className="author-follow-list">
            {book.authors
              .filter((a): a is { key: string; name: string } => a.key !== null)
              .map((a) => (
                <button key={a.key} type="button" className={`secondary-btn follow-btn ${followed.has(a.key) ? 'on' : ''}`} aria-pressed={followed.has(a.key)} onClick={() => onToggleFollow(a)}>
                  {followed.has(a.key) ? <UserCheck size={15} aria-hidden="true" /> : <UserPlus size={15} aria-hidden="true" />}
                  {followed.has(a.key) ? `Following ${a.name}` : `Follow ${a.name}`}
                </button>
              ))}
          </div>
        </>
      )}

      {saved && (
        <div className="detail-actions">
          <button
            type="button"
            className="ghost-btn"
            onClick={() => {
              onRemove(book.key);
              onClose();
            }}
          >
            <Trash2 size={15} aria-hidden="true" /> Remove from Readlist
          </button>
        </div>
      )}
    </ModalSheet>
  );
}

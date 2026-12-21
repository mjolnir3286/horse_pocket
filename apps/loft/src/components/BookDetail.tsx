import { useEffect, useId, useState, type RefObject } from 'react';
import { BookmarkCheck, Bookmark, CheckCircle2, ChevronDown, Circle, Copy, UserCheck, UserPlus } from 'lucide-react';
import { ModalSheet } from '@hp/shared';
import { hasPersonalData, type Book, type FollowedAuthor, type LibraryItem } from '../lib/books';
import { TTL, errorMessage, getJson, isAbort } from '../lib/client';
import { authorNames, parseWork, workUrl, type WorkDetails } from '../lib/openLibrary';
import { Cover } from './Cover';

interface Props {
  book: Book | null;
  saved?: LibraryItem;
  follows: readonly FollowedAuthor[];
  onClose: () => void;
  /** `confirmed` is true once the person agreed to lose the rating and notes. */
  onToggleReadlist: (book: Book, confirmed?: boolean) => void;
  onToggleFinished: (book: Book) => void;
  onUpdate: (key: string, patch: { rating?: number | null; notes?: string }) => void;
  onToggleFollow: (author: { key: string; name: string }) => void;
  onToast: (msg: string) => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

const FORMAT_LABELS = { print: 'Print', ebook: 'Ebook', audio: 'Audiobook' } as const;

/**
 * Book card, like Couch's title card: the author with copy and follow icons right after the name, a
 * collapsed description, rating and notes once the book is Finished, and the Readlist and Finished
 * markers at the bottom. No store or library links.
 */
export function BookDetail({ book, saved, follows, onClose, onToggleReadlist, onToggleFinished, onUpdate, onToggleFollow, onToast, restoreFocusRef }: Props) {
  const [work, setWork] = useState<WorkDetails | null>(null);
  const [workError, setWorkError] = useState<string | null>(null);
  const [notes, setNotes] = useState(saved?.notes ?? '');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [descOpen, setDescOpen] = useState(false);
  const [workLoaded, setWorkLoaded] = useState(false);
  const descId = useId();
  const notesId = useId();
  const key = book?.key ?? '';

  useEffect(() => {
    setNotes(saved?.notes ?? '');
    setConfirmRemove(false);
    setDescOpen(false);
    // Only reset when a different book opens (key changes).
  }, [key]);

  useEffect(() => {
    setWork(null);
    setWorkError(null);
    setWorkLoaded(false);
    const url = workUrl(key);
    if (!url) {
      setWorkLoaded(true);
      return;
    }
    const ctrl = new AbortController();
    getJson(url, TTL.work, parseWork, ctrl.signal)
      .then((w) => {
        setWork(w);
        setWorkLoaded(true);
      })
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
    if (saved?.finished && notes !== saved.notes) onUpdate(book.key, { notes });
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
        <button type="button" className="ghost-btn icon-btn copy-icon-btn" aria-label="Copy title" onClick={() => void copyText(book.title, 'Copied title.')}>
          <Copy size={16} aria-hidden="true" />
        </button>
      }
      closeLabel="Close book details"
      dismissStyle="x"
      className="book-detail"
      restoreFocusRef={restoreFocusRef}
    >
      <div className="detail-head">
        <Cover coverId={book.coverId} title={book.title} size="M" className="detail-cover" />
        <div className="detail-facts">
          <div className="detail-author-line">
            {book.authors.length === 0 ? (
              <span className="muted small">Unknown author</span>
            ) : (
              book.authors.map((a, i) => (
                <span key={`${a.key ?? 'x'}-${i}`} className="detail-author">
                  <span className="muted small">
                    {a.name}
                    {i < book.authors.length - 1 ? ',' : ''}
                  </span>
                  {a.key ? <FollowAuthorButton author={{ key: a.key, name: a.name }} following={followed.has(a.key)} onToggle={onToggleFollow} /> : null}
                </span>
              ))
            )}
            {authors ? (
              <button type="button" className="ghost-btn icon-btn copy-icon-btn" aria-label="Copy author" title="Copy author" onClick={() => void copyText(authors, 'Copied author.')}>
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

      {/* Description: collapsed by default, header always shown, like Synopsis on Couch's title card (#404). */}
      <section className="detail-description">
        <button type="button" className="detail-description-toggle" aria-expanded={descOpen} aria-controls={descId} onClick={() => setDescOpen((o) => !o)}>
          <span>Description</span>
          <ChevronDown size={14} aria-hidden="true" className={"detail-description-chevron" + (descOpen ? " open" : "")} />
        </button>
        {descOpen && (
          <div id={descId}>
            {workError ? (
              <p className="muted tiny">{workError}</p>
            ) : !workLoaded ? (
              <p className="muted small">Loading description…</p>
            ) : work?.description ? (
              <p className="detail-overview">{work.description}</p>
            ) : (
              <p className="muted small">No description available.</p>
            )}
          </div>
        )}
      </section>

      {/* Rating and notes show once the book is Finished. Unmarking Finished only hides them; saved values stay. */}
      {saved?.finished && (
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

      {confirmRemove && saved ? (
        <div className="confirm-panel" role="group" aria-label="Remove from Readlist">
          <p className="small">Remove this book from your Readlist? Its rating and notes will be deleted.</p>
          <div className="hp-form-actions detail-actions">
            <button
              type="button"
              className="danger-btn"
              onClick={() => {
                setConfirmRemove(false);
                onToggleReadlist(book, true);
              }}
            >
              Remove
            </button>
            <button type="button" className="secondary-btn" onClick={() => setConfirmRemove(false)}>
              Keep
            </button>
          </div>
        </div>
      ) : (
        <div className="hp-form-actions detail-actions">
          <button
            type="button"
            className={`primary-btn readlist-action ${saved ? 'is-on' : ''}`}
            aria-pressed={!!saved}
            onClick={() => {
              // Notes typed but not yet saved count too.
              if (saved && (hasPersonalData(saved) || notes.trim() !== '')) setConfirmRemove(true);
              else onToggleReadlist(book, true);
            }}
          >
            {saved ? <BookmarkCheck size={16} aria-hidden="true" /> : <Bookmark size={16} aria-hidden="true" />}
            {saved ? 'On Readlist' : 'Add to Readlist'}
          </button>
          <button
            type="button"
            className={`secondary-btn finished-action ${saved?.finished ? 'is-on' : ''}`}
            aria-pressed={!!saved?.finished}
            title={saved ? undefined : 'Marks the book finished and adds it to your Readlist'}
            onClick={() => onToggleFinished(book)}
          >
            {saved?.finished ? <CheckCircle2 size={16} aria-hidden="true" /> : <Circle size={16} aria-hidden="true" />} Finished
          </button>
        </div>
      )}
    </ModalSheet>
  );
}

/** Small follow icon right after an author's name. A person-plus or person-check, so it reads differently from Copy. */
function FollowAuthorButton({
  author,
  following,
  onToggle,
}: {
  author: { key: string; name: string };
  following: boolean;
  onToggle: (author: { key: string; name: string }) => void;
}) {
  const label = following ? `Unfollow ${author.name}` : `Follow ${author.name}`;
  return (
    <button type="button" className={`ghost-btn icon-btn copy-icon-btn follow-icon-btn ${following ? 'is-on' : ''}`} aria-pressed={following} aria-label={label} title={label} onClick={() => onToggle(author)}>
      {following ? <UserCheck size={16} aria-hidden="true" /> : <UserPlus size={16} aria-hidden="true" />}
    </button>
  );
}

import type { RefObject } from 'react';
import { ModalSheet, TrashDeleteButton } from '@hp/shared';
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

/** The header Bookmarks sheet, like the Alerts sheet: newest first, tap to jump, trash to remove. */
export function BookmarksSheet({ open, onClose, bookmarks, bible, onOpen, onDelete, restoreFocusRef }: Props) {
  const list = [...bookmarks].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return (
    <ModalSheet open={open} onClose={onClose} kicker="Saved" title="Bookmarks" className="bookmarks-sheet" restoreFocusRef={restoreFocusRef}>
      {list.length === 0 ? (
        <p className="hp-list-empty">No bookmarks yet.</p>
      ) : (
        <ul className="bookmark-list">
          {list.map((b) => {
            const ref: Ref = b.verse ? { bookId: b.bookId, chapter: b.chapter, verse: b.verse } : { bookId: b.bookId, chapter: b.chapter };
            const text = bible ? verseText(bible, { ...ref, verse: b.verse ?? 1 }) : '';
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
    </ModalSheet>
  );
}

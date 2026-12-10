/**
 * Loft's achievements list (#126, approved 2026-12-09) and the pure rules for when each one is earned.
 * Each is a one-time unlock, earned only by an action the person takes after this version. Nothing is
 * awarded on load or when a backup is imported, so existing users start with nothing earned.
 *
 * Pure TypeScript with no React or `@hp/shared` runtime imports, so `node --test` can run it. The app
 * passes the ids this returns to the shared engine's `earn(id)`, which ignores repeats.
 */
import type { AchievementDef } from '@hp/shared';
import type { LibraryItem } from './books.ts';

export const LOFT_ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'book-hunt', name: 'Book Hunt', hint: 'You searched for books in Discover.' },
  { id: 'on-the-list', name: 'On the List', hint: 'You added a book to your Readlist.' },
  { id: 'page-turner', name: 'Page Turner', hint: 'You finished a book.' },
  { id: 'scan-and-shelve', name: 'Scan & Shelve', hint: 'You added a book by scanning its barcode.' },
  { id: 'followed', name: 'Followed!', hint: 'You followed an author.' },
  { id: 'five-stars', name: 'Five Stars', hint: 'You rated a book.' },
  { id: 'margin-notes', name: 'Margin Notes', hint: 'You saved a note on a book.' },
  { id: 'whats-next', name: "What's Next", hint: 'You opened Read Next.' },
  { id: 'bookworm', name: 'Bookworm', hint: 'You finished 10 books.' },
];

/** Bookworm: this many finished books. */
export const BOOKWORM_COUNT = 10;

export type LoftAchievementEvent =
  /** A Discover search was submitted. */
  | { type: 'discover-search' }
  /** A book was put on the Readlist (Readlist marker, or the add card, scanned or typed). */
  | { type: 'readlist-add' }
  /** A book was added with the add card's barcode scan confirm card. */
  | { type: 'barcode-add' }
  /** A book was marked Finished, with the library as it is after the change. */
  | { type: 'finished'; library: readonly Pick<LibraryItem, 'finished'>[] }
  /** An author was followed (not unfollowed). */
  | { type: 'author-followed' }
  /** A rating was set, or cleared with null. */
  | { type: 'rating'; rating: number | null | undefined }
  /** A note was saved. */
  | { type: 'note'; notes: string }
  /** Read Next was opened (not closed). */
  | { type: 'read-next-open' };

export function finishedCount(library: readonly Pick<LibraryItem, 'finished'>[]): number {
  return library.filter((b) => b.finished).length;
}

/** The achievement ids an action earns. Repeats are fine: the shared engine awards each id once. */
export function achievementsFor(event: LoftAchievementEvent): string[] {
  switch (event.type) {
    case 'discover-search':
      return ['book-hunt'];
    case 'readlist-add':
      return ['on-the-list'];
    case 'barcode-add':
      return ['scan-and-shelve'];
    case 'finished': {
      const count = finishedCount(event.library);
      return count >= BOOKWORM_COUNT ? ['page-turner', 'bookworm'] : ['page-turner'];
    }
    case 'author-followed':
      return ['followed'];
    case 'rating':
      return typeof event.rating === 'number' ? ['five-stars'] : [];
    case 'note':
      return event.notes.trim() !== '' ? ['margin-notes'] : [];
    case 'read-next-open':
      return ['whats-next'];
  }
}

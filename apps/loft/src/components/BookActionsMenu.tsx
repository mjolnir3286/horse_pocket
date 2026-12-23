import { BookmarkPlus, CheckCircle2, Circle, ListMinus, ListPlus } from 'lucide-react';
import { ActionMenu, type ActionMenuItem } from '@hp/shared';
import type { Book, LibraryItem } from '../lib/books';

/** The list actions a book's ⋮ menu offers. */
export interface BookListActions {
  onAddToReadlist: (book: Book) => void;
  onAddToLists: (book: Book) => void;
  onRemoveFromLists: (book: Book) => void;
}

interface BookActionsMenuProps {
  book: Book;
  saved: LibraryItem | undefined;
  actions: BookListActions;
  onToggleFinished: (book: Book) => void;
  className?: string;
  size?: number;
}

/**
 * The one ⋮ menu on every book (#444): Add to Readlist (when not saved), Add to...,
 * Remove from... (when saved), and Mark finished or unfinished, each with its mini icon. Mirrors Couch's title menu.
 */
export function BookActionsMenu({ book, saved, actions, onToggleFinished, className, size }: BookActionsMenuProps) {
  const finished = !!saved?.finished;
  const items: ActionMenuItem[] = [
    ...(!saved ? [{ label: 'Add to Readlist', icon: BookmarkPlus, onSelect: () => actions.onAddToReadlist(book) }] : []),
    { label: 'Add to...', icon: ListPlus, onSelect: () => actions.onAddToLists(book) },
    ...(saved ? [{ label: 'Remove from...', icon: ListMinus, onSelect: () => actions.onRemoveFromLists(book) }] : []),
    { label: finished ? 'Mark unfinished' : 'Mark finished', icon: finished ? Circle : CheckCircle2, onSelect: () => onToggleFinished(book) },
  ];
  return <ActionMenu label={`More actions for ${book.title}`} items={items} className={className} size={size} />;
}

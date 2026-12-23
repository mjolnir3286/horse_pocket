import { BookmarkMinus, BookmarkPlus, Eye, EyeOff, ListMinus, ListPlus } from 'lucide-react';
import { ActionMenu, type ActionMenuItem } from '@hp/shared';

/** The list actions a title's ⋮ menu offers. Upcoming names without a match can't go on lists. */
export interface TitleListActions<T> {
  onAddToWatchlist: (item: T) => void;
  onAddToLists: (item: T) => void;
  onRemoveFromLists: (item: T) => void;
}

interface TitleActionsMenuProps<T> {
  item: T;
  title: string;
  followed: boolean;
  watched: boolean;
  actions: TitleListActions<T>;
  onToggleWatched: (item: T) => void;
  /** False for an Upcoming feed name with no TMDB/TVmaze match, which can't go on lists. */
  lists?: boolean;
  /** Removes an unmatched feed name from the Watchlist (used when lists is false). */
  onRemoveFromWatchlist?: (item: T) => void;
  className?: string;
  size?: number;
}

/**
 * The one ⋮ menu on every title (#444): Add to Watchlist (when not saved), Add to...,
 * Remove from... (when saved), and Mark watched or unwatched, each with its mini icon.
 */
export function TitleActionsMenu<T>({ item, title, followed, watched, actions, onToggleWatched, lists = true, onRemoveFromWatchlist, className, size }: TitleActionsMenuProps<T>) {
  const items: ActionMenuItem[] = [
    ...(!followed ? [{ label: 'Add to Watchlist', icon: BookmarkPlus, onSelect: () => actions.onAddToWatchlist(item) }] : []),
    ...(lists ? [{ label: 'Add to...', icon: ListPlus, onSelect: () => actions.onAddToLists(item) }] : []),
    ...(followed && lists ? [{ label: 'Remove from...', icon: ListMinus, onSelect: () => actions.onRemoveFromLists(item) }] : []),
    ...(followed && !lists && onRemoveFromWatchlist
      ? [{ label: 'Remove from Watchlist', icon: BookmarkMinus, onSelect: () => onRemoveFromWatchlist(item) }]
      : []),
    { label: watched ? 'Mark unwatched' : 'Mark watched', icon: watched ? EyeOff : Eye, onSelect: () => onToggleWatched(item) },
  ];
  return <ActionMenu label={`More actions for ${title}`} items={items} className={className} size={size} />;
}

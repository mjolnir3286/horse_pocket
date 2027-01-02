import { Bookmark, BookmarkCheck, Check } from 'lucide-react';

export interface MarkerButtonProps {
  /** True when the marker is set: the button shows its filled `.is-on` state and `aria-pressed`. */
  on: boolean;
  onToggle: () => void;
  /** Accessible name, such as "Mark Genesis 1 as read". Required: the button shows only an icon. */
  label: string;
  /** Tooltip. Defaults to `label`. */
  title?: string;
  /** Extra classes from the app, for layout only (size tweaks such as Loft's cover markers). */
  className?: string;
}

function classes(kind: string, on: boolean, className?: string) {
  return `marker-btn ${kind}${on ? ' is-on' : ''}${className ? ` ${className}` : ''}`;
}

/**
 * Round check marker (0.26.0, #386): finished, watched, or read. Promoted from Loft's Finished and
 * Couch's Watched buttons. The check gets heavier when on. Taps don't reach a parent row or card.
 */
export function CheckMarkerButton({ on, onToggle, label, title, className }: MarkerButtonProps) {
  return (
    <button
      type="button"
      className={classes('check-marker-btn', on, className)}
      aria-pressed={on}
      aria-label={label}
      title={title ?? label}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
    >
      <Check size={15} strokeWidth={on ? 3 : 2} aria-hidden="true" />
    </button>
  );
}

/**
 * Round bookmark marker (0.26.0, #386): saved to a list. Promoted from Loft's Readlist and Couch's
 * Watchlist buttons. `Bookmark` when off, `BookmarkCheck` when on. Taps don't reach a parent row or card.
 */
export function BookmarkMarkerButton({ on, onToggle, label, title, className }: MarkerButtonProps) {
  return (
    <button
      type="button"
      className={classes('bookmark-marker-btn', on, className)}
      aria-pressed={on}
      aria-label={label}
      title={title ?? label}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
    >
      {on ? <BookmarkCheck size={15} aria-hidden="true" /> : <Bookmark size={15} aria-hidden="true" />}
    </button>
  );
}

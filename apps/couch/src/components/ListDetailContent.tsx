import React, { useEffect } from 'react';
import { Eye, EyeOff, ListMinus, ListPlus } from 'lucide-react';
import {
  ActionMenu,
  SelectionActionBar,
  useMultiSelect,
  visibleItemsForList,
  type NamedList,
} from '@hp/shared';
import type { FollowedTitle } from '../services/follows';
import { posterUrl } from '../services/tmdb';
import { episodeLine } from '../lib/watchlistText';

interface ListDetailContentProps {
  list: NamedList;
  follows: FollowedTitle[];
  lists: NamedList[];
  onAddToLists: (key: string) => void;
  onRemoveFromLists: (key: string) => void;
  /** Bulk "Add to..." for selected titles. */
  onAddSelectedToLists: (keys: string[]) => void;
  /** Bulk remove of selected titles from this list, with Undo. */
  onRemoveSelected: (keys: string[]) => void;
  onOpen: (follow: FollowedTitle) => void;
  watchedState: (follow: FollowedTitle) => { watched: boolean; partial: string | null; caughtUp: boolean };
  onToggleWatched: (follow: FollowedTitle) => void;
  /** Reports whether multi-select is active here, so the picker can end it. */
  onSelectingChange?: (selecting: boolean, exit: () => void) => void;
}

/** The titles in one custom list, shown in the full-screen list view from Lists (#444). Rows match the Watchlist, with tap-and-hold multi-select. */
export const ListDetailContent: React.FC<ListDetailContentProps> = ({
  list,
  follows,
  lists,
  onAddToLists,
  onRemoveFromLists,
  onAddSelectedToLists,
  onRemoveSelected,
  onOpen,
  watchedState,
  onToggleWatched,
  onSelectingChange,
}) => {
  const select = useMultiSelect();
  const items = visibleItemsForList(follows, lists, list.id, (f) => f.key);
  const { prune, exit, active } = select;
  useEffect(() => prune(items.map((f) => f.key)), [items, prune]);
  useEffect(() => {
    onSelectingChange?.(active, exit);
  }, [active, exit, onSelectingChange]);
  useEffect(() => () => onSelectingChange?.(false, () => undefined), [onSelectingChange]);

  const selected = items.filter((f) => select.selectedIds.includes(f.key));
  const allWatched = selected.length > 0 && selected.every((f) => watchedState(f).watched);
  const toggleSelectedWatched = () => {
    const markWatched = !allWatched;
    for (const f of selected) {
      if (watchedState(f).watched !== markWatched) onToggleWatched(f);
    }
  };

  return (
    <>
      {items.length === 0 ? (
        <div className="panel empty-panel">No titles in this list yet.</div>
      ) : (
        <div className="watch-list">
          {items.map((f) => {
            const poster = posterUrl(f.posterPath, 'w92');
            const ws = watchedState(f);
            return (
              <div
                key={f.key}
                className={'watch-row ' + (ws.watched ? 'is-watched' : '')}
                data-watch-key={f.key}
                data-title={f.title}
                {...select.itemProps(f.key)}
              >
                <button type="button" className="watch-row-main" onClick={() => onOpen(f)}>
                  <span className="watch-thumb">
                    {poster ? <img src={poster} alt="" loading="lazy" /> : <span>{f.title.slice(0, 2).toUpperCase()}</span>}
                  </span>
                  <span className="watch-row-text">
                    <span className="watch-row-title">
                      {f.title}
                      {f.year ? <span className="muted"> ({f.year})</span> : null}
                    </span>
                    <span className="muted small">
                      {episodeLine(f)}
                      {f.lastStatus?.network ? ' • ' + f.lastStatus.network : ''}
                    </span>
                    {(ws.watched || ws.partial) && <span className="watched-tag tiny">{ws.watched ? 'Watched' : ws.partial}</span>}
                  </span>
                </button>
                <ActionMenu
                  label={'More actions for ' + f.title}
                  items={[
                    { label: 'Add to...', icon: ListPlus, onSelect: () => onAddToLists(f.key) },
                    { label: 'Remove from...', icon: ListMinus, onSelect: () => onRemoveFromLists(f.key) },
                    {
                      label: ws.watched ? 'Mark unwatched' : 'Mark watched',
                      icon: ws.watched ? EyeOff : Eye,
                      onSelect: () => onToggleWatched(f),
                    },
                  ]}
                />
              </div>
            );
          })}
        </div>
      )}
      <SelectionActionBar
        count={select.count}
        onExit={exit}
        primaryLabel="Add to..."
        onPrimary={() => onAddSelectedToLists(select.selectedIds)}
        removeLabel="Remove from this list"
        onRemove={() => {
          onRemoveSelected(select.selectedIds);
          exit();
        }}
        extraActions={
          <button
            type="button"
            className="secondary-btn icon-btn"
            aria-label={allWatched ? 'Mark unwatched' : 'Mark watched'}
            title={allWatched ? 'Mark unwatched' : 'Mark watched'}
            onClick={toggleSelectedWatched}
          >
            {allWatched ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        }
      />
    </>
  );
};

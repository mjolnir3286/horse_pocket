import React, { useEffect, useId, useMemo, useState } from 'react';
import type { FollowedTitle } from '../services/follows';
import { posterUrl } from '../services/tmdb';
import { Eye, EyeOff, ListMinus, ListPlus } from 'lucide-react';
import {
  ActionMenu,
  ALL_LISTS,
  EmptyMatches,
  ListFilterBar,
  foldSearchText,
  itemMatchesQuery,
  useMediaQuery,
  visibleItemsForList,
  type NamedList,
  type UseMultiSelectResult,
} from '@hp/shared';
import {
  applyWatchlistView,
  parseWatchlistSortKey,
  readWatchlistView,
  WATCHLIST_SORT_OPTIONS,
  WATCHLIST_TYPE_FILTERS,
  writeWatchlistView,
  type WatchlistViewState,
} from '../lib/watchlistView';
import { HideWatchedToggle } from './HideWatchedToggle';

interface WatchlistViewProps {
  follows: FollowedTitle[];
  /** Opens "Add to…" for one title. */
  onAddToLists: (key: string) => void;
  /** Opens "Remove from…" for one title. */
  onRemoveFromLists: (key: string) => void;
  lists: NamedList[];
  activeListId: string;
  onListChange: (listId: string) => void;
  select: UseMultiSelectResult;
  onOpen: (follow: FollowedTitle) => void;
  watchedState: (follow: FollowedTitle) => { watched: boolean; partial: string | null; caughtUp: boolean };
  onToggleWatched: (follow: FollowedTitle) => void;
  hideWatched: boolean;
  onHideWatchedChange: (hide: boolean) => void;
  watchNext: React.ReactNode;
  /** Header search text. Filters the loaded Watchlist by title. */
  query: string;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return 'TBA';
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export function episodeLine(f: FollowedTitle): string {
  if (f.mediaType === 'movie') return 'Movie • saved';
  if (f.untracked) return 'No TVmaze match, so no episode alerts';
  const s = f.lastStatus;
  if (!s) return 'Checking episodes…';
  if (s.next) return `Next: S${s.next.season}E${s.next.number ?? '?'} • ${formatDate(s.next.airdate)}`;
  if (s.showStatus === 'Ended') return 'Series ended';
  return 'No next episode scheduled yet';
}

export const WatchlistView: React.FC<WatchlistViewProps> = ({
  follows,
  onAddToLists,
  onRemoveFromLists,
  lists,
  activeListId,
  onListChange,
  select,
  onOpen,
  watchedState,
  onToggleWatched,
  hideWatched,
  onHideWatchedChange,
  watchNext,
  query,
}) => {
  const compactSort = useMediaQuery('(max-width: 520px)');
  const sortSelectId = useId();
  const [view, setView] = useState<WatchlistViewState>(() => readWatchlistView());

  useEffect(() => {
    writeWatchlistView(view);
  }, [view]);

  const searching = foldSearchText(query) !== '';
  const activeList = lists.find((list) => list.id === activeListId);
  // Every title once under All, or the titles on the chosen list.
  const listItems = useMemo(
    () => visibleItemsForList(follows, lists, activeList?.id ?? ALL_LISTS, (f) => f.key),
    [follows, lists, activeList]
  );
  const listName = activeList ? 'this list' : 'your Watchlist';
  const { typeFilteredCount, matchedCount, items: visible } = useMemo(
    () =>
      applyWatchlistView(
        listItems,
        view,
        hideWatched ? (f) => watchedState(f).caughtUp : undefined,
        new Date(),
        searching ? (f) => itemMatchesQuery(query, [f.title]) : undefined
      ),
    [listItems, view, hideWatched, watchedState, query, searching]
  );

  // A title that a search or filter hides is no longer selected.
  const { prune } = select;
  useEffect(() => prune(visible.map((f) => f.key)), [visible, prune]);

  return (
    <div>
      {watchNext}

      <div className="section-heading watchlist-heading">
        <div className="watchlist-heading-text">
          <h2>Your Watchlist</h2>
          <span className="section-meta">Saved on this device</span>
        </div>
      </div>

      {(follows.length > 0 || lists.length > 0) && (
        <div className="watchlist-controls">
          <ListFilterBar lists={lists} value={activeListId} onChange={onListChange} allLabel="Watchlist" />
          {follows.length > 0 && (
          <>
          <div className="chip-scroll" role="group" aria-label="Filter watchlist by type">
            {WATCHLIST_TYPE_FILTERS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                className={`filter-chip ${view.typeFilter === value ? 'active' : ''}`}
                aria-pressed={view.typeFilter === value}
                onClick={() => setView((prev) => ({ ...prev, typeFilter: value }))}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="watchlist-controls-right">
            <div className="sort-control">
              <label className="section-meta sort-label" htmlFor={sortSelectId}>
                Sort
              </label>
              <select
                id={sortSelectId}
                className="sort-select"
                value={view.sort}
                onChange={(e) => setView((prev) => ({ ...prev, sort: parseWatchlistSortKey(e.target.value) }))}
              >
                {WATCHLIST_SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {compactSort ? option.shortLabel : option.label}
                  </option>
                ))}
              </select>
            </div>
            <HideWatchedToggle hidden={hideWatched} onChange={onHideWatchedChange} />
          </div>
          </>
          )}
        </div>
      )}

      {follows.length === 0 ? (
        <div className="panel empty-panel">
          Nothing here yet. Open a show or movie and tap Add to Watchlist.
        </div>
      ) : listItems.length === 0 ? (
        <div className="panel empty-panel">Nothing on this list yet.</div>
      ) : visible.length === 0 ? (
        typeFilteredCount === 0 ? (
          <div className="panel empty-panel">
            No {view.typeFilter === 'tv' ? 'shows' : 'movies'} on {listName}.
            <button type="button" className="text-btn" onClick={() => setView((prev) => ({ ...prev, typeFilter: 'all' }))}>
              Show all
            </button>
          </div>
        ) : matchedCount === 0 ? (
          <EmptyMatches listName="Watchlist" />
        ) : (
          <div className="panel empty-panel">
            All caught up.
            <button type="button" className="text-btn" onClick={() => onHideWatchedChange(false)}>
              Show watched
            </button>
          </div>
        )
      ) : (
        <div className="watch-list">
          {visible.map((f) => {
            const poster = posterUrl(f.posterPath, 'w92');
            const ws = watchedState(f);
            return (
              <div
                key={f.key}
                className={`watch-row ${ws.watched ? 'is-watched' : ''}`}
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
                      {f.lastStatus?.network ? ` • ${f.lastStatus.network}` : ''}
                    </span>
                    {(ws.watched || ws.partial) && (
                      <span className="watched-tag tiny">{ws.watched ? 'Watched' : ws.partial}</span>
                    )}
                  </span>
                </button>
                <ActionMenu
                  label={`More actions for ${f.title}`}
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
    </div>
  );
};

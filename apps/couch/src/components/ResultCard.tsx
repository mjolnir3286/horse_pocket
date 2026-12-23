import React, { type HTMLAttributes } from 'react';
import { posterUrl, type TmdbTitle, type WatchOptions } from '../services/tmdb';
import { WatchOptionsSummary } from './WatchOptions';
import { TitleActionsMenu, type TitleListActions } from './TitleActionsMenu';

interface ResultCardProps {
  item: TmdbTitle;
  options: WatchOptions | null | undefined;
  isFollowed: boolean;
  isWatched: boolean;
  actions: TitleListActions<TmdbTitle>;
  onToggleWatched: (item: TmdbTitle) => void;
  onSelect: (item: TmdbTitle) => void;
  /** Tap-and-hold multi-select props for the card. */
  selectProps?: HTMLAttributes<HTMLDivElement>;
}

export const ResultCard: React.FC<ResultCardProps> = ({ item, options, isFollowed, isWatched, actions, onToggleWatched, onSelect, selectProps }) => {
  const poster = posterUrl(item.posterPath);
  const typeLabel = item.mediaType === 'tv' ? 'Show' : 'Movie';
  return (
    <div
      className={`title-card ${isWatched ? 'is-watched' : ''}`}
      role="button"
      tabIndex={0}
      onClick={() => onSelect(item)}
      {...selectProps}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(item);
        }
      }}
    >
      <div className="poster-tile">
        {poster ? (
          <img src={poster} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <span>{item.title.slice(0, 2).toUpperCase()}</span>
        )}
        <span className="poster-type-tag">{typeLabel}</span>
      </div>
      <div className="title-body">
        <div className="title-top">
          <h3 className="title-name">{item.title}</h3>
          <div className="card-actions">
          <TitleActionsMenu item={item} title={item.title} followed={isFollowed} watched={isWatched} actions={actions} onToggleWatched={onToggleWatched} />
          </div>
        </div>
        <div className="title-meta">
          <span>{typeLabel}</span>
          {isWatched && (
            <>
              <span>•</span>
              <span className="watched-tag">Watched</span>
            </>
          )}
          {item.year && (
            <>
              <span>•</span>
              <span>{item.year}</span>
            </>
          )}
        </div>
        {options ? (
          <WatchOptionsSummary options={options} />
        ) : (
          <div className="watch-summary muted">Tap for where to watch</div>
        )}
      </div>
    </div>
  );
};

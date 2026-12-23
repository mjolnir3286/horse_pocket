import React, { type HTMLAttributes } from 'react';
import { posterUrl, type TmdbTitle } from '../services/tmdb';
import { TitleActionsMenu, type TitleListActions } from './TitleActionsMenu';

interface PosterCardProps {
  title: TmdbTitle;
  followed: boolean;
  watched: boolean;
  onSelect: (t: TmdbTitle) => void;
  actions: TitleListActions<TmdbTitle>;
  onToggleWatched: (t: TmdbTitle) => void;
  /** Optional second muted line, e.g. "Similar to The Bear". Reserves two lines either way. */
  note?: string;
  /** Tap-and-hold multi-select props for the card (Discover). */
  selectProps?: HTMLAttributes<HTMLDivElement>;
}

/** Poster card used by Watch Next, the Discover rows, and More like this. */
export const PosterCard: React.FC<PosterCardProps> = ({ title: t, followed, watched, onSelect, actions, onToggleWatched, note, selectProps }) => {
  const poster = posterUrl(t.posterPath, 'w185');
  return (
    <div className={`watch-next-card ${watched ? 'is-watched' : ''}`} role="listitem" {...selectProps}>
      <button type="button" className="watch-next-poster" onClick={() => onSelect(t)} aria-label={`${t.title}, details`}>
        {poster ? <img src={poster} alt="" loading="lazy" /> : <span>{t.title.slice(0, 2).toUpperCase()}</span>}
      </button>
      <div className="watch-next-meta">
        <span className="watch-next-title" title={t.title}>
          {t.title}
        </span>
        <span className="muted tiny">
          {t.mediaType === 'tv' ? 'Show' : 'Movie'}
          {t.year ? ` • ${t.year}` : ''}
        </span>
        {note !== undefined && (
          <span className="muted tiny watch-next-because" title={note}>
            {note}
          </span>
        )}
      </div>
      <TitleActionsMenu
        item={t}
        title={t.title}
        followed={followed}
        watched={watched}
        actions={actions}
        onToggleWatched={onToggleWatched}
        className="watch-next-menu"
        size={16}
      />
    </div>
  );
};

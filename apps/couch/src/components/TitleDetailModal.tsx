import React, { useEffect, useId, useRef, useState } from 'react';
import { BookmarkPlus, ChevronDown, ExternalLink, Eye, EyeOff, ListMinus, ListPlus } from 'lucide-react';
import { ActionMenu, type ActionMenuItem } from '@hp/shared';
import { ModalSheet, safeHttpUrl } from '@hp/shared';
import { getTitleOverview, getWatchOptions, posterUrl, type TmdbTitle, type WatchOptions } from '../services/tmdb';
import { getTvmazeSummary, type TvmazeEpisode } from '../services/tvmaze';
import type { FollowedTitle } from '../services/follows';
import { isTitleWatched, type WatchedEntry } from '../services/watched';
import { EpisodesSection } from './EpisodesSection';
import { WatchOptionsFull } from './WatchOptions';
import { MoreLikeThis } from './MoreLikeThis';
import type { TitleListActions } from './TitleActionsMenu';
import { TopCastSection } from './TopCastSection';

/** A TMDB title, or a TVmaze-only show from the Upcoming feed (tmdbless). */
export type DetailItem = TmdbTitle & { tvmazeId?: number | null; tmdbless?: boolean; platformName?: string };

interface TitleDetailModalProps {
  item: DetailItem | null;
  follow: FollowedTitle | undefined;
  watchedEntry: WatchedEntry | undefined;
  /** Adds the title to the Watchlist (from the menu's "Add to Watchlist"). */
  onAddToWatchlist: (item: DetailItem) => void;
  /** Opens "Add to…" for this title. */
  onAddToLists: (item: DetailItem) => void;
  /** Opens "Remove from…" for this title. */
  onRemoveFromLists: (item: DetailItem) => void;
  onToggleWatched: (item: DetailItem, currentlyWatched: boolean) => void;
  onSetEpisodes: (item: DetailItem, episodes: TvmazeEpisode[], watched: boolean) => void;
  /** An episode's own checkbox was ticked (not a season's mark-all). */
  onEpisodeChecked?: () => void;
  /** More like this was opened. */
  onSimilarOpened?: () => void;
  onTvmazeResolved?: (item: DetailItem, tvmazeId: number | null) => void;
  onClose: () => void;
  onOptionsLoaded?: (item: TmdbTitle, options: WatchOptions) => void;
  /** More like this: open another title in this sheet, and its Watchlist / hide-watched state. */
  onSelectTitle?: (t: TmdbTitle) => void;
  isTitleFollowed?: (t: TmdbTitle) => boolean;
  titleActions?: TitleListActions<TmdbTitle>;
  isTitleHidden?: (t: TmdbTitle) => boolean;
  isTitleWatchedMark?: (t: TmdbTitle) => boolean;
  onToggleWatchedTitle?: (t: TmdbTitle) => void;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return 'TBA';
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

/** Collapsed-by-default section header, the same chevron toggle as Seasons & episodes (#404). */
const DetailSectionToggle: React.FC<{ label: string; open: boolean; panelId: string; onToggle: () => void }> = ({ label, open, panelId, onToggle }) => (
  <button type="button" className="episodes-head" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
    <span className="detail-section-label" style={{ margin: 0 }}>
      {label}
    </span>
    <ChevronDown size={14} className={`episodes-chevron ${open ? 'open' : ''}`} aria-hidden="true" />
  </button>
);

/**
 * Synopsis (#404): collapsed by default. When the card was opened from a list that doesn't carry the
 * overview (Upcoming, Watchlist), the overview loads the first time the section is expanded.
 */
const SynopsisSection: React.FC<{ item: DetailItem; tvmazeId: number | null }> = ({ item, tvmazeId }) => {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [fetched, setFetched] = useState<string | null | undefined>(undefined);
  const known = item.overview?.trim() ?? '';

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preserves existing state synchronization and its timing
    setOpen(false);
    setFetched(undefined);
  }, [item]);

  useEffect(() => {
    if (!open || known || fetched !== undefined) return;
    let cancelled = false;
    const load = item.tmdbless
      ? tvmazeId != null
        ? getTvmazeSummary(tvmazeId)
        : Promise.resolve('')
      : getTitleOverview(item.mediaType, item.id);
    load.then((text) => !cancelled && setFetched(text)).catch(() => !cancelled && setFetched(null));
    return () => {
      cancelled = true;
    };
  }, [open, known, fetched, item, tvmazeId]);

  const text = known || (fetched ?? '');
  return (
    <section className="episodes-section" aria-label={`Synopsis of ${item.title}`}>
      <DetailSectionToggle label="Synopsis" open={open} panelId={panelId} onToggle={() => setOpen((o) => !o)} />
      {open && (
        <div id={panelId}>
          {known || fetched !== undefined ? (
            fetched === null && !known ? (
              <p className="muted small">Synopsis is unavailable right now.</p>
            ) : text ? (
              <p className="detail-overview">{text}</p>
            ) : (
              <p className="muted small">No synopsis available.</p>
            )
          ) : (
            <p className="muted small">Loading synopsis…</p>
          )}
        </div>
      )}
    </section>
  );
};

export const TitleDetailModal: React.FC<TitleDetailModalProps> = ({
  item,
  follow,
  watchedEntry,
  onAddToWatchlist,
  onAddToLists,
  onRemoveFromLists,
  onToggleWatched,
  onSetEpisodes,
  onEpisodeChecked,
  onSimilarOpened,
  onTvmazeResolved,
  onClose,
  onOptionsLoaded,
  onSelectTitle,
  isTitleFollowed,
  titleActions,
  isTitleHidden,
  isTitleWatchedMark,
  onToggleWatchedTitle,
}) => {
  const bodyRef = useRef<HTMLDivElement>(null);
  const whereId = useId();
  const [options, setOptions] = useState<WatchOptions | null | undefined>(undefined);
  const [whereOpen, setWhereOpen] = useState(false);
  const [seasonsOpened, setSeasonsOpened] = useState(false);
  const [caughtUp, setCaughtUp] = useState<boolean | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preserves existing state synchronization and its timing
    setCaughtUp(null);
    setWhereOpen(false);
    setSeasonsOpened(false);
    setOptions(undefined);
    // Opening a title from More like this swaps the sheet's content: start at the top.
    bodyRef.current?.closest('.sheet-body')?.scrollTo?.({ top: 0 });
  }, [item]);

  // Where to watch loads only once its section (or Seasons & episodes, which falls back to the
  // show's options) is expanded, so opening a card makes no where-to-watch request (#404).
  const needOptions = whereOpen || seasonsOpened;
  useEffect(() => {
    if (!item || !needOptions) return;
    if (item.tmdbless) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- preserves existing state synchronization and its timing
      setOptions(null);
      return;
    }
    const ctrl = new AbortController();
    getWatchOptions(item.mediaType, item.id, ctrl.signal)
      .then((o) => {
        setOptions(o);
        onOptionsLoaded?.(item, o);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setOptions(null);
      });
    return () => ctrl.abort();
  }, [item, needOptions]);

  if (!item) return null;
  const poster = posterUrl(item.posterPath, 'w342');
  const isFollowed = Boolean(follow);
  const status = follow?.lastStatus;
  const watched = item.mediaType === 'tv' ? (caughtUp ?? isTitleWatched(watchedEntry)) : isTitleWatched(watchedEntry);
  const tvmazeId = item.tvmazeId ?? follow?.tvmazeId ?? watchedEntry?.tvmazeId ?? null;
  // Shows on the user's list keep the TVmaze caught-up check, so the Watched button stays accurate.
  const onList = isFollowed || Boolean(watchedEntry);
  const menuItems: ActionMenuItem[] = [
    ...(!isFollowed ? [{ label: 'Add to Watchlist', icon: BookmarkPlus, onSelect: () => onAddToWatchlist(item) }] : []),
    { label: 'Add to...', icon: ListPlus, onSelect: () => onAddToLists(item) },
    ...(isFollowed ? [{ label: 'Remove from...', icon: ListMinus, onSelect: () => onRemoveFromLists(item) }] : []),
    { label: watched ? 'Mark unwatched' : 'Mark watched', icon: watched ? EyeOff : Eye, onSelect: () => onToggleWatched(item, watched) },
  ];

  return (
    <ModalSheet
      open
      onClose={onClose}
      kicker={item.mediaType === 'tv' ? 'TV show' : 'Movie'}
      title={item.title}
      dismissStyle="x"
      className="title-detail"
      headerActions={
        <>
          <ActionMenu label={`More actions for ${item.title}`} size={18} items={menuItems} />
          <button
            type="button"
            className={`ghost-btn icon-btn detail-watched ${watched ? 'is-watched' : ''}`}
            aria-pressed={watched}
            aria-label={watched ? 'Mark unwatched' : 'Mark watched'}
            title={watched ? 'Mark unwatched' : 'Mark watched'}
            onClick={() => onToggleWatched(item, watched)}
          >
            {watched ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        </>
      }
    >
      <div ref={bodyRef} className="detail-head">
        <div className="detail-identity">
          <div className="poster-tile detail-poster">
            {poster ? <img src={poster} alt="" /> : <span>{item.title.slice(0, 2).toUpperCase()}</span>}
          </div>
          {item.year && <div className="muted small">{item.year}</div>}
        </div>
      </div>

      {item.mediaType === 'tv' && isFollowed && (
        <div className="panel compact-panel">
          {follow?.untracked ? (
            <span className="muted small">Episode alerts aren’t available: no TVmaze match for this show.</span>
          ) : status ? (
            <div className="small">
              <div>
                Next episode:{' '}
                <strong>
                  {status.next
                    ? `S${status.next.season}E${status.next.number ?? '?'} • ${formatDate(status.next.airdate)}`
                    : 'none scheduled'}
                </strong>
              </div>
              {status.previous && (
                <div className="muted">
                  Latest: S{status.previous.season}E{status.previous.number ?? '?'} “{status.previous.name}” •{' '}
                  {formatDate(status.previous.airdate)}
                </div>
              )}
            </div>
          ) : (
            <span className="muted small">Episode info loads on the next check.</span>
          )}
        </div>
      )}

      <SynopsisSection key={'synopsis-' + item.mediaType + '-' + item.id} item={item} tvmazeId={tvmazeId} />

      <section className="episodes-section" aria-label={`Where to watch ${item.title}`}>
        <DetailSectionToggle label="Where to watch (US)" open={whereOpen} panelId={whereId} onToggle={() => setWhereOpen((o) => !o)} />
        {whereOpen && (
          <div id={whereId}>
            {item.tmdbless ? (
              <p className="muted small">
                {item.platformName ? `Announced for ${item.platformName}. ` : ''}Full where-to-watch needs a TMDB match; search it in Discover.
              </p>
            ) : (
              <WatchOptionsFull options={options} />
            )}
            {safeHttpUrl(options?.link) && (
              <a className="fineprint-link" href={safeHttpUrl(options?.link) ?? undefined} target="_blank" rel="noopener noreferrer">
                More options on TMDB <ExternalLink size={11} />
              </a>
            )}
            <p className="fineprint">Where-to-watch data by JustWatch, via TMDB. Availability can change.</p>
          </div>
        )}
      </section>

      {/* Top cast (#50): the header always shows; the cast loads when it is expanded (#404). */}
      <TopCastSection key={'cast-' + item.mediaType + '-' + item.id} item={item} tvmazeId={tvmazeId} />

      {item.mediaType === 'tv' && (
        <EpisodesSection
          key={`${item.mediaType}-${item.id}-${tvmazeId ?? 'x'}`}
          title={item.title}
          tmdbId={item.tmdbless ? null : item.id}
          tvmazeId={tvmazeId}
          entry={watchedEntry}
          showOptions={options}
          preloadEpisodes={onList}
          onExpanded={() => setSeasonsOpened(true)}
          onTvmazeResolved={(id) => onTvmazeResolved?.(item, id)}
          onSetEpisodes={(eps, w) => onSetEpisodes(item, eps, w)}
          onEpisodeChecked={onEpisodeChecked}
          onCaughtUp={setCaughtUp}
        />
      )}

      {!item.tmdbless && onSelectTitle && titleActions && onToggleWatchedTitle && (
        <MoreLikeThis
          mediaType={item.mediaType}
          id={item.id}
          title={item.title}
          isHidden={isTitleHidden ?? (() => false)}
          isFollowed={isTitleFollowed ?? (() => false)}
          isWatched={isTitleWatchedMark ?? (() => false)}
          actions={titleActions}
          onToggleWatched={onToggleWatchedTitle}
          onSelect={onSelectTitle}
          onOpened={onSimilarOpened}
        />
      )}

    </ModalSheet>
  );
};

import React, { useEffect, useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { getTopCast, type CastMember } from '../services/cast';
import type { DetailItem } from './TitleDetailModal';

/** How many billed actors the row shows (issue #50: the top 10 to 12). */
export const TOP_CAST_LIMIT = 12;

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

/**
 * "Top cast" on the title info page (#50): collapsed by default, like Seasons & episodes.
 * The header always shows as soon as the card opens, and the cast list loads (from the 24-hour cache
 * when present) the first time it is expanded, so nothing pops in late (#404). Photos load only once
 * it is opened. Tapping an actor does nothing.
 */
export const TopCastSection: React.FC<{ item: DetailItem; tvmazeId: number | null }> = ({ item, tvmazeId }) => {
  const [open, setOpen] = useState(false);
  const [cast, setCast] = useState<CastMember[] | null | undefined>(undefined);
  const panelId = useId();
  const tmdbless = Boolean(item.tmdbless);
  const { mediaType, id } = item;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preserves existing state synchronization and its timing
    setOpen(false);
    setCast(undefined);
  }, [mediaType, id, tmdbless, tvmazeId]);

  // Load the cast only once the section is opened (#404).
  useEffect(() => {
    if (!open || cast !== undefined) return;
    let cancelled = false;
    getTopCast({ mediaType, id, tmdbless, tvmazeId })
      .then((list) => !cancelled && setCast(list))
      .catch(() => !cancelled && setCast(null));
    return () => {
      cancelled = true;
    };
  }, [open, cast, mediaType, id, tmdbless, tvmazeId]);

  const shown = (cast ?? []).slice(0, TOP_CAST_LIMIT);

  return (
    <section className="episodes-section" aria-label={'Top cast of ' + item.title}>
      <button type="button" className="episodes-head" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((o) => !o)}>
        <span className="detail-section-label" style={{ margin: 0 }}>
          Top cast
        </span>
        <ChevronDown size={14} className={'episodes-chevron ' + (open ? 'open' : '')} aria-hidden="true" />
      </button>
      {open && (
        <div id={panelId}>
          {cast === undefined ? (
            <p className="muted small">Loading cast…</p>
          ) : cast === null ? (
            <p className="muted small">Cast is unavailable right now.</p>
          ) : shown.length === 0 ? (
            <p className="muted small">No cast listed.</p>
          ) : (
          <div className="title-row" role="list" aria-label="Top cast" tabIndex={0}>
          {shown.map((c, i) => (
            <div key={c.name + '-' + i} className="watch-next-card" role="listitem">
              <div className="watch-next-poster">
                {c.photo ? <img src={c.photo} alt={c.name} loading="lazy" /> : <span aria-hidden="true">{initials(c.name)}</span>}
              </div>
              <div className="watch-next-meta">
                <span className="watch-next-title" title={c.name}>
                  {c.name}
                </span>
                {c.character && (
                  <span className="muted tiny" title={c.character}>
                    {c.character}
                  </span>
                )}
              </div>
            </div>
          ))}
          </div>
          )}
        </div>
      )}
    </section>
  );
};

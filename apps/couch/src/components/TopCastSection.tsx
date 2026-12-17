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
 * The cast list loads when the page opens, so the section can hide itself when there is no cast;
 * photos load only once it is opened. Tapping an actor does nothing.
 */
export const TopCastSection: React.FC<{ item: DetailItem; tvmazeId: number | null }> = ({ item, tvmazeId }) => {
  const [open, setOpen] = useState(false);
  const [cast, setCast] = useState<CastMember[] | null | undefined>(undefined);
  const panelId = useId();
  const tmdbless = Boolean(item.tmdbless);
  const { mediaType, id } = item;

  useEffect(() => {
    setOpen(false);
    setCast(undefined);
    let cancelled = false;
    getTopCast({ mediaType, id, tmdbless, tvmazeId })
      .then((list) => !cancelled && setCast(list))
      .catch(() => !cancelled && setCast(null));
    return () => {
      cancelled = true;
    };
  }, [mediaType, id, tmdbless, tvmazeId]);

  if (!cast || cast.length === 0) return null;
  const shown = cast.slice(0, TOP_CAST_LIMIT);

  return (
    <section className="episodes-section" aria-label={'Top cast of ' + item.title}>
      <button type="button" className="episodes-head" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((o) => !o)}>
        <span className="detail-section-label" style={{ margin: 0 }}>
          Top cast
        </span>
        <ChevronDown size={14} className={'episodes-chevron ' + (open ? 'open' : '')} aria-hidden="true" />
      </button>
      {open && (
        <div id={panelId} className="title-row" role="list" aria-label="Top cast" tabIndex={0}>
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
    </section>
  );
};

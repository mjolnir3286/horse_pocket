import { MousePointer2, Share2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { useBackToClose, useBodyScrollLock, useFocusTrap } from '@hp/shared';
import { BUGS_PER_APP, EDITIONS, GENRES } from '../lib/config';
import { appRates, bucketFraction, ciCount, formatRate } from '../lib/economy';
import type { App, GameState } from '../lib/types';
import { Toy } from './Toys';

/** Stable, scattered positions for an app's bugs; a new edition brings new ones. */
function bugSpot(seed: string, i: number): { left: string; top: string } {
  let h = 2166136261;
  for (const c of seed + i) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return { left: 4 + (h % 86) + '%', top: 8 + ((h >>> 9) % 82) + '%' };
}

export function BetaTest({ game, app, now, onClose, onBug, onTarget }: { game: GameState; app: App; now: number; onClose: () => void; onBug: (bug: number) => void; onTarget: (ci: number) => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const [squashed, setSquashed] = useState<number | null>(null);
  useBackToClose(true, onClose);
  useBodyScrollLock(true);
  useFocusTrap(true, panel, onClose);
  const rates = appRates(game, app, now);
  const fraction = app.edition >= 3 ? 1 : bucketFraction(game, app.id);
  return (
    <div className="vc-modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panel} className="vc-beta" role="dialog" aria-modal="true" aria-label={app.name}>
        <div className="vc-beta-head">
          <strong>{app.name}</strong>
          <span className={'vc-pill e' + app.edition}>BitSoft {EDITIONS[app.edition]}</span>
          <small>{GENRES[app.genre].styles[app.style]}</small>
          <button type="button" className="vc-round" aria-label="Close" onClick={onClose}><X size={16} aria-hidden="true" /></button>
        </div>
        <div className={'vc-frame skin-' + app.edition}>
          <div className="vc-titlebar"><span>{app.name}</span><i /><i /><i /></div>
          <div className="vc-toy">
            <Toy genre={app.genre} style={app.style} />
          </div>
          {Array.from({ length: BUGS_PER_APP }, (_, i) =>
            app.bugsFound.includes(i) ? null : (
              <button key={i} type="button" className="vc-bug" aria-label="Bug" style={bugSpot(app.id + app.edition, i)} onClick={() => { setSquashed(i); onBug(i); }}>
                <svg viewBox="0 0 8 8" width="14" height="14" shapeRendering="crispEdges" aria-hidden="true">
                  <path fill="currentColor" d="M3 1h2v1H3zM2 2h4v4H2zM3 6h2v1H3zM0 2h2v1H0zM6 2h2v1H6zM0 4h2v1H0zM6 4h2v1H6zM1 6h1v1H1zM6 6h1v1H6z" />
                </svg>
              </button>
            )
          )}
          {squashed !== null && app.freeBoost && <p className="vc-toast-mini" role="status">Free boost earned</p>}
          <div className="vc-stamp">BitSoft {EDITIONS[app.edition]}</div>
        </div>
        <div className="vc-beta-foot">
          <span className="vc-pop">
            <small>Popularity</small>
            <span>
              <MousePointer2 size={12} aria-label="Clicks per second" />{formatRate(rates.clicks)}/s
              <Share2 size={12} aria-label="Shares per second" />{formatRate(rates.shares)}/s
            </span>
          </span>
          <span className="vc-target">
            <span>
              {Array.from({ length: ciCount(game) }, (_, ci) => (
                <button key={ci} type="button" disabled={app.edition >= 3} aria-pressed={game.cis[ci]?.target === app.id} onClick={() => onTarget(ci)}>
                  {ciCount(game) === 1 ? 'Target CI' : 'CI ' + (ci + 1)}
                </button>
              ))}
            </span>
            <span className="vc-prog"><em style={{ width: fraction * 100 + '%' }} /></span>
            <small>{app.edition >= 3 ? 'Latest edition' : `${Math.floor(fraction * 100)}% → BitSoft ${EDITIONS[app.edition + 1]}`}</small>
          </span>
        </div>
      </div>
    </div>
  );
}

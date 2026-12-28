import { X } from 'lucide-react';
import { useRef } from 'react';
import { useBackToClose, useBodyScrollLock, useFocusTrap } from '@hp/shared';
import { EDITIONS, GENRES } from '../lib/config';
import { formatHud } from '../lib/economy';
import type { App, GameState } from '../lib/types';
import { Toy } from './Toys';

const BUG_PATH = 'M3 1h2v1H3zM2 2h4v4H2zM3 6h2v1H3zM0 2h2v1H0zM6 2h2v1H6zM0 4h2v1H0zM6 4h2v1H6zM1 6h1v1H1zM6 6h1v1H6z';

export function AppView({ app, now, onClose, onBoostBug, onStarBug }: {
  game: GameState;
  app: App;
  now: number;
  onClose: () => void;
  onBoostBug: () => void;
  onStarBug: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useBackToClose(true, onClose);
  useBodyScrollLock(true);
  useFocusTrap(true, panel, onClose);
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
          <div className="vc-toy"><Toy genre={app.genre} style={app.style} /></div>
          {app.boostBug && (
            <button type="button" className="vc-bug vc-boost-bug" aria-label="Boost bug" style={{ left: '70%', top: '20%' }} onClick={onBoostBug}>
              <svg viewBox="0 0 8 8" width="22" height="22" shapeRendering="crispEdges" aria-hidden="true"><path fill="currentColor" d={BUG_PATH} /></svg>
            </button>
          )}
          {app.starBug && (
            <button type="button" className="vc-bug vc-star-bug" aria-label="Star bug" style={{ left: '20%', top: '60%' }} onClick={onStarBug}>
              <svg viewBox="0 0 8 8" width="22" height="22" shapeRendering="crispEdges" aria-hidden="true"><path fill="#facc15" d={BUG_PATH} /></svg>
              <span aria-hidden="true">★</span>
            </button>
          )}
          <div className="vc-stamp">BitSoft {EDITIONS[app.edition]}</div>
        </div>
        <div className="vc-beta-foot">
          <span>Waiting Tokens: {formatHud(app.pending)}</span>
          {app.boostUntil > now && <span>Boost: ×2 Tokens</span>}
        </div>
      </div>
    </div>
  );
}

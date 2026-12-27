import { MousePointer2, Share2, X } from 'lucide-react';
import { useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { useBackToClose, useBodyScrollLock, useFocusTrap } from '@hp/shared';
import { BUGS_PER_APP, EDITIONS, GENRES, SHARE_BUG_REWARD } from '../lib/config';
import { appRates, bucketFraction, ciCount, formatRate } from '../lib/economy';
import type { App, GameState } from '../lib/types';
import { Toy } from './Toys';

/** Stable, scattered positions for an app's bugs; a new edition brings new ones. */
function bugSpot(seed: string, i: number): { left: string; top: string } {
  let h = 2166136261;
  for (const c of seed + i) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return { left: 4 + (h % 86) + '%', top: 8 + ((h >>> 9) % 82) + '%' };
}

/** Deterministic crawl offset & timing per Share bug so they wander independently. */
function shareBugStyle(seed: string, i: number): CSSProperties {
  let h = 2166136261;
  for (const c of seed + ':s:' + i) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const left = 10 + (h % 74);
  const top = 14 + ((h >>> 8) % 68);
  const dx = ((h >>> 16) % 41) - 20;
  const dy = ((h >>> 22) % 33) - 16;
  const dur = 4.2 + ((h >>> 4) % 35) / 10;
  const delay = -(((h >>> 12) % 40) / 10);
  return {
    left: left + '%',
    top: top + '%',
    '--crawl-x': dx + 'px',
    '--crawl-y': dy + 'px',
    animationDuration: dur + 's',
    animationDelay: delay + 's',
  } as CSSProperties;
}

const BUG_PATH = 'M3 1h2v1H3zM2 2h4v4H2zM3 6h2v1H3zM0 2h2v1H0zM6 2h2v1H6zM0 4h2v1H0zM6 4h2v1H6zM1 6h1v1H1zM6 6h1v1H6z';

interface SharePop {
  id: number;
  amount: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
}

export function BetaTest({ game, app, now, onClose, onBug, onShareBug, onBoostBug, onTarget }: {
  game: GameState;
  app: App;
  now: number;
  onClose: () => void;
  onBug: (bug: number) => void;
  onShareBug: () => void;
  onBoostBug: () => void;
  onTarget: (ci: number) => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pops, setPops] = useState<SharePop[]>([]);
  const nextPop = useRef(1);
  useBackToClose(true, onClose);
  useBodyScrollLock(true);
  useFocusTrap(true, panel, onClose);
  const rates = appRates(game, app, now);
  const fraction = app.edition >= 3 ? 1 : bucketFraction(game, app.id);
  const shareReward = SHARE_BUG_REWARD[app.edition] ?? SHARE_BUG_REWARD[0];
  const hasBoostBug = game.boostBugAppId === app.id;

  const tapShareBug = (e: MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const hud = document.querySelector('[data-hud="shares"]')?.getBoundingClientRect();
    const dx = hud ? hud.left + hud.width / 2 - x : 0;
    const dy = hud ? hud.top + hud.height / 2 - y : -120;
    const id = nextPop.current++;
    setPops((list) => [...list, { id, amount: shareReward, x, y, dx, dy }]);
    window.setTimeout(() => setPops((list) => list.filter((p) => p.id !== id)), 700);
    onShareBug();
  };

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
              <button key={'l-' + i} type="button" className="vc-bug" aria-label="Bug" style={bugSpot(app.id + app.edition, i)} onClick={() => {
                if (app.bugsFound.length + 1 >= BUGS_PER_APP) setToast('Free boost earned');
                onBug(i);
              }}>
                <svg viewBox="0 0 8 8" width="14" height="14" shapeRendering="crispEdges" aria-hidden="true">
                  <path fill="currentColor" d={BUG_PATH} />
                </svg>
              </button>
            )
          )}
          {Array.from({ length: app.shareBugs }, (_, i) => (
            <button key={'s-' + i} type="button" className="vc-bug vc-share-bug" aria-label="Share bug" style={shareBugStyle(app.id, i)} onClick={tapShareBug}>
              <svg viewBox="0 0 8 8" width="14" height="14" shapeRendering="crispEdges" aria-hidden="true">
                <path fill="currentColor" d={BUG_PATH} />
              </svg>
            </button>
          ))}
          {hasBoostBug && (
            <button type="button" className="vc-bug vc-boost-bug" aria-label="Shadow bug" style={bugSpot(app.id + ':boost', app.edition)} onClick={() => {
              setToast('Saved free boost earned');
              onBoostBug();
            }}>
              <svg viewBox="0 0 8 8" width="22" height="22" shapeRendering="crispEdges" aria-hidden="true">
                <path fill="currentColor" d={BUG_PATH} />
              </svg>
              <i className="vc-sparkle" aria-hidden="true" />
            </button>
          )}
          {toast && <p className="vc-toast-mini" role="status">{toast}</p>}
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
      {pops.map((p) => (
        <span key={p.id} className="vc-share-pop" aria-hidden="true" style={{ left: p.x, top: p.y, '--dx': p.dx + 'px', '--dy': p.dy + 'px' } as CSSProperties}>
          +{p.amount}
        </span>
      ))}
    </div>
  );
}

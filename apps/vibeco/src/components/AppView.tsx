import { Hexagon, X, Zap } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type SyntheticEvent } from 'react';
import { useBackToClose, useBodyScrollLock, useFocusTrap } from '@hp/shared';
import { BUGS_PER_APP, EDITIONS, GENRES, TOKEN_BUG_REWARD } from '../lib/config';
import { formatHud } from '../lib/economy';
import type { App } from '../lib/types';
import { Toy } from './Toys';

/** Deterministic crawl offset & timing per Token bug so they wander independently. */
function tokenBugStyle(seed: string, i: number): CSSProperties {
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

interface TokenPop {
  id: number;
  amount: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  icon: boolean;
}

/** Stable, scattered positions for an app's bugs; a new edition brings new ones. */
function bugSpot(seed: string, i: number): { left: string; top: string } {
  let h = 2166136261;
  for (const c of seed + i) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return { left: 4 + (h % 86) + '%', top: 8 + ((h >>> 9) % 82) + '%' };
}

const BUG_PATH = 'M3 1h2v1H3zM2 2h4v4H2zM3 6h2v1H3zM0 2h2v1H0zM6 2h2v1H6zM0 4h2v1H0zM6 4h2v1H6zM1 6h1v1H1zM6 6h1v1H6z';

export function AppView({ app, now, onClose, onBoostBug, onStarBug, onBug, onTokenBug, onCollect }: {
  app: App;
  now: number;
  onClose: () => void;
  onBoostBug: () => void;
  onStarBug: () => void;
  onBug: (bug: number) => void;
  onTokenBug: () => number;
  onCollect: () => number;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const balance = useRef<HTMLDivElement>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const showToast = (text: string) => {
    window.clearTimeout(toastTimer.current);
    setToast(text);
    toastTimer.current = window.setTimeout(() => setToast(null), 2500);
  };
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);
  const [pops, setPops] = useState<TokenPop[]>([]);
  const nextPop = useRef(1);
  const popTimers = useRef(new Set<number>());
  useEffect(() => {
    const timers = popTimers.current;
    return () => {
      for (const id of timers) window.clearTimeout(id);
      timers.clear();
    };
  }, []);
  const tokenReward = TOKEN_BUG_REWARD[app.edition] ?? TOKEN_BUG_REWARD[0];
  const showTokenPop = (control: Element, amount: number, icon = false) => {
    const r = control.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const hud = document.querySelector('[data-hud="tokens"]')?.getBoundingClientRect();
    const dx = hud ? hud.left + hud.width / 2 - x : 0;
    const dy = hud ? hud.top + hud.height / 2 - y : -120;
    const id = nextPop.current++;
    setPops((list) => [...list, { id, amount, x, y, dx, dy, icon }]);
    const timer = window.setTimeout(() => {
      popTimers.current.delete(timer);
      setPops((list) => list.filter((p) => p.id !== id));
    }, 700);
    popTimers.current.add(timer);
  };
  const [tokenBugs, setTokenBugs] = useState(() => ({
    count: app.tokenBugs,
    slots: Array.from({ length: app.tokenBugs }, (_, i) => i),
  }));
  if (app.tokenBugs > tokenBugs.count) {
    const slots = [...tokenBugs.slots];
    while (slots.length < app.tokenBugs) {
      let slot = 0;
      while (slots.includes(slot)) slot++;
      slots.push(slot);
    }
    setTokenBugs({ count: app.tokenBugs, slots });
  }
  const tapTokenBug = (e: SyntheticEvent<HTMLButtonElement>, slot: number) => {
    showTokenPop(e.currentTarget, tokenReward);
    onTokenBug();
    setTokenBugs((prev) => ({ count: prev.count - 1, slots: prev.slots.filter((s) => s !== slot) }));
  };
  const collectFromToy = (e: SyntheticEvent<HTMLDivElement>, selector: string) => {
    const control = (e.target as Element).closest(selector);
    if (!control || !e.currentTarget.contains(control)) return;
    const got = onCollect();
    if (got > 0) showTokenPop(balance.current!, got, true);
  };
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
        <div className={'vc-frame skin-' + app.edition + ' appcolor-' + app.colorTheme}>
          <div className="vc-titlebar">
            <span>{app.name}</span>
            {app.boostUntil > now && <div className="vc-titlebar-boost" role="img" aria-label="Boost: ×2 Tokens"><Zap size={11} aria-hidden="true" />×2</div>}
            <div ref={balance} className="vc-titlebar-tokens" role="img" aria-label={'Waiting Tokens ' + formatHud(app.pending)}><Hexagon size={12} aria-hidden="true" />{formatHud(app.pending)}</div>
            <i /><i /><i />
          </div>
          <div className="vc-toy"
            onClickCapture={(e) => collectFromToy(e, 'button, label:has(input[type="checkbox"])')}
            onChangeCapture={(e) => collectFromToy(e, 'input')}
            onPointerDownCapture={(e) => collectFromToy(e, '.toy-pads button, .toy-canvas')}
            onKeyDownCapture={(e) => {
              if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') collectFromToy(e, 'button');
            }}
          ><Toy genre={app.genre} style={app.style} /></div>
          {Array.from({ length: BUGS_PER_APP }, (_, i) =>
            app.bugsFound.includes(i) ? null : (
              <button key={'l-' + i} type="button" className="vc-bug" aria-label="Bug" style={bugSpot(app.id + app.edition, i)} onClick={() => {
                if (app.bugsFound.length + 1 >= BUGS_PER_APP) showToast('Free boost earned');
                onBug(i);
              }}>
                <svg viewBox="0 0 8 8" width="14" height="14" shapeRendering="crispEdges" aria-hidden="true">
                  <path fill="currentColor" d={BUG_PATH} />
                </svg>
              </button>
            )
          )}
          {tokenBugs.slots.map((i) => (
            <button key={'t-' + i} type="button" className="vc-bug vc-token-bug" aria-label="Token bug" style={tokenBugStyle(app.id, i)} onClick={(e) => tapTokenBug(e, i)}>
              <svg viewBox="0 0 8 8" width="14" height="14" shapeRendering="crispEdges" aria-hidden="true">
                <path fill="currentColor" d={BUG_PATH} />
              </svg>
            </button>
          ))}
          {app.boostBug && (
            <button type="button" className="vc-bug vc-boost-bug" aria-label="Boost bug" style={{ left: '70%', top: '20%' }} onClick={() => {
              showToast('Saved free boost earned');
              onBoostBug();
            }}>
              <svg viewBox="0 0 8 8" width="22" height="22" shapeRendering="crispEdges" aria-hidden="true"><path fill="currentColor" d={BUG_PATH} /></svg>
              <i className="vc-sparkle" aria-hidden="true" />
            </button>
          )}
          {app.starBug && (
            <button type="button" className="vc-bug vc-star-bug" aria-label="Star bug" style={{ left: '20%', top: '60%' }} onClick={onStarBug}>
              <svg viewBox="0 0 8 8" width="22" height="22" shapeRendering="crispEdges" aria-hidden="true">
                <defs>
                  <linearGradient id="vc-star-bug-metal" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#f8fafc" />
                    <stop offset="0.45" stopColor="#94a3b8" />
                    <stop offset="0.72" stopColor="#e2e8f0" />
                    <stop offset="1" stopColor="#cbd5e1" />
                  </linearGradient>
                </defs>
                <path fill="url(#vc-star-bug-metal)" stroke="#1e293b" strokeWidth="0.45" d={BUG_PATH} />
              </svg>
              <i className="vc-star-sparkle" aria-hidden="true" />
            </button>
          )}
          {toast && <p className="vc-toast-mini" role="status">{toast}</p>}
          <div className="vc-stamp">BitSoft {EDITIONS[app.edition]}</div>
        </div>
      </div>
      {pops.map((p) => (
        <span key={p.id} className="vc-token-pop" aria-hidden="true" style={{ left: p.x, top: p.y, '--dx': p.dx + 'px', '--dy': p.dy + 'px' } as CSSProperties}>
          {p.icon ? <Hexagon size={18} aria-hidden="true" color="#5eead4" /> : '+' + formatHud(p.amount)}
        </span>
      ))}
    </div>
  );
}

import { CornerDownLeft } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { fillRates } from '../lib/cascade';
import { BLUR_RATE, BOT_COLORS, BOT_NAMES, EDITIONS, HOLD_REPEAT_MS, STAGES } from '../lib/config';
import { botsPaused, bucketBars, bucketCaps, bucketDone, bucketFraction, ciCount, crewInput, crewOn, formatRate, stageGains } from '../lib/economy';
import { canBuild } from '../lib/engine';
import { smoothFractions } from '../lib/smoothBars';
import type { GameState } from '../lib/types';

const SPINNER = ['|', '/', '−', '\\'] as const;

function bar(fraction: number) {
  return Array.from({ length: 20 }, (_, i) => <b key={i} className={i < Math.floor(fraction * 20 + 1e-6) ? 'on' : ''} />);
}

function renderLogLine(line: string, key: number): ReactNode {
  const colon = line.indexOf(': ');
  if (colon > 0) {
    const botIdx = BOT_NAMES.indexOf(line.slice(0, colon));
    if (botIdx >= 0) {
      const color = BOT_COLORS[botIdx % BOT_COLORS.length]!;
      return (
        <span key={key} className="vc-log-line">
          <span className="vc-log-bot" style={{ color }}>{line.slice(0, colon + 1)}</span>
          {line.slice(colon + 1)}
          {'\n'}
        </span>
      );
    }
  }
  return <span key={key} className="vc-log-line">{'> ' + line + '\n'}</span>;
}

export function Terminal({ game, now, ci, focus, skin, onCi, onFocus, onRetarget, onEnter, onShip, onUpdate, onAutoAssign, onToggleAutoUpdate, onToggleAutoRetarget }: {
  game: GameState;
  now: number;
  ci: number;
  focus: number | null;
  skin: number;
  onCi: (ci: number) => void;
  onFocus: (stage: number) => void;
  onRetarget: (target: string) => void;
  onEnter: (heldRepeat?: boolean) => void;
  onShip: () => void;
  onUpdate: (id: string) => void;
  onAutoAssign: () => void;
  onToggleAutoUpdate: () => void;
  onToggleAutoRetarget: () => void;
}) {
  const logRef = useRef<HTMLPreElement>(null);
  const hold = useRef<{ timer: number; repeat: number; pointerId: number } | null>(null);
  const held = useRef(false);
  const [tapActiveUntil, setTapActiveUntil] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const stopHold = () => {
    if (!hold.current) return;
    window.clearTimeout(hold.current.timer);
    window.clearInterval(hold.current.repeat);
    hold.current = null;
  };
  useEffect(() => {
    window.addEventListener('blur', stopHold);
    return () => {
      window.removeEventListener('blur', stopHold);
      stopHold();
    };
  }, []);

  const fireEnter = (heldRepeat?: boolean) => {
    setTapActiveUntil(Date.now() + 600);
    onEnter(heldRepeat);
  };

  const keyRepeat = game.qol.keyRepeat;
  const enterDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!keyRepeat || e.button !== 0) return;
    held.current = false;
    stopHold();
    e.currentTarget.setPointerCapture(e.pointerId);
    const h = { timer: 0, repeat: 0, pointerId: e.pointerId };
    h.timer = window.setTimeout(() => {
      held.current = true;
      fireEnter();
      h.repeat = window.setInterval(() => fireEnter(true), HOLD_REPEAT_MS);
    }, 350);
    hold.current = h;
  };
  const enterEnd = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (hold.current && e.pointerId !== hold.current.pointerId) return;
    stopHold();
  };
  const enterClick = () => {
    if (held.current) {
      held.current = false;
      return;
    }
    fireEnter();
  };
  const target = game.cis[ci]?.target ?? 'new';
  const app = game.apps.find((a) => a.id === target);
  const caps = bucketCaps(game, target);
  const bars = bucketBars(game, target);
  const open = canBuild(game, target);
  const full = open && bucketDone(game, target);
  const fractions = caps.map((cap, i) => (full || !open ? (open || app ? 1 : 0) : Math.min(1, bars[i]! / cap)));
  const shown = full || !open ? fractions : smoothFractions(bars, caps);
  const deployFraction = open ? (full ? 1 : bucketFraction(game, target)) : (app ? 1 : 0);
  // Bots only: a bar that fills too fast to read draws solid with its rate instead.
  const crew = crewOn(game, ci, now);
  const running = open && !full && crew.length > 0 && !botsPaused(game);
  const working = open && !full && (running || now < tapActiveUntil);
  const spinner = reducedMotion || !working ? SPINNER[0] : SPINNER[Math.floor(now / 250) % SPINNER.length]!;
  const rates = running ? fillRates(crewInput(game, crew), stageGains(game, crew)) : [];
  const logKey = game.log.length + (game.log[game.log.length - 1] ?? '');
  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [logKey]);
  const idleBots = game.bots.some((b) => b.ci === null && b.retrainUntil <= now);
  return (
    <div className="vc-terminal">
      <div className={`vc-crt skin-${game.unlocks.skin >= 0 ? game.unlocks.skin : skin}`}>
        <div className="vc-crt-screen mono">
          {ciCount(game) > 1 && (
            <div className="vc-ci-tabs" role="tablist">
              {Array.from({ length: ciCount(game) }, (_, i) => (
                <button key={i} type="button" role="tab" aria-selected={i === ci} onClick={() => onCi(i)}>CI {i + 1}</button>
              ))}
            </div>
          )}
          <label className="vc-crt-target">
            <span>CI</span>
            <select value={target} onChange={(e) => onRetarget(e.target.value)} aria-label="CI target">
              <option value="new">New App</option>
              {game.apps.map((a) => (
                <option key={a.id} value={a.id}>{a.name}{a.edition < 3 ? ` → ${EDITIONS[a.edition + 1]}` : ' (latest)'}</option>
              ))}
            </select>
          </label>
          <ul className="vc-stages">
            {STAGES.map((s, i) => {
              const rate = rates[i] ?? 0;
              const blur = rate >= BLUR_RATE;
              return (
                <li key={s.id}>
                  <button type="button" className={(open && !full && !blur && shown[i]! < 1 - 1e-6 ? 'now ' : '') + (i === focus ? 'focus' : '')} onClick={() => onFocus(i)}>
                    <span className={'vc-cells' + (blur ? ' blur' : '')} aria-hidden="true">[<span>{bar(blur ? 1 : shown[i]!)}</span>]</span>
                    <span className="nm">{s.name}</span>
                    {blur && <span className="pc">{formatRate(rate) + '/s'}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          <pre ref={logRef} className="vc-console" role="log" aria-label="Console log">
            {!open
              ? (app ? '> this app is on the latest BitSoft' : '> no free app slot\n> add one in Upgrades')
              : full
                ? '> build complete\n> ready to ship'
                : game.log.length === 0
                  ? '> ready ▌'
                  : <>{game.log.map((l, i) => renderLogLine(l, i))}{'▌'}</>}
          </pre>
          <div className="vc-deploy-bar" role="progressbar" aria-label="Deploy progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(deployFraction * 100)}>
            <span className="vc-deploy-spin" aria-hidden="true">{spinner}</span>
            <span className="vc-deploy-track"><em style={{ width: `${deployFraction * 100}%` }} /></span>
          </div>
        </div>
        <div className="vc-bezel"><span>BitSoft {EDITIONS[game.unlocks.skin >= 0 ? game.unlocks.skin : skin]}</span><i>PWR</i></div>
      </div>
      {(game.qol.autoUpdate || game.qol.autoRetarget || (game.qol.autoAssign && idleBots)) && (
        <div className="vc-quick" role="toolbar" aria-label="CI actions">
          {game.qol.autoUpdate && (
            <button type="button" role="switch" aria-checked={game.autoUpdateOn} className="vc-quick-btn" onClick={onToggleAutoUpdate}>
              Auto-Update <i className={'vc-toggle' + (game.autoUpdateOn ? ' on' : '')} aria-hidden="true" />
            </button>
          )}
          {game.qol.autoRetarget && (
            <button type="button" role="switch" aria-checked={game.autoRetargetOn} className="vc-quick-btn" onClick={onToggleAutoRetarget}>
              Auto-Retarget <i className={'vc-toggle' + (game.autoRetargetOn ? ' on' : '')} aria-hidden="true" />
            </button>
          )}
          {game.qol.autoAssign && idleBots && (
            <button type="button" className="vc-quick-btn" onClick={onAutoAssign}>Auto-Assign</button>
          )}
        </div>
      )}
      {full ? (
        <button type="button" className="vc-enter" onClick={() => (app ? onUpdate(app.id) : onShip())}>
          {app ? `Update to BitSoft ${EDITIONS[app.edition + 1]}` : 'Ship it!'}
        </button>
      ) : (
        <button type="button" className="vc-enter" data-tut="enter" disabled={!open} onClick={enterClick}
          onPointerDown={enterDown} onPointerUp={enterEnd} onPointerCancel={enterEnd} onLostPointerCapture={enterEnd} onContextMenu={(e) => keyRepeat && e.preventDefault()}>
          [ <CornerDownLeft size={18} aria-hidden="true" /> ENTER ]
        </button>
      )}
    </div>
  );
}

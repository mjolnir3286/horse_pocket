import { useEffect, useRef, useState, type MouseEvent, type RefObject } from 'react';
import { newGame } from '../lib/state';
import { TUTORIAL } from '../lib/tutorial';
import type { GameState } from '../lib/types';
import { Header, Toolbar } from './Chrome';
import { Portal } from './Portal';
import { Terminal } from './Terminal';
import { Upgrades } from './Upgrades';

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const noop = () => {};

/** Dims everything but the slide's target and blocks other taps. */
function Coach({ root, target, text }: { root: RefObject<HTMLDivElement | null>; target: string; text: string }) {
  const [box, setBox] = useState<Box | null>(null);
  useEffect(() => {
    let scrolled = false;
    const measure = () => {
      const el = root.current?.querySelector(`[data-tut="${target}"]`);
      if (el && !scrolled) { el.scrollIntoView({ block: 'nearest' }); scrolled = true; }
      if (!el) return setBox(null);
      const r = el.getBoundingClientRect();
      setBox((old) => (old && old.top === r.top && old.left === r.left && old.width === r.width && old.height === r.height ? old : { top: r.top, left: r.left, width: r.width, height: r.height }));
    };
    measure();
    const timer = window.setInterval(measure, 150);
    window.addEventListener('resize', measure);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('resize', measure);
    };
  }, [root, target]);

  if (!box) {
    return (
      <div className="vc-tip loose">
        <p>{text}</p>
        <button type="button" className="vc-link" data-tutorial-skip>Skip</button>
      </div>
    );
  }
  const pad = 4;
  const top = box.top - pad;
  const bottom = box.top + box.height + pad;
  const below = bottom < window.innerHeight * 0.55;
  return (
    <div className="vc-coach">
      <i style={{ top: 0, left: 0, right: 0, height: Math.max(0, top) }} />
      <i style={{ top: bottom, left: 0, right: 0, bottom: 0 }} />
      <i style={{ top, left: 0, width: Math.max(0, box.left - pad), height: bottom - top }} />
      <i style={{ top, left: box.left + box.width + pad, right: 0, height: bottom - top }} />
      <b style={{ top, left: box.left - pad, width: box.width + pad * 2, height: bottom - top }} />
      <div className="vc-tip" style={below ? { top: bottom + 12 } : { bottom: window.innerHeight - top + 12 }}>
        <p>{text}</p>
        <span>
          <button type="button" className="vc-link" data-tutorial-skip>Skip</button>
        </span>
      </div>
    </div>
  );
}

export function Tutorial({ game, onFinish }: { game: GameState; onFinish: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);
  const [step, setStep] = useState(0);
  const [sample] = useState(() => {
    const s = newGame(Date.now());
    s.studio = structuredClone(game.studio);
    s.cosmetics = structuredClone(game.cosmetics);
    s.cur[0] = 100;
    s.cur[1] = 20;
    return s;
  });
  const slide = TUTORIAL[step]!;

  // Only the highlighted button or Skip does anything. Slides perform no game actions.
  const onClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const el = e.target as Element;
    if (el.closest('[data-tutorial-skip]')) {
      onFinish();
      return;
    }
    const target = root.current?.querySelector(`[data-tut="${slide.target}"]`);
    if (target?.contains(el)) {
      if (step + 1 < TUTORIAL.length) setStep(step + 1);
      else onFinish();
    }
  };

  const c = sample.cosmetics;
  return (
    <div ref={root} className={'vc-app vc-slideshow crt-' + c.crt + ' look-' + c.visual + (c.visual === '3' ? ' modern' : ' pixel')} onClickCapture={onClickCapture}>
      <Header game={sample} menuRef={menuRef} menuOpen={false} onOpenMenu={noop} unread={0} onInbox={noop} onCollectAll={noop} onToggleAuto={noop} />
      <main className="vc-main">
        <Terminal game={sample} now={sample.createdAt} log={[]} degauss={false} onTap={noop} onLogTap={noop} onAdLink={noop} />
        {slide.view === 'upgrades' && (
          <Upgrades game={sample} tab={slide.upgradeTab} onTab={noop} onCycleMult={noop} onBuySpeed={noop} onLicense={noop} onBotUpgrade={noop}
            onDeploy={noop} onEdition={noop} onCollectAll={noop} onBoost={noop} now={sample.createdAt} />
        )}
        {slide.view === 'portal' && <Portal game={sample} onOpenApp={noop} onSecret={noop} onJoke={noop} onOpenUpgrades={noop} />}
      </main>
      <Toolbar tab={slide.view} unread={0} bubble={null} onTab={noop} />
      <Coach key={step} root={root} target={slide.target} text={slide.text} />
    </div>
  );
}

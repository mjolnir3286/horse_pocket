import { Menu, Play, SlidersHorizontal } from 'lucide-react';
import type { RefObject } from 'react';
import { STAGES } from '../lib/config';

const CODE = [
  'fn main() {', '  let studio = open_doors();', '  while studio.has_coffee() {', '    let app = bots.build("tiny");',
  '    if app.tests_pass() {', '      app.deploy();', '    } else {', '      debug(app);', '    }', '  }', '}',
  '> compile --fast ... OK', '> commit -m "it works"', '> merge feature/idea', '> push origin main', '> build --release', 'cache warm', 'health check ... OK',
].join('\n');

/** The title screen, framed as a CRT monitor. All motion is CSS, and stops with reduced motion. */
export function StartScreen({ studioName, menuRef, menuOpen, onOpenMenu, onPlay, onOptions }: {
  /** Set once a studio has been founded. */
  studioName: string | null;
  menuRef: RefObject<HTMLButtonElement | null>;
  menuOpen: boolean;
  onOpenMenu: () => void;
  onPlay: () => void;
  onOptions: () => void;
}) {
  return (
    <div className="vc-start">
      <div className="vc-start-bar">
        <button ref={menuRef} type="button" className="vc-round" aria-label="Open menu" aria-haspopup="dialog" aria-expanded={menuOpen} aria-controls="app-menu" onClick={onOpenMenu}>
          <Menu size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="vc-monitor">
        <div className="vc-tube mono">
          <div className="vc-rain" aria-hidden="true">
            <pre>{CODE + '\n' + CODE}</pre>
            <pre>{CODE + '\n' + CODE}</pre>
          </div>
          <div className="vc-title">
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="88" height="88" />
            <h1>VibeCo Dev</h1>
            <p>Tiny apps. Tiny bots. Big ideas.</p>
            <div className="vc-leds" aria-hidden="true">
              {STAGES.map((stage, i) => (
                <i key={stage.name} style={{ animationDelay: i * 0.3 + 's' }} />
              ))}
            </div>
            <button type="button" className="vc-start-btn primary" onClick={onPlay}>
              <span><Play size={16} aria-hidden="true" />{studioName ? 'Continue' : 'New Studio'}</span>
              {studioName && <small>{studioName}</small>}
            </button>
            <button type="button" className="vc-start-btn" onClick={onOptions}>
              <span><SlidersHorizontal size={16} aria-hidden="true" />Options</span>
            </button>
          </div>
          <div className="vc-glass" aria-hidden="true" />
        </div>
        <div className="vc-bezel"><span>BitSoft · from Horse Pocket</span><i>PWR</i></div>
      </div>
    </div>
  );
}

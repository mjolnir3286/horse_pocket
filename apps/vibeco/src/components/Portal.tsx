import { Lock } from 'lucide-react';
import { useState } from 'react';
import { APP_SLOTS } from '../lib/config';
import { atTokenCap, formatHud, tokenCap } from '../lib/economy';
import type { GameState } from '../lib/types';
import { AppIcon } from './Art';

const JOKES = {
  terms: { label: 'Terms', text: 'By reading this you agree that it compiled on someone’s machine. That is the whole warranty.' },
  privacy: { label: 'Privacy', text: 'We collect nothing. The bots tried once and forgot where they put it.' },
  faq: { label: 'FAQ', text: 'Q: Is it a bug? A: It is a feature with a ticket. Q: When is the fix? A: Next sprint. Q: Which sprint? A: Yes.' },
} as const;
export type Joke = { title: string; text: string };

export function Portal({ game, onOpenApp, onSecret, onJoke, onOpenUpgrades, onCollectAll, onToggleAuto }: {
  game: GameState;
  onOpenApp: (id: string) => void;
  onSecret: (egg: string) => void;
  onJoke: (joke: Joke) => void;
  onOpenUpgrades: () => void;
  onCollectAll: () => void;
  onToggleAuto: () => void;
}) {
  const [bug, setBug] = useState(0);
  return (
    <div className="vc-overlay-view">
      <div className="vc-scroll vc-portal">
        <p className="vc-tagline">“{game.studio?.tagline}”</p>
        {(game.collectAll || !!game.perks.autoCollect) && (
          <div className="vc-portal-collect">
            {game.collectAll && (
              <button type="button" className="vc-collect" onClick={onCollectAll}>Collect All</button>
            )}
            {game.perks.autoCollect && (
              <button type="button" role="switch" aria-checked={game.autoCollectOn} className="vc-collect vc-auto" onClick={onToggleAuto}>
                Auto-Collect <i className={'vc-toggle' + (game.autoCollectOn ? ' on' : '')} aria-hidden="true" />
              </button>
            )}
          </div>
        )}
        {game.apps.length === 0 && <p className="vc-empty">No apps yet. Deploy one in Upgrades → Apps.</p>}
        <div className="vc-grid">
          {game.apps.map((app) => {
            const capped = atTokenCap(app);
            const waiting = app.boostBug || app.starBug;
            return (
              <button key={app.id} type="button" className="vc-tile" onClick={() => onOpenApp(app.id)}>
                <small className="vc-rates">{formatHud(app.pending)} / {formatHud(tokenCap(app))} Tokens</small>
                <span className="vc-tile-icon">
                  <AppIcon app={app} size={54} />
                  {capped && (
                    <svg className="vc-ov vc-ov-cap" viewBox="0 0 24 24" width="20" height="20" role="img" aria-label="Daily Token cap reached">
                      <path d="M12 2 23 21H1Z" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.5" />
                      <text x="12" y="18" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">!</text>
                    </svg>
                  )}
                  {waiting && (
                    <svg className="vc-ov vc-ov-bug" viewBox="0 0 24 24" width="20" height="20" role="img" aria-label="A bug is waiting">
                      <circle cx="12" cy="12" r="10" fill="#facc15" stroke="#854d0e" strokeWidth="1.5" />
                      <text x="12" y="17" textAnchor="middle" fontSize="14" fontWeight="700" fill="#422006">?</text>
                    </svg>
                  )}
                </span>
                <strong>{app.name}</strong>
              </button>
            );
          })}
          {Array.from({ length: APP_SLOTS - game.apps.length }, (_, i) => (
            <button key={'slot-' + i} type="button" className="vc-tile vc-slot-empty" data-tut="slot-empty" aria-label="Open app upgrades" onClick={onOpenUpgrades}>
              <small className="vc-rates">{' '}</small>
              <span className="vc-tile-icon dashed"><Lock size={18} aria-hidden="true" /></span>
              <strong>{' '}</strong>
            </button>
          ))}
        </div>
        <footer className="vc-foot">
          <p>Open source · Built with help from AI bots.</p>
          <p>
            {Object.entries(JOKES).map(([key, joke]) => (
              <button key={key} type="button" onClick={() => { onSecret('footer-' + key); onJoke({ title: joke.label, text: joke.text }); }}>{joke.label}</button>
            ))}
            <button type="button" onClick={() => { setBug((n) => n + 1); onSecret('footer-bug'); }}>Report a bug</button>
          </p>
          {bug > 0 && <span key={bug} className="vc-scurry" aria-hidden="true">🐞</span>}
        </footer>
      </div>
    </div>
  );
}

import { ChevronLeft, Lock } from 'lucide-react';
import { useState } from 'react';
import { useBackToClose } from '@hp/shared';
import { EDITIONS, PERMS, type PermKey } from '../lib/config';
import { formatDuration, formatNumber, offerThreshold, runScore, starMultiplier } from '../lib/economy';
import { EGG_NAMES } from '../lib/eggs';
import type { GameState } from '../lib/types';
import { BACKGROUNDS, CRT_COLORS, SPRITES, spriteUnlocked, type Style } from '../lib/unlocks';
import { BotSprite } from './Art';

type View = 'root' | 'unlocks' | 'acquisition';

export function GameMenu({ game, now, initialView = 'root', onSetting, onStyle, onPerm, onRequest, onViewOffer, onTitle }: {
  game: GameState;
  now: number;
  onSetting: (key: 'sfx' | 'music') => void;
  onStyle: (kind: 'crt' | 'bg' | 'skin', value: string | number) => void;
  onPerm: (key: PermKey) => void;
  onRequest: () => void;
  onViewOffer: () => void;
  onTitle: () => void;
  initialView?: 'root' | 'acquisition';
}) {
  const [view, setView] = useState<View>(initialView);
  useBackToClose(view !== 'root', () => setView('root'));
  const p = game.prestige;

  const styles = (title: string, kind: 'crt' | 'bg', list: readonly Style[]) => (
    <fieldset>
      <legend>{title}</legend>
      {list.map((style) => {
        const open = style.unlocked(game);
        return (
          <label key={style.id} className={open ? '' : 'locked'}>
            <input type="radio" name={kind} disabled={!open} checked={game.unlocks[kind] === style.id} onChange={() => onStyle(kind, style.id)} />
            <i style={{ background: style.color }} />
            {open ? style.name : 'Locked'}
            {!open && <Lock size={12} aria-hidden="true" />}
          </label>
        );
      })}
    </fieldset>
  );

  return (
    <div className="vc-scroll vc-menu">
      {view !== 'root' && (
        <button type="button" className="vc-back" onClick={() => setView('root')}><ChevronLeft size={16} aria-hidden="true" />Menu</button>
      )}
      {view === 'root' && (
        <>
          <h2>Audio</h2>
          {(['music', 'sfx'] as const).map((key) => (
            <label key={key} className="vc-switch">
              {key === 'music' ? 'Music' : 'Sound effects'}
              <input type="checkbox" role="switch" checked={game.settings[key]} onChange={() => onSetting(key)} />
            </label>
          ))}
          <h2>Studio</h2>
          <button type="button" className="vc-link" onClick={() => setView('unlocks')}>Unlocks</button>
          <button type="button" className="vc-link" onClick={() => setView('acquisition')}>Acquisition</button>
          <button type="button" className="vc-link" onClick={onTitle}>Title Screen</button>
          <h2>Stats</h2>
          <dl className="vc-stats">
            <dt>Apps shipped</dt><dd>{game.apps.length}</dd>
            <dt>Bots</dt><dd>{game.bots.length}</dd>
            <dt>Clicks this run</dt><dd>{formatNumber(game.runClicks)}</dd>
            <dt>Shares this run</dt><dd>{formatNumber(game.runShares)}</dd>
          </dl>
        </>
      )}

      {view === 'unlocks' && (
        <>
          <h2>Themes &amp; Styles</h2>
          {styles('CRT phosphor', 'crt', CRT_COLORS)}
          {styles('Background', 'bg', BACKGROUNDS)}
          <fieldset>
            <legend>Terminal BitSoft skin</legend>
            <label>
              <input type="radio" name="skin" checked={game.unlocks.skin === -1} onChange={() => onStyle('skin', -1)} />
              Match the app
            </label>
            {EDITIONS.slice(0, game.unlocks.maxEdition + 1).map((edition, i) => (
              <label key={edition}>
                <input type="radio" name="skin" checked={game.unlocks.skin === i} onChange={() => onStyle('skin', i)} />
                BitSoft {edition}
              </label>
            ))}
          </fieldset>
          <h2>Bot Sprites</h2>
          <div className="vc-sprites">
            {SPRITES.map((sprite) => {
              const open = spriteUnlocked(game, sprite.tier);
              return (
                <figure key={sprite.id}>
                  {open ? <BotSprite index={sprite.id} tier={sprite.tier} size={40} /> : <Lock size={22} aria-hidden="true" />}
                  <figcaption>{open ? sprite.name : 'Locked'}</figcaption>
                </figure>
              );
            })}
          </div>
          {game.unlocks.eggs.length > 0 && (
            <>
              <h2>Secret Easter Eggs</h2>
              <ul className="vc-eggs">
                {game.unlocks.eggs.map((egg) => EGG_NAMES[egg] && <li key={egg}>🥚 {EGG_NAMES[egg]}</li>)}
              </ul>
            </>
          )}
        </>
      )}

      {view === 'acquisition' && (
        <>
          <h2>Studio Rep</h2>
          <p className="vc-rep">★ {p.stars} to spend · {p.lifetime} earned · income ×{starMultiplier(game).toFixed(2)}</p>
          {p.offer !== null ? (
            <button type="button" className="vc-primary" onClick={onViewOffer}>View offer</button>
          ) : p.requestAt !== null ? (
            <p className="vc-muted">{p.requestAt > now ? 'A buyer is looking. About ' + formatDuration(p.requestAt - now) + '.' : 'A buyer is ready once you have three apps.'}</p>
          ) : p.declined ? (
            <button type="button" className="vc-primary" onClick={onRequest}>Request Offer</button>
          ) : (
            <p className="vc-muted">A buyer shows up once your studio is big enough ({formatNumber(runScore(game))} / {formatNumber(offerThreshold(p.round))}, with three apps).</p>
          )}
          <h2>Permanent upgrades</h2>
          {PERMS.map((perm) => {
            const level = p.perms[perm.key];
            const cost = perm.costs[level];
            return (
              <div key={perm.key} className="vc-row">
                <span className="vc-row-name"><strong>{perm.name}</strong> <small>{perm.detail(level)}</small></span>
                <span className="vc-lv">Lv.{level}/{perm.costs.length}</span>
                <button type="button" className="vc-buy" aria-label={'Buy ' + perm.name} disabled={cost === undefined || p.stars < cost} onClick={() => onPerm(perm.key)}>
                  {cost === undefined ? 'MAX' : '★ ' + cost}
                </button>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}

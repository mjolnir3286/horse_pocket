import { Star } from 'lucide-react';
import { OFFER_MULTIPLIERS, PERKS, type PerkKey } from '../lib/config';
import { formatHud, perkCost, perkLevel } from '../lib/economy';
import { EGG_NAMES } from '../lib/eggs';
import { COSMETICS, isEquipped, isOwned, isUnlocked, type CosmeticKind } from '../lib/unlocks';
import type { GameState } from '../lib/types';
import { BotSprite } from './Art';

const GROUPS: readonly [CosmeticKind, string][] = [['crt', 'Color themes'], ['visual', 'Themes'], ['sprite', 'Bot sprites']];

export function Store({ game, onPerk, onBuy, onEquip, onClaim }: {
  game: GameState;
  onPerk: (key: PerkKey) => void;
  onBuy: (id: string) => void;
  onEquip: (id: string) => void;
  onClaim: (egg: string) => void;
}) {
  return (
    <div className="vc-overlay-view vc-store">
      <div className="vc-scroll">
        <h2>Star upgrades <span>★ {formatHud(game.stars)}</span></h2>
        {PERKS.map((perk) => {
          const level = perkLevel(game, perk.key);
          const cost = perkCost(game, perk.key);
          return (
            <div key={perk.key} className="vc-row">
              <span className="vc-row-name"><strong>{perk.name}</strong> <small>{perk.key === 'offer' ? 'Buyout offers ×' + (OFFER_MULTIPLIERS[level] ?? 1) : perk.detail}</small></span>
              {perk.key !== 'autoCollect' && <span className="vc-lv">Lv.{level}/{perk.costs.length}</span>}
              <button type="button" className="vc-buy" disabled={cost === null || game.stars < cost} onClick={() => onPerk(perk.key)} aria-label={'Buy ' + perk.name}>
                {cost === null ? (perk.key === 'autoCollect' ? 'Owned' : 'MAX') : <><Star size={10} aria-hidden="true" /> {formatHud(cost)}</>}
              </button>
            </div>
          );
        })}
        {GROUPS.map(([kind, title]) => {
          const items = COSMETICS.filter((c) => c.kind === kind && isUnlocked(game, c.id));
          if (items.length === 0) return null;
          return (
            <section key={kind}>
              <h2>{title}</h2>
              {items.map((c) => {
                const owned = isOwned(game, c.id);
                const equipped = isEquipped(game, c);
                return (
                  <div key={c.id} className="vc-row">
                    <span className="vc-row-name vc-botname">
                      {c.color && <i className="vc-swatch" style={{ background: c.color }} />}
                      {kind === 'sprite' && <BotSprite index={0} tier={Number(c.id.slice(7))} size={22} />}
                      <strong>{c.name}</strong>
                    </span>
                    {owned ? (
                      <button type="button" className="vc-buy" disabled={equipped} onClick={() => onEquip(c.id)}>{equipped ? 'In use' : 'Use'}</button>
                    ) : (
                      <button type="button" className="vc-buy" disabled={game.stars < c.price} onClick={() => onBuy(c.id)} aria-label={`Buy ${c.name}`}>
                        <Star size={10} aria-hidden="true" /> {formatHud(c.price)}
                      </button>
                    )}
                  </div>
                );
              })}
            </section>
          );
        })}
        <h2>Easter Eggs</h2>
        {game.eggs.found.length === 0 && <p className="vc-muted">Nothing here yet.</p>}
        <ul className="vc-eggs">
          {game.eggs.found.map((egg) => (
            <li key={egg} className="vc-row">
              <span>🥚 {EGG_NAMES[egg] ?? egg}</span>
              {!game.eggs.claimed.includes(egg) && (
                <button type="button" className="vc-buy" onClick={() => onClaim(egg)} aria-label={`Claim ${EGG_NAMES[egg] ?? egg}`}>Claim ★ 1</button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

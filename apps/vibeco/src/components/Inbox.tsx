import { ChevronLeft, RefreshCw, Star } from 'lucide-react';
import { OFFER_EXPIRE_MS } from '../lib/config';
import { dailyBonus, dayKey, formatHud } from '../lib/economy';
import { bonusAvailable } from '../lib/actions';
import type { GameState } from '../lib/types';

export function Inbox({ game, now, onClose, onClaimBonus, onAccept, onDecline, onEmptyTap }: {
  game: GameState;
  now: number;
  onClose: () => void;
  onClaimBonus: () => void;
  onAccept: () => void;
  onDecline: () => void;
  onEmptyTap: () => void;
}) {
  const offer = game.inbox.offer && now - game.inbox.offer.arrivedAt < OFFER_EXPIRE_MS ? game.inbox.offer : null;
  const bonus = bonusAvailable(game, now);
  const empty = !offer && !bonus;
  void dayKey;
  return (
    <div className="vc-overlay-view vc-inbox" role="dialog" aria-label="Inbox">
      <div className="vc-inbox-head">
        <button type="button" className="vc-back" onClick={onClose}><ChevronLeft size={16} aria-hidden="true" />Back</button>
        <h2>Inbox</h2>
      </div>
      <div className="vc-scroll">
        {offer && (
          <div className="vc-mail">
            <strong>Studio buyout offer</strong>
            <p>A buyer offers <Star size={12} aria-hidden="true" /> {formatHud(offer.stars)} for the studio. Accepting starts a new run.</p>
            <small className="vc-muted">Expires in {Math.max(1, Math.ceil((offer.arrivedAt + OFFER_EXPIRE_MS - now) / 60_000))} min</small>
            <button type="button" className="vc-primary" onClick={onAccept}>Accept offer</button>
            <button type="button" className="vc-secondary" onClick={onDecline}>Decline</button>
          </div>
        )}
        {bonus && (
          <div className="vc-mail">
            <strong>Daily bonus</strong>
            <p>{formatHud(dailyBonus(game))} Tokens</p>
            <button type="button" className="vc-primary" onClick={onClaimBonus}>Claim</button>
          </div>
        )}
        {empty && (
          <button type="button" className="vc-empty vc-empty-inbox" onClick={onEmptyTap}><RefreshCw size={14} aria-hidden="true" style={{ display: 'inline-block', verticalAlign: 'text-bottom', marginRight: 6, color: 'inherit' }} /> Nothing to see here.</button>
        )}
      </div>
    </div>
  );
}

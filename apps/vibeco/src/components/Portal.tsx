import { Hexagon, Lock, MousePointer2, Plus, Share2 } from 'lucide-react';
import { useState } from 'react';
import { EDITIONS, GENRES, GENRE_IDS } from '../lib/config';
import { appRates, appSlots, dayKey, formatNumber, formatRate, packOffer, tokenValue } from '../lib/economy';
import { isViral, SECRET_TICKERS } from '../lib/engine';
import type { GameState } from '../lib/types';
import { AppIcon } from './Art';

const JOKES = {
  terms: { label: 'Terms', text: 'By reading this you agree that it compiled on someone’s machine. That is the whole warranty.' },
  privacy: { label: 'Privacy', text: 'We collect nothing. The bots tried once and forgot where they put it.' },
  faq: { label: 'FAQ', text: 'Q: Is it a bug? A: It is a feature with a ticket. Q: When is the fix? A: Next sprint. Q: Which sprint? A: Yes.' },
} as const;
export type Joke = { title: string; text: string };

export function Portal({ game, now, onPlus, onOpenApp, onCashIn, onSecret, onJoke, onToggleAutoCash, onToggleSniper }: {
  game: GameState;
  now: number;
  onPlus: () => void;
  onOpenApp: (id: string) => void;
  onCashIn: () => void;
  onSecret: (egg: string, message?: string) => void;
  onJoke: (joke: Joke) => void;
  onToggleAutoCash: () => void;
  onToggleSniper: () => void;
}) {
  const [bug, setBug] = useState(0);
  const m = game.market;
  const slots = appSlots(game);
  const value = tokenValue(game, now);
  const up = value > 1;
  return (
    <div className="vc-scroll vc-portal">
      <div className="vc-ticker vc-marquee mono" aria-label="Market demand">
        <div className="vc-marquee-track">
          {[0, 1].map((copy) => (
            <span key={copy} className="vc-marquee-copy" aria-hidden={copy === 1 ? true : undefined}>
              {m.secretUntil > now && (
                <button type="button" className="secret" tabIndex={copy === 1 ? -1 : undefined} onClick={() => onSecret('ticker', 'Insider tip: the horse is up.')}>{SECRET_TICKERS[m.secretId % SECRET_TICKERS.length]}</button>
              )}
              {GENRE_IDS.map((g) => (
                isViral(game, g, now) ? (
                  <span key={g} className="up">{GENRES[g].ticker} ▲ VIRAL</span>
                ) : (
                  <span key={g} className={m.demand[g] > 1.04 ? 'up' : m.demand[g] < 0.96 ? 'down' : ''}>
                    {GENRES[g].ticker} {m.demand[g] > 1.04 ? '▲' : m.demand[g] < 0.96 ? '▼' : '■'}{m.demand[g].toFixed(2)}×
                  </span>
                )
              ))}
            </span>
          ))}
        </div>
      </div>
      <div className={'vc-ticker vc-tokenvalue mono' + (up ? ' spike' : '')}>
        <button type="button" className="vc-tokenvalue-main" onClick={onCashIn} aria-label="Token Value. Open Token Cash-In">
          <span className={up ? 'up blink' : ''}>TOKEN VALUE {up ? '▲' : '■'}{value.toFixed(2)}×{up && ` ${Math.ceil((m.blipUntil - now) / 1000)}s`}</span>
          {(['clicks', 'shares'] as const).map((currency) => {
            const offer = packOffer(game, currency, now, dayKey(now));
            const Icon = currency === 'clicks' ? MousePointer2 : Share2;
            return (
              <span key={currency}>
                <Icon size={10} className={'c-' + currency} aria-label={currency === 'clicks' ? 'Clicks' : 'Shares'} />
                {formatNumber(offer.price)}→
                <Hexagon size={10} className="c-tokens" aria-label="Tokens" />
                {offer.tokens}
              </span>
            );
          })}
        </button>
        {game.autoCashUnlocked && (
          <button type="button" role="switch" aria-checked={game.autoCashOn} aria-label="Auto Cash-In" className="vc-switchline"
            onClick={(e) => { e.stopPropagation(); onToggleAutoCash(); }}>
            <i className={'vc-toggle' + (game.autoCashOn ? ' on' : '')} aria-hidden="true" />
          </button>
        )}
        {game.qol.spikeSniper && (
          <button type="button" role="switch" aria-checked={game.spikeSniperOn} aria-label="Spike Sniper" className="vc-switchline"
            onClick={(e) => { e.stopPropagation(); onToggleSniper(); }}>
            <small>SPIKE</small><i className={'vc-toggle' + (game.spikeSniperOn ? ' on' : '')} aria-hidden="true" />
          </button>
        )}
      </div>
      <p className="vc-tagline">“{game.studio?.tagline}”</p>
      <div className="vc-grid">
        {game.apps.map((app) => {
          const rates = appRates(game, app, now);
          return (
            <button key={app.id} type="button" className="vc-tile" onClick={() => onOpenApp(app.id)}>
              <span className="vc-tile-icon"><AppIcon app={app} size={54} /></span>
              <strong>{app.name}</strong>
              <span className={'vc-pill e' + app.edition}>BitSoft {EDITIONS[app.edition]}</span>
              <small>{GENRES[app.genre].name} · {GENRES[app.genre].styles[app.style]}</small>
              <small className="vc-rates">
                <MousePointer2 size={9} aria-label="Clicks per second" />{formatRate(rates.clicks)}/s
                <Share2 size={9} aria-label="Shares per second" />{formatRate(rates.shares)}/s
              </small>
            </button>
          );
        })}
        {game.apps.length < slots && (
          <button type="button" className="vc-tile" data-tut="plus" onClick={onPlus}>
            <span className="vc-tile-icon dashed"><Plus size={24} aria-hidden="true" /></span>
            <strong>New App</strong>
            <small>Tap to start building</small>
          </button>
        )}
        {slots < 12 && game.apps.length > 0 && (
          <div className="vc-tile locked">
            <span className="vc-tile-icon dashed"><Lock size={18} aria-hidden="true" /></span>
            <strong>Locked</strong>
            <small>App Slots upgrade</small>
          </div>
        )}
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
  );
}

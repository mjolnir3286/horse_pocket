import { Dices } from 'lucide-react';
import { useState } from 'react';
import { ModalSheet } from '@hp/shared';
import { EDITIONS, EMBLEM_COLORS, EMBLEM_FRAMES, EMBLEM_GLYPHS, EMBLEM_SHAPES, GENRES, GENRE_IDS, type Genre } from '../lib/config';
import { dayKey, formatDuration, formatNumber, offerStars, packOffer, resetTarget, tankSize } from '../lib/economy';
import type { NewAppInput } from '../lib/actions';
import type { AwaySummary } from '../lib/engine';
import { randomAppName, randomStudioName } from '../lib/names';
import type { Emblem, GameState } from '../lib/types';
import { AppIcon, StudioMark } from './Art';
import { Cost } from './Cost';

const randomEmblem = (): Emblem => {
  const n = (max: number) => Math.floor(Math.random() * max);
  return { shape: n(5), frame: n(3), glyph: n(10), color: n(8), back: 8 + n(4) };
};

function EmblemPicker({ value, onChange }: { value: Emblem; onChange: (e: Emblem) => void }) {
  const fields: readonly [keyof Emblem, string, number, number][] = [
    ['shape', 'Shape', 0, EMBLEM_SHAPES.length],
    ['frame', 'Frame', 0, EMBLEM_FRAMES.length],
    ['glyph', 'Glyph', 0, EMBLEM_GLYPHS.length],
    ['color', 'Color', 0, 8],
    ['back', 'Backdrop', 8, 4],
  ];
  return (
    <div className="vc-picker">
      {fields.map(([key, label, start, count]) => (
        <button key={key} type="button" onClick={() => onChange({ ...value, [key]: start + ((value[key] - start + 1) % count) })}>
          {(key === 'color' || key === 'back') && <i style={{ background: EMBLEM_COLORS[value[key]] }} />}
          {label}
        </button>
      ))}
      <button type="button" aria-label="Random emblem" onClick={() => onChange(randomEmblem())}><Dices size={16} aria-hidden="true" /></button>
    </div>
  );
}

function NameField({ label, value, max, onChange, onRandom }: { label: string; value: string; max: number; onChange: (v: string) => void; onRandom: () => void }) {
  return (
    <label className="vc-name">
      {label}
      <span>
        <input value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
        <button type="button" aria-label="Random name" onClick={onRandom}><Dices size={16} aria-hidden="true" /></button>
      </span>
    </label>
  );
}

export function OptionsSheet({ game, onClose, onSetting, onData }: { game: GameState; onClose: () => void; onSetting: (key: 'sfx' | 'music') => void; onData: () => void }) {
  return (
    <ModalSheet open onClose={onClose} dismissStyle="x" kicker="VibeCo Dev" title="Options">
      <div className="vc-form">
        {(['music', 'sfx'] as const).map((key) => (
          <label key={key} className="vc-switch">
            {key === 'music' ? 'Music' : 'Sound effects'}
            <input type="checkbox" role="switch" checked={game.settings[key]} onChange={() => onSetting(key)} />
          </label>
        ))}
        <button type="button" className="vc-secondary" onClick={onData}>Backup or reset</button>
      </div>
    </ModalSheet>
  );
}

export function StudioSheet({ onBack, onFound }: { onBack: () => void; onFound: (name: string, emblem: Emblem) => void }) {
  const [name, setName] = useState(() => randomStudioName());
  const [emblem, setEmblem] = useState(randomEmblem);
  return (
    <ModalSheet open onClose={onBack} dismissStyle="x" closeLabel="Title screen" kicker="VibeCo Dev" title="Found your studio">
      <form className="vc-form" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onFound(name, emblem); }}>
        <div className="vc-preview"><StudioMark name={name} emblem={emblem} size={72} /></div>
        <NameField label="Studio name" value={name} max={28} onChange={setName} onRandom={() => setName(randomStudioName())} />
        <EmblemPicker value={emblem} onChange={setEmblem} />
        <button type="submit" className="vc-primary" disabled={!name.trim()}>Open the doors</button>
      </form>
    </ModalSheet>
  );
}

export function ShipSheet({ game, onClose, onShip }: { game: GameState; onClose: () => void; onShip: (input: NewAppInput) => void }) {
  const [genre, setGenre] = useState<Genre>('tool');
  const [name, setName] = useState(() => randomAppName('tool'));
  const [typed, setTyped] = useState(false);
  const [emblem, setEmblem] = useState(randomEmblem);
  const pick = (g: Genre) => {
    setGenre(g);
    if (!typed) setName(randomAppName(g));
  };
  return (
    <ModalSheet open onClose={onClose} dismissStyle="x" kicker="Deploy complete" title="Ship your app">
      <form className="vc-form" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onShip({ name, genre, accent: emblem.color, emblem }); }}>
        <div className="vc-genres" role="radiogroup" aria-label="Genre">
          {GENRE_IDS.map((g) => {
            const m = game.market.demand[g];
            return (
              <button key={g} type="button" role="radio" aria-checked={genre === g} onClick={() => pick(g)}>
                <strong>{GENRES[g].name}</strong>
                <small>{GENRES[g].note}</small>
                <small>~{(GENRES[g].clicks * m).toFixed(1)} Clicks · {(GENRES[g].shares * m).toFixed(1)} Shares /s</small>
              </button>
            );
          })}
        </div>
        <div className="vc-preview"><AppIcon app={{ name, emblem }} size={72} /></div>
        <NameField label="App name" value={name} max={18} onChange={(v) => { setName(v); setTyped(true); }} onRandom={() => { setName(randomAppName(genre)); setTyped(false); }} />
        <EmblemPicker value={emblem} onChange={setEmblem} />
        <button type="submit" className="vc-primary" disabled={!name.trim()}>Launch BitSoft {EDITIONS[0]} app</button>
      </form>
    </ModalSheet>
  );
}

export function CashSheet({ game, now, onClose, onBuy }: { game: GameState; now: number; onClose: () => void; onBuy: (currency: 'clicks' | 'shares') => void }) {
  const day = dayKey(now);
  const ceiling = resetTarget(game);
  const full = (['clicks', 'shares'] as const).every((c) => game.tokens + packOffer(game, c, now, dayKey(now)).tokens > ceiling + 1e-9);
  const value = game.market.blipUntil > now ? game.market.blipValue : 1;
  return (
    <ModalSheet open onClose={onClose} dismissStyle="x" kicker="Token Cash-In" title={`${Math.floor(game.tokens)} / ${tankSize(game)} Tokens`} intro={value > 1 ? `Token Value is up: ×${value} right now!` : 'Prices climb with each trade and reset daily.'}>
      <div className="vc-form">
        {(['clicks', 'shares'] as const).map((currency) => {
          const offer = packOffer(game, currency, now, day);
          return (
            <button key={currency} type="button" className="vc-primary" disabled={game.tokens + offer.tokens > ceiling + 1e-9 || game[currency] < offer.price} onClick={() => onBuy(currency)}>
              <Cost {...{ [currency]: offer.price }} /> → <Cost tokens={offer.tokens} />
            </button>
          );
        })}
        {full && <p className="vc-muted">The tank is full.</p>}
      </div>
    </ModalSheet>
  );
}

export function AwaySheet({ summary, onClose }: { summary: AwaySummary; onClose: () => void }) {
  return (
    <ModalSheet open onClose={onClose} kicker={formatDuration(summary.ms)} title="While you were away…">
      <dl className="vc-stats">
        <dt>Clicks</dt><dd>+{formatNumber(summary.clicks)}</dd>
        <dt>Shares</dt><dd>+{formatNumber(summary.shares)}</dd>
        <dt>Tokens used</dt><dd>{formatNumber(summary.tokensUsed)}</dd>
        {!!summary.checkIn && (
          <>
            <dt>Daily check-in</dt><dd>+{summary.checkIn} Tokens</dd>
          </>
        )}
      </dl>
      {summary.outOfTokens && <p className="vc-muted">The bots stopped when the Token tank ran dry.</p>}
      {summary.capped && <p className="vc-muted">Earnings stopped at your offline cap.</p>}
    </ModalSheet>
  );
}

export function OfferSheet({ game, onClose, onAccept, onDecline }: { game: GameState; onClose: () => void; onAccept: () => void; onDecline: () => void }) {
  return (
    <ModalSheet open onClose={onClose} showDismissButton={false} kicker="Acquisition Offer" title={`★ ${offerStars(game)} Studio Rep`}
      intro="A big company wants your studio. Accepting starts a new studio from scratch. You keep Studio Rep, permanent upgrades, Unlocks and Achievements.">
      <div className="vc-form">
        <button type="button" className="vc-primary" onClick={onAccept}>Accept offer</button>
        <button type="button" className="vc-secondary" onClick={onDecline}>Decline</button>
        <button type="button" className="vc-link" onClick={onClose}>Decide later</button>
      </div>
    </ModalSheet>
  );
}

import { Dices } from 'lucide-react';
import { useState } from 'react';
import { ModalSheet } from '@hp/shared';
import { CURRENCIES, EDITIONS, EMBLEM_COLORS, EMBLEM_FRAMES, EMBLEM_GLYPHS, EMBLEM_SHAPES, GENRES, GENRE_IDS, type Genre } from '../lib/config';
import { randomAppName, randomStudioName } from '../lib/names';
import { canPayRecipe, formatHud, nextAppRecipe } from '../lib/economy';
import type { NewAppInput } from '../lib/actions';
import type { AwaySummary } from '../lib/engine';
import type { Emblem, GameState } from '../lib/types';
import { AppIcon, StudioMark } from './Art';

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

export function StudioSheet({ onBack, onFound, initial, title = 'Found your studio', confirm = 'Open the doors' }: {
  onBack: () => void;
  onFound: (name: string, emblem: Emblem) => void;
  initial?: { name: string; emblem: Emblem } | null;
  title?: string;
  confirm?: string;
}) {
  const [name, setName] = useState(() => initial?.name ?? randomStudioName());
  const [emblem, setEmblem] = useState(() => initial?.emblem ?? randomEmblem());
  return (
    <ModalSheet open onClose={onBack} dismissStyle="x" kicker="VibeCo Dev" title={title}>
      <form className="vc-form" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onFound(name, emblem); }}>
        <div className="vc-preview"><StudioMark name={name} emblem={emblem} size={72} /></div>
        <NameField label="Studio name" value={name} max={28} onChange={setName} onRandom={() => setName(randomStudioName())} />
        <EmblemPicker value={emblem} onChange={setEmblem} />
        <button type="submit" className="vc-primary" disabled={!name.trim()}>{confirm}</button>
      </form>
    </ModalSheet>
  );
}

export function AwaySheet({ summary, onClose }: { summary: AwaySummary; onClose: () => void }) {
  const hours = summary.ms / 3_600_000;
  const text = hours >= 1 ? `${Math.floor(hours)}h ${Math.round((hours % 1) * 60)}m` : `${Math.max(1, Math.round(summary.ms / 60_000))}m`;
  return (
    <ModalSheet open onClose={onClose} dismissStyle="x" kicker="VibeCo Dev" title="While you were away">
      <p>Your studio kept running for {text}{summary.capped ? ' (offline cap reached)' : ''}.</p>
      {(summary.currencies.some((n) => Math.floor(n) !== 0) || Math.floor(summary.tokens) > 0) && (
        <dl className="vc-stats">
          {CURRENCIES.map((name, i) => {
            const n = summary.currencies[i] ?? 0;
            if (Math.floor(n) === 0) return null;
            return <div key={name} style={{ display: 'contents' }}><dt>{name}</dt><dd>{n > 0 ? '+' : '−'}{formatHud(Math.abs(n))}</dd></div>;
          })}
          {Math.floor(summary.tokens) > 0 && (<><dt>Tokens</dt><dd>+{formatHud(summary.tokens)}</dd></>)}
        </dl>
      )}
    </ModalSheet>
  );
}

export function DeploySheet({ game, onClose, onDeploy }: { game: GameState; onClose: () => void; onDeploy: (input: NewAppInput) => void }) {
  const [genre, setGenre] = useState<Genre>('tool');
  const [name, setName] = useState(() => randomAppName('tool'));
  const [typed, setTyped] = useState(false);
  const [emblem, setEmblem] = useState(randomEmblem);
  const pick = (g: Genre) => {
    setGenre(g);
    if (!typed) setName(randomAppName(g));
  };
  const recipe = nextAppRecipe(game);
  const canPay = !!recipe && canPayRecipe(game, recipe);
  return (
    <ModalSheet open onClose={onClose} dismissStyle="x" kicker="VibeCo Dev" title="Deploy your app">
      <form className="vc-form" onSubmit={(e) => { e.preventDefault(); if (name.trim() && canPay) onDeploy({ name, genre, emblem }); }}>
        <div className="vc-genres" role="radiogroup" aria-label="Genre">
          {GENRE_IDS.map((g) => (
            <button key={g} type="button" role="radio" aria-checked={genre === g} onClick={() => pick(g)}>
              <strong>{GENRES[g].name}</strong>
              <small>{GENRES[g].styles.join(' · ')}</small>
            </button>
          ))}
        </div>
        <div className="vc-preview"><AppIcon app={{ name, emblem }} size={72} /></div>
        <NameField label="App name" value={name} max={18} onChange={(v) => { setName(v); setTyped(true); }} onRandom={() => { setName(randomAppName(genre)); setTyped(false); }} />
        <EmblemPicker value={emblem} onChange={setEmblem} />
        <button type="submit" className="vc-primary" disabled={!name.trim() || !canPay}>Launch BitSoft {EDITIONS[0]} app</button>
      </form>
    </ModalSheet>
  );
}

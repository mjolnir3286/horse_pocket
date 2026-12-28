import { ChevronLeft } from 'lucide-react';
import { useState } from 'react';
import { useBackToClose } from '@hp/shared';
import { formatHud } from '../lib/economy';
import type { SlotInfo } from '../lib/data';
import type { GameState } from '../lib/types';

type View = 'root' | 'save' | 'load';

function playTime(ms: number): string {
  const m = Math.floor(ms / 60_000);
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

export function GameMenu({ game, slots, onSetting, onEditStudio, onSaveSlot, onLoadSlot, onReset, onTitle }: {
  game: GameState;
  slots: SlotInfo[];
  onSetting: (key: 'sfx' | 'music') => void;
  onEditStudio: () => void;
  onSaveSlot: (slot: number) => void;
  onLoadSlot: (slot: number) => void;
  onReset: () => void;
  onTitle: () => void;
}) {
  const [view, setView] = useState<View>('root');
  useBackToClose(view !== 'root', () => setView('root'));
  return (
    <div className="vc-overlay-view">
      <div className="vc-scroll vc-menu">
        {view !== 'root' && (
          <button type="button" className="vc-back" onClick={() => setView('root')}><ChevronLeft size={16} aria-hidden="true" />Menu</button>
        )}
        {view === 'root' && (
          <>
            <h2>Audio</h2>
            {(['sfx', 'music'] as const).map((key) => (
              <label key={key} className="vc-switch">
                {key === 'music' ? 'Music' : 'Sound effects'}
                <input type="checkbox" role="switch" checked={game.settings[key]} onChange={() => onSetting(key)} />
              </label>
            ))}
            <h2>Saves</h2>
            <button type="button" className="vc-link" onClick={() => setView('save')}>Save</button>
            <button type="button" className="vc-link" onClick={() => setView('load')}>Load</button>
            <h2>Studio</h2>
            <button type="button" className="vc-link" onClick={onEditStudio}>Edit studio name</button>
            <button type="button" className="vc-link" onClick={onTitle}>Title Screen</button>
            <button type="button" className="vc-link" onClick={onReset}>Reset current slot</button>
            <h2>Lifetime stats</h2>
            <dl className="vc-stats">
              <dt>Total deploys</dt><dd>{formatHud(game.lifetime.deploys)}</dd>
              <dt>Buyouts</dt><dd>{formatHud(game.lifetime.buyouts)}</dd>
              <dt>Stars earned</dt><dd>{formatHud(game.lifetime.starsEarned)}</dd>
              <dt>Play time</dt><dd>{playTime(game.lifetime.playMs)}</dd>
            </dl>
          </>
        )}
        {(view === 'save' || view === 'load') && (
          <>
            <h2>{view === 'save' ? 'Save to slot' : 'Load slot'}</h2>
            {[0, 1, 2].map((slot) => {
              const info = slots.find((s) => s.slot === slot);
              return (
                <div key={slot} className="vc-row">
                  <span className="vc-row-name">
                    <strong>Slot {slot + 1}</strong>
                    <small>{info?.studio ? `${info.studio} · ${info.apps} apps · ★ ${formatHud(info.stars)}` : 'Empty'}</small>
                  </span>
                  <button type="button" className="vc-buy" disabled={view === 'load' && !info?.studio} onClick={() => (view === 'save' ? onSaveSlot(slot) : onLoadSlot(slot))}>
                    {view === 'save' ? 'Save' : 'Load'}
                  </button>
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}

import { formatHud } from '../lib/economy';
import type { GameState } from '../lib/types';

function playTime(ms: number): string {
  const m = Math.floor(ms / 60_000);
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

export function GameMenu({ game, onSetting, onEditStudio, onReset, onTitle }: {
  game: GameState;
  onSetting: (key: 'sfx' | 'music') => void;
  onEditStudio: () => void;
  onReset: () => void;
  onTitle: () => void;
}) {
  return (
    <div className="vc-overlay-view">
      <div className="vc-scroll vc-menu">
        <h2>Audio</h2>
        {(['sfx', 'music'] as const).map((key) => (
          <label key={key} className="vc-switch">
            {key === 'music' ? 'Music' : 'Sound effects'}
            <input type="checkbox" role="switch" checked={game.settings[key]} onChange={() => onSetting(key)} />
          </label>
        ))}
        <h2>Studio</h2>
        <button type="button" className="vc-link" onClick={onEditStudio}>Edit studio name</button>
        <button type="button" className="vc-link" onClick={onTitle}>Title Screen</button>
        <button type="button" className="vc-link" onClick={onReset}>Reset game</button>
        <h2>Lifetime stats</h2>
        <dl className="vc-stats">
          <dt>Total deploys</dt><dd>{formatHud(game.lifetime.deploys)}</dd>
          <dt>Buyouts</dt><dd>{formatHud(game.lifetime.buyouts)}</dd>
          <dt>Stars earned</dt><dd>{formatHud(game.lifetime.starsEarned)}</dd>
          <dt>Play time</dt><dd>{playTime(game.lifetime.playMs)}</dd>
        </dl>
      </div>
    </div>
  );
}

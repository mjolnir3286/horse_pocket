import { ArrowUp, Hexagon, LayoutGrid, Menu, MessageSquare, MousePointer2, Settings, Share2, SquareTerminal, Star } from 'lucide-react';
import type { RefObject } from 'react';
import { formatHud, tankSize } from '../lib/economy';
import type { GameState } from '../lib/types';
import { StudioMark } from './Art';

export type Tab = 'terminal' | 'upgrades' | 'portal' | 'bots' | 'menu';
const TABS = [
  { key: 'terminal', label: 'Terminal', icon: SquareTerminal },
  { key: 'upgrades', label: 'Upgrades', icon: ArrowUp },
  { key: 'portal', label: 'Portal', icon: LayoutGrid },
  { key: 'bots', label: 'AI Chat', icon: MessageSquare },
  { key: 'menu', label: 'Menu', icon: Settings },
] as const;

export function Header({ game, menuRef, menuOpen, onOpenMenu, onCashIn, onPipeline, onHardware, onAcquisition, aboveSheet = false }: {
  game: GameState;
  menuRef: RefObject<HTMLButtonElement | null>;
  menuOpen: boolean;
  onOpenMenu: () => void;
  onCashIn: () => void;
  onPipeline: () => void;
  onHardware: () => void;
  onAcquisition: () => void;
  /** Keep the header sharp and above the Token Cash-In backdrop. */
  aboveSheet?: boolean;
}) {
  const tank = tankSize(game);
  return (
    <header className={"vc-top" + (aboveSheet ? " vc-top-above" : "")} inert={aboveSheet || undefined}>
      <div className="vc-header">
        <button ref={menuRef} type="button" className="vc-round" aria-label="Open menu" aria-haspopup="dialog" aria-expanded={menuOpen} aria-controls="app-menu" onClick={onOpenMenu}>
          <Menu size={18} aria-hidden="true" />
        </button>
        <div className="vc-studio">
          {game.studio && <StudioMark name={game.studio.name} emblem={game.studio.emblem} />}
          <h1>{game.studio?.name ?? 'VibeCo Dev'}</h1>
        </div>
      </div>
      <div className="vc-hud" data-tut="hud">
        <button type="button" aria-label={`Clicks ${formatHud(game.clicks)}. Open CI Pipeline`} onClick={onPipeline}>
          <MousePointer2 size={13} className="c-clicks" aria-hidden="true" />
          {formatHud(game.clicks)}
        </button>
        <button type="button" data-hud="shares" aria-label={`Shares ${formatHud(game.shares)}. Open Hardware`} onClick={onHardware}>
          <Share2 size={13} className="c-shares" aria-hidden="true" />
          {formatHud(game.shares)}
        </button>
        <button type="button" className="vc-tank" aria-label={`Tokens ${Math.floor(game.tokens)} of ${tank}. Get more`} onClick={onCashIn}>
          <span>
            <Hexagon size={13} className="c-tokens" aria-hidden="true" />
            {formatHud(game.tokens)}
            <i>/{formatHud(tank)}</i>
          </span>
          <b><em style={{ width: `${Math.min(100, (game.tokens / tank) * 100)}%` }} /></b>
        </button>
        {game.prestige.lifetime > 0 && (
          <button type="button" aria-label={`Studio Rep ${game.prestige.stars}. Open Acquisition`} onClick={onAcquisition}>
            <Star size={13} className="c-stars" aria-hidden="true" />
            {formatHud(game.prestige.stars)}
          </button>
        )}
      </div>
    </header>
  );
}

export function Toolbar({ tab, unread, bubble, onTab }: { tab: Tab; unread: number; bubble: string | null; onTab: (tab: Tab) => void }) {
  return (
    <nav className="vc-toolbar" aria-label="Primary navigation">
      {TABS.map(({ key, label, icon: Icon }) => (
        <button key={key} type="button" data-tut={'tab-' + key} aria-current={tab === key ? 'page' : undefined} onClick={() => onTab(key)}>
          <span className="vc-ico">
            <Icon size={17} aria-hidden="true" />
            {key === 'bots' && unread > 0 && <span className="vc-badge">{unread > 9 ? '9+' : unread}</span>}
          </span>
          {label}
          {key === 'bots' && bubble && <span className="vc-bubble" role="status">Message from: {bubble}</span>}
        </button>
      ))}
    </nav>
  );
}

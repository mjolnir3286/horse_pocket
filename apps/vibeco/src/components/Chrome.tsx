import { ArrowUp, Hexagon, LayoutGrid, Mail, Menu, MessageSquare, Settings, Star } from 'lucide-react';
import type { RefObject } from 'react';
import { formatHud } from '../lib/economy';
import type { GameState } from '../lib/types';
import { StudioMark } from './Art';

export type Tab = 'terminal' | 'store' | 'upgrades' | 'portal' | 'bots' | 'menu';
const TABS = [
  { key: 'store', label: 'Shop', icon: Star },
  { key: 'upgrades', label: 'Upgrades', icon: ArrowUp },
  { key: 'portal', label: 'Portal', icon: LayoutGrid },
  { key: 'bots', label: 'AI Chat', icon: MessageSquare },
  { key: 'menu', label: 'Menu', icon: Settings },
] as const;

export function Header({ game, menuRef, menuOpen, onOpenMenu, unread, onInbox, onCollectAll, onToggleAuto }: {
  game: GameState;
  menuRef: RefObject<HTMLButtonElement | null>;
  menuOpen: boolean;
  onOpenMenu: () => void;
  unread: number;
  onInbox: () => void;
  onCollectAll: () => void;
  onToggleAuto: () => void;
}) {
  return (
    <header className="vc-top">
      <div className="vc-header">
        <button ref={menuRef} type="button" className="vc-round" aria-label="Open menu" aria-haspopup="dialog" aria-expanded={menuOpen} aria-controls="app-menu" onClick={onOpenMenu}>
          <Menu size={18} aria-hidden="true" />
        </button>
        <div className="vc-studio">
          <img className="vc-logo" src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="26" height="26" />
          {game.studio && <StudioMark name={game.studio.name} emblem={game.studio.emblem} size={24} />}
          <h1>{game.studio?.name ?? 'VibeCo Dev'}</h1>
        </div>
        <button type="button" className="vc-round vc-inbox-btn" aria-label={unread > 0 ? `Inbox, ${unread} unread` : 'Inbox'} onClick={onInbox}>
          <Mail size={18} aria-hidden="true" />
          {unread > 0 && <span className="vc-badge">{unread > 9 ? '9+' : unread}</span>}
        </button>
      </div>
      <div className="vc-hud vc-resbar">
        <span className="vc-res" data-hud="tokens" aria-label={`Tokens ${formatHud(game.tokens)}`}>
          <Hexagon size={13} className="c-tokens" aria-hidden="true" />
          {formatHud(game.tokens)}
        </span>
        <span className="vc-res" aria-label={`Stars ${formatHud(game.stars)}`}>
          <Star size={13} className="c-stars" aria-hidden="true" />
          {formatHud(game.stars)}
        </span>
        {game.collectAll && (
          <button type="button" className="vc-collect" onClick={onCollectAll}>Collect All</button>
        )}
        {game.perks.autoCollect && (
          <button type="button" role="switch" aria-checked={game.autoCollectOn} className="vc-collect vc-auto" onClick={onToggleAuto}>
            Auto-Collect <i className={'vc-toggle' + (game.autoCollectOn ? ' on' : '')} aria-hidden="true" />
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
        <button key={key} type="button" data-tut={key === 'upgrades' || key === 'portal' ? 'tab-' + key : undefined} aria-current={tab === key ? 'page' : undefined} onClick={() => onTab(key)}>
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

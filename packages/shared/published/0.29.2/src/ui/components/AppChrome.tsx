import type { ReactNode, RefObject } from 'react';
import { Menu } from 'lucide-react';
import { TabBar, type TabDef } from './TabBar.tsx';
import { formatTabBadge } from '../tabBadge.ts';

export interface AppChromeProps<T extends string = string> {
  /** App name shown as the header title, usually `SITE.name`. */
  appName: string;
  /** Byline under the title, usually `SITE.brandLine`. */
  byline: string;
  /** Brand mark image, usually the app's `favicon.svg` under `import.meta.env.BASE_URL`. Ignored when `brandMark` is set. */
  iconSrc?: string;
  /** Replaces the `<img>` brand mark, for apps that draw their own mark (Shed's inline SVG, for example). */
  brandMark?: ReactNode;
  /** Class on the brand mark `<img>`. Defaults to `app-mark` (Wad uses `wad-mark`). */
  iconClassName?: string;
  onOpenMenu: () => void;
  menuButtonRef?: RefObject<HTMLButtonElement | null>;
  /** Sets `aria-expanded` on the menu button. */
  menuOpen?: boolean;
  /** `id` of the side menu the button controls. Defaults to `app-menu` (Shed and Couch use their own ids). */
  menuId?: string;
  /** Optional count badge on the menu button. Hidden when missing or 0; above 99 shows "99+". */
  menuBadge?: number;
  /** Right-side header buttons, such as Sift's Bookmarks or the Alerts bell. Rendered inside `.header-actions`. */
  actions?: ReactNode;
  /**
   * Content of the single `.header-below` right after `</header>`, usually `HeaderSearch` or Wad's budget summary.
   * Rendered when not `null`, `undefined`, or `false`. To hide it on some tabs, keep passing the content and set
   * `headerBelowHidden`, so `HeaderSearch` stays mounted and still notices tab changes.
   */
  headerBelow?: ReactNode;
  /** Keeps `.header-below` mounted but hidden (`hidden` attribute), as Shed does on Profile. */
  headerBelowHidden?: boolean;
  /** Tabs for the shared `TabBar`, always placed after `.header-below`. Omit for apps without tabs. */
  tabs?: readonly TabDef<T>[];
  activeTab?: T;
  onTabChange?: (tab: T) => void;
  /** Swipe sideways to change tabs, as the apps do on phones (`swipe={isPhone}`). */
  swipe?: boolean;
  /** Leaves the tab bar out for now, such as during Leaf's inline quiz session. */
  hideTabs?: boolean;
  /** Accessible name of the tab bar. Defaults to `TabBar`'s "Primary navigation". */
  tabsLabel?: string;
  /** Extra class on `.top-chrome`. */
  className?: string;
}

/**
 * The shared top chrome (0.28.0, #417): menu button, brand mark, title and byline, optional header actions,
 * one optional `.header-below`, and the optional `TabBar`, always in the order `chrome.css` expects
 * (`<header class="app-header">`, then one `.header-below`, then `.primary-nav`). Because the app can't
 * reorder or duplicate these, the phone rule that hides the header's bottom divider above the search bar
 * (`.app-header:has(+ .header-below:not([hidden]))`) works the same on every tab.
 */
export function AppChrome<T extends string = string>({
  appName,
  byline,
  iconSrc,
  brandMark,
  iconClassName = 'app-mark',
  onOpenMenu,
  menuButtonRef,
  menuOpen,
  menuId = 'app-menu',
  menuBadge,
  actions,
  headerBelow,
  headerBelowHidden = false,
  tabs,
  activeTab,
  onTabChange,
  swipe = false,
  hideTabs = false,
  tabsLabel,
  className,
}: AppChromeProps<T>) {
  const badgeText = menuBadge == null ? null : formatTabBadge(menuBadge);
  const mark = brandMark ?? <img className={iconClassName} src={iconSrc} alt="" width="28" height="28" />;
  const showBelow = headerBelow !== undefined && headerBelow !== null && headerBelow !== false;
  const showTabs = tabs !== undefined && activeTab !== undefined && onTabChange !== undefined && !hideTabs;
  return (
    <div className={`top-chrome${className ? ` ${className}` : ''}`}>
      <header className="app-header">
        <div className="header-row">
          <div className="header-left">
            <button
              ref={menuButtonRef}
              type="button"
              className="menu-btn"
              aria-label={badgeText ? `Open menu, ${badgeText}` : 'Open menu'}
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              aria-controls={menuId}
              onClick={onOpenMenu}
            >
              <Menu size={20} aria-hidden="true" />
              {badgeText && (
                <span className="header-icon-badge menu-btn-badge" aria-hidden="true">
                  {badgeText}
                </span>
              )}
            </button>
            <div className="brand-identity">
              {mark}
              <div className="brand-text">
                <h1 className="brand-title">{appName}</h1>
                <span className="brand-byline">{byline}</span>
              </div>
            </div>
          </div>
          {actions ? <div className="header-actions">{actions}</div> : null}
        </div>
      </header>
      {showBelow && (
        <div className="header-below" hidden={headerBelowHidden || undefined}>
          {headerBelow}
        </div>
      )}
      {showTabs && <TabBar tabs={tabs} active={activeTab} onChange={onTabChange} swipe={swipe} label={tabsLabel} />}
    </div>
  );
}

import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap.ts';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock.ts';
import { useBackToClose } from '../hooks/useBackToClose.ts';

export interface FullScreenViewProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Small label above the title, such as "Help". */
  kicker?: ReactNode;
  /** Accessible name of the top-left back arrow. Defaults to "Back". */
  backLabel?: string;
  /** Optional controls at the right end of the pinned top bar. */
  headerActions?: ReactNode;
  /** Optional pinned bottom bar, for example Cancel / Save or icon buttons and Done. */
  footer?: ReactNode;
  className?: string;
  restoreFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
  /** Disables the back arrow, for example while saving. */
  backDisabled?: boolean;
  /**
   * 'screen' (default) covers the whole screen. 'chrome' (0.34.0) is for menu-opened list and manager
   * views: the view sits below the pinned app header and above the phone tab bar, so the app icon,
   * title, menu button, and tabs stay visible and usable. Picking a tab, or another item in the side
   * menu, closes the view.
   */
  layout?: 'screen' | 'chrome';
}

const DESKTOP = '(min-width: 768px)';

/**
 * Keeps a 'chrome' view between the app header and the phone tab bar by measuring them, and closes the
 * view when a tab is picked (tap or swipe) or another side menu item is chosen.
 */
function useChromeLayout(active: boolean, viewRef: RefObject<HTMLDivElement | null>, onClose: () => void): void {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!active) return;
    const view = viewRef.current;
    if (!view) return;

    const measure = () => {
      const desktop = window.matchMedia(DESKTOP).matches;
      const chrome = document.querySelector<HTMLElement>('.top-chrome');
      const header = document.querySelector<HTMLElement>('.app-header');
      let top = 0;
      if (desktop && chrome && getComputedStyle(chrome).display !== 'contents') {
        top = chrome.getBoundingClientRect().bottom;
      } else if (header) {
        top = header.getBoundingClientRect().bottom;
      }
      let bottom = 0;
      const nav = document.querySelector<HTMLElement>('.primary-nav');
      if (!desktop && nav) {
        const rect = nav.getBoundingClientRect();
        if (rect.height > 0) bottom = Math.max(0, window.innerHeight - rect.top);
      }
      view.style.setProperty('--hp-chrome-top', `${Math.max(0, Math.round(top))}px`);
      view.style.setProperty('--hp-chrome-bottom', `${Math.round(bottom)}px`);
    };

    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    for (const selector of ['.top-chrome', '.app-header', '.primary-nav']) {
      const el = document.querySelector(selector);
      if (el && observer) observer.observe(el);
    }
    window.addEventListener('resize', measure);
    const media = window.matchMedia(DESKTOP);
    media.addEventListener('change', measure);

    // Capture phase runs before the tab or menu item's own handler; closing afterwards is harmless either way.
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest('.primary-nav .nav-tab')) {
        onCloseRef.current();
        return;
      }
      const item = target.closest('.drawer-panel .drawer-item, .drawer-panel .drawer-data-btn, .drawer-panel .menu-setting');
      // The portal link leaves the app; let it navigate.
      if (item && !item.classList.contains('drawer-portal-link')) onCloseRef.current();
    };
    // Phone tab taps are handled on pointerup and swallow the click that follows, and a swipe has no click.
    const onPointerUp = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest('.primary-nav')) {
        window.setTimeout(() => onCloseRef.current(), 0);
      }
    };
    // Capture phase: the side menu panel stops click propagation, so a bubble listener never sees menu items.
    document.addEventListener('click', onClick, true);
    document.addEventListener('pointerup', onPointerUp);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      media.removeEventListener('change', measure);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('pointerup', onPointerUp);
    };
  }, [active, viewRef]);
}

/**
 * A full-screen dialog (#404): a pinned top bar with an icon-only `←` back arrow (like Sift's reader),
 * the title, and optional actions; a scrolling body; and an optional pinned bottom bar. While open, the
 * page behind can't scroll, and Escape or Back closes the view.
 */
export function FullScreenView({
  open,
  onClose,
  title,
  kicker,
  backLabel = 'Back',
  headerActions,
  footer,
  className,
  restoreFocusRef,
  children,
  backDisabled = false,
  layout = 'screen',
}: FullScreenViewProps) {
  const titleId = useId();
  const viewRef = useRef<HTMLDivElement>(null);
  const chrome = layout === 'chrome';
  useFocusTrap(open, viewRef, onClose, viewRef, restoreFocusRef);
  useBodyScrollLock(open);
  useBackToClose(open, onClose);
  useChromeLayout(open && chrome, viewRef, onClose);

  if (!open) return null;

  return (
    <div
      ref={viewRef}
      className={`hp-fs-view${chrome ? ' hp-fs-chrome' : ''}${className ? ` ${className}` : ''}`}
      role="dialog"
      aria-modal={chrome ? undefined : 'true'}
      aria-labelledby={titleId}
      tabIndex={-1}
    >
      <div className="hp-fs-header">
        <button
          type="button"
          className="ghost-btn icon-btn hp-fs-back"
          aria-label={backLabel}
          title={backLabel}
          disabled={backDisabled}
          onClick={onClose}
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <div className="hp-fs-heading">
          {kicker ? <p className="sheet-kicker">{kicker}</p> : null}
          <h2 id={titleId} className="hp-fs-title">
            {title}
          </h2>
        </div>
        {headerActions ? <div className="hp-fs-header-actions">{headerActions}</div> : null}
      </div>
      <div className="hp-fs-body">{children}</div>
      {footer ? <div className="hp-fs-footer">{footer}</div> : null}
    </div>
  );
}

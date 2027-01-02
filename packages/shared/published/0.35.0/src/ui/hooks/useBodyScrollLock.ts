import { useEffect } from 'react';

/**
 * Ref-counted body scroll lock shared by every overlay (#404). Nested overlays (a confirm popup over a
 * full-screen view) keep the page locked until the last one closes.
 */
let locks = 0;
let savedScrollY = 0;
let savedStyle: Record<'position' | 'top' | 'left' | 'right' | 'width' | 'overflow', string> | null = null;

function canLock(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined' && !!document.body;
}

function lock(): void {
  if (locks++ > 0) return;
  savedScrollY = window.scrollY;
  const { style } = document.body;
  savedStyle = {
    position: style.position,
    top: style.top,
    left: style.left,
    right: style.right,
    width: style.width,
    overflow: style.overflow,
  };
  // Same approach as Bleat's note screen (#405): fixing the body keeps the scroll position and stops
  // touch scrolling behind the overlay on phones.
  style.position = 'fixed';
  style.top = `${-savedScrollY}px`;
  style.left = '0';
  style.right = '0';
  style.width = '100%';
  style.overflow = 'hidden';
}

function unlock(): void {
  if (locks === 0) return;
  if (--locks > 0) return;
  if (savedStyle) Object.assign(document.body.style, savedStyle);
  savedStyle = null;
  window.scrollTo(0, savedScrollY);
}

/**
 * While `active`, the page behind can't scroll. The scroll position is kept and restored when the
 * last active lock releases. Does nothing outside a browser.
 */
export function useBodyScrollLock(active: boolean): void {
  useEffect(() => {
    if (!active || !canLock()) return;
    lock();
    return unlock;
  }, [active]);
}

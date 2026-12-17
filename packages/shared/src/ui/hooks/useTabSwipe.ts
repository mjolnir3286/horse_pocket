import { useCallback, useRef, type MouseEvent, type PointerEvent } from 'react';

const SWIPE_MIN_PX = 40;
/** A press that moves less than this is a tap. */
const TAP_MAX_PX = 10;

/**
 * Swipe sideways on a tab bar to change tabs (phones only, no wraparound).
 * Spread the returned handlers onto the nav element. A swipe never also counts as a tap.
 *
 * Taps are handled on pointerup as well as click. With touch-action: pan-y on the bar, Chrome drops the
 * click of the first tap after a sideways swipe, but still sends pointerup. A tap handled on pointerup
 * swallows the click that follows it, so a tab is never selected twice.
 */
export function useTabSwipe<T extends string>(tabs: readonly T[], active: T, onChange: (tab: T) => void, enabled: boolean) {
  const start = useRef<{ x: number; y: number; id: number; target: EventTarget | null } | null>(null);
  const suppressClick = useRef(false);
  const tapHandled = useRef(false);

  const onPointerDown = useCallback(
    (e: PointerEvent) => {
      tapHandled.current = false;
      if (!enabled || !e.isPrimary) return;
      start.current = { x: e.clientX, y: e.clientY, id: e.pointerId, target: e.target };
    },
    [enabled]
  );

  const onPointerUp = useCallback(
    (e: PointerEvent) => {
      const s = start.current;
      start.current = null;
      if (!enabled || !s || s.id !== e.pointerId) return;
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;
      if (Math.abs(dx) >= SWIPE_MIN_PX && Math.abs(dx) >= Math.abs(dy) * 1.5) {
        suppressClick.current = true;
        window.setTimeout(() => {
          suppressClick.current = false;
        }, 400);
        const i = tabs.indexOf(active);
        const next = dx < 0 ? i + 1 : i - 1;
        if (next >= 0 && next < tabs.length) onChange(tabs[next]);
        return;
      }
      if (e.pointerType === 'mouse' || Math.abs(dx) > TAP_MAX_PX || Math.abs(dy) > TAP_MAX_PX) return;
      const from = s.target instanceof Element ? s.target.closest('.nav-tab') : null;
      const to = e.target instanceof Element ? e.target.closest('.nav-tab') : null;
      if (!from || from !== to) return;
      const all = Array.from((e.currentTarget as Element).querySelectorAll('.nav-tab'));
      const idx = all.indexOf(from);
      if (idx < 0 || idx >= tabs.length) return;
      tapHandled.current = true;
      onChange(tabs[idx]);
    },
    [enabled, tabs, active, onChange]
  );

  const onPointerCancel = useCallback(() => {
    start.current = null;
  }, []);

  const onClickCapture = useCallback((e: MouseEvent) => {
    if (tapHandled.current) {
      tapHandled.current = false;
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (!suppressClick.current) return;
    suppressClick.current = false;
    e.preventDefault();
    e.stopPropagation();
  }, []);

  return { onPointerDown, onPointerUp, onPointerCancel, onClickCapture };
}

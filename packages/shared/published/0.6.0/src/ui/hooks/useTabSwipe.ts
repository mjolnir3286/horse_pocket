import { useCallback, useRef, type MouseEvent, type PointerEvent } from 'react';

const SWIPE_MIN_PX = 40;

/**
 * Swipe sideways on a tab bar to change tabs (phones only, no wraparound).
 * Spread the returned handlers onto the nav element. A swipe never also counts as a tap.
 */
export function useTabSwipe<T extends string>(tabs: readonly T[], active: T, onChange: (tab: T) => void, enabled: boolean) {
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const suppressClick = useRef(false);

  const onPointerDown = useCallback(
    (e: PointerEvent) => {
      if (!enabled || !e.isPrimary) return;
      start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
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
      if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      suppressClick.current = true;
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 400);
      const i = tabs.indexOf(active);
      const next = dx < 0 ? i + 1 : i - 1;
      if (next >= 0 && next < tabs.length) onChange(tabs[next]);
    },
    [enabled, tabs, active, onChange]
  );

  const onClickCapture = useCallback((e: MouseEvent) => {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    e.preventDefault();
    e.stopPropagation();
  }, []);

  return { onPointerDown, onPointerUp, onClickCapture };
}

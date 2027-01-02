import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type SyntheticEvent } from 'react';
import { createLongPress } from '../../core/longPress.ts';
import { pruneSelected, toggleSelected } from '../../core/selection.ts';
import { useBackToClose } from './useBackToClose.ts';

/** Presses that start on these are left alone. */
const SKIP = 'input, textarea, select, [data-no-select]';

export interface UseMultiSelectResult {
  /** Selection mode is on while anything is selected. */
  active: boolean;
  selectedIds: string[];
  count: number;
  isSelected: (id: string) => boolean;
  toggle: (id: string) => void;
  exit: () => void;
  /** Drops selected ids that are no longer on screen, after a filter, search, or delete. */
  prune: (visibleIds: Iterable<string>) => void;
  /** Spread on each selectable card or row. */
  itemProps: (id: string) => {
    'data-selectable': '';
    'data-selected': 'true' | undefined;
    'aria-description': string | undefined;
    onPointerDown: (event: PointerEvent) => void;
    onPointerMove: (event: PointerEvent) => void;
    onPointerUp: () => void;
    onPointerLeave: () => void;
    onPointerCancel: () => void;
    onClickCapture: (event: MouseEvent) => void;
    onContextMenu: (event: SyntheticEvent) => void;
    onDragStart: (event: SyntheticEvent) => void;
    onKeyDown: (event: KeyboardEvent) => void;
  };
}

/**
 * Tap-and-hold multi-select (0.30.0, #444). Hold a card to start, tap others to toggle them. While
 * selecting, taps don't reach the card's own buttons and links. Escape and Back exit, and so does
 * unselecting the last item. Shift+Enter on a focused card does the same as a hold.
 */
export function useMultiSelect(): UseMultiSelectResult {
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());
  const active = selected.size > 0;
  const [press] = useState(() => createLongPress());

  const exit = useCallback(() => setSelected(new Set()), []);
  const toggle = useCallback((id: string) => setSelected((current) => toggleSelected(current, id)), []);
  const prune = useCallback((ids: Iterable<string>) => {
    const list = [...ids];
    setSelected((current) => pruneSelected(current, list));
  }, []);
  const touch = useRef(false);

  useEffect(() => () => press.cancel(), [press]);
  useBackToClose(active, exit);
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      // An open dialog (such as the list picker) takes Escape first.
      if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('[aria-modal="true"]')) exit();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [active, exit]);

  const itemProps: UseMultiSelectResult['itemProps'] = (id) => ({
    'data-selectable': '',
    'data-selected': selected.has(id) ? 'true' : undefined,
    'aria-description': selected.has(id) ? 'Selected' : undefined,
    onPointerDown: (event) => {
      press.cancel();
      touch.current = event.pointerType !== 'mouse';
      if (event.button !== 0 || (event.target as Element).closest?.(SKIP)) return;
      if (!active) press.start(event.clientX, event.clientY, () => setSelected(new Set([id])));
    },
    onPointerMove: (event) => press.move(event.clientX, event.clientY),
    onPointerUp: press.end,
    onPointerLeave: press.end,
    onPointerCancel: press.cancel,
    onClickCapture: (event) => {
      const afterHold = press.consumeClick();
      if (!afterHold && (!active || (event.target as Element).closest?.(SKIP))) return;
      event.preventDefault();
      event.stopPropagation();
      if (!afterHold) toggle(id);
    },
    // A touch hold also asks for the browser's menu. A mouse right-click keeps it.
    onContextMenu: (event) => {
      if (touch.current && (active || press.isHolding())) event.preventDefault();
    },
    onDragStart: (event) => event.preventDefault(),
    onKeyDown: (event) => {
      if (event.key !== 'Enter' || !event.shiftKey) return;
      event.preventDefault();
      toggle(id);
    },
  });

  return { active, selectedIds: [...selected], count: selected.size, isSelected: (id) => selected.has(id), toggle, exit, prune, itemProps };
}

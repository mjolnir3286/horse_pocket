import { useEffect, useRef } from 'react';

/**
 * Stacked Android/browser Back handling for overlays (#404). Each open overlay adds one history entry
 * tagged with its id. Back pops the top entry and closes only the top overlay; closing an overlay with
 * its own controls removes its entry so the next Back isn't swallowed.
 */
interface OverlayEntry {
  id: string;
  close: () => void;
}

const stack: OverlayEntry[] = [];
let listening = false;
/** Programmatic history.back() calls still waiting for their popstate. */
let pendingBacks = 0;
/** Overlay entries waiting for pending backs to finish before they are pushed. */
const waiting: (() => void)[] = [];
let counter = 0;
/** Entries of overlays closed while another entry was on top, to step over when Back reaches them (0.30.0). */
const dead = new Set<string>();

const STATE_KEY = 'hpOverlayId';

function canUseHistory(): boolean {
  return typeof window !== 'undefined' && typeof history !== 'undefined' && typeof window.addEventListener === 'function';
}

function stateId(): unknown {
  const state = window.history.state as Record<string, unknown> | null;
  return state && typeof state === 'object' ? state[STATE_KEY] : undefined;
}

function flushWaiting(): void {
  if (pendingBacks > 0) return;
  while (waiting.length > 0) waiting.shift()!();
}

/** Steps over an already-closed overlay's entry. True when it did. */
function skipDead(): boolean {
  const id = stateId();
  if (typeof id !== 'string' || !dead.delete(id)) return false;
  pendingBacks++;
  window.history.back();
  return true;
}

function onPopState(): void {
  if (pendingBacks > 0) {
    // Our own history.back() after a UI close: don't close the overlay underneath.
    pendingBacks--;
    if (pendingBacks === 0 && skipDead()) return;
    flushWaiting();
    stopListening();
    return;
  }
  const top = stack.pop();
  if (top) top.close();
  skipDead();
  stopListening();
}

function startListening(): void {
  if (listening) return;
  window.addEventListener('popstate', onPopState);
  listening = true;
}

function stopListening(): void {
  if (!listening || stack.length > 0 || pendingBacks > 0 || waiting.length > 0) return;
  window.removeEventListener('popstate', onPopState);
  listening = false;
}

/**
 * While active, Back closes this overlay by calling onClose instead of leaving the page or tab.
 * Nested overlays close one at a time, topmost first. onClose is read through a ref, so an inline
 * arrow function doesn't add a new history entry on every render. Does nothing outside a browser.
 */
export function useBackToClose(active: boolean, onClose: () => void): void {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!active || !canUseHistory()) return;
    const id = 'hp-overlay-' + ++counter;
    const entry: OverlayEntry = { id, close: () => {} };
    let closedByPop = false;
    let pushed = false;
    let cancelled = false;
    entry.close = () => {
      closedByPop = true;
      onCloseRef.current();
    };

    const push = () => {
      if (cancelled) return;
      const state = window.history.state;
      const base = state && typeof state === 'object' ? (state as Record<string, unknown>) : {};
      window.history.pushState({ ...base, [STATE_KEY]: id }, '');
      pushed = true;
      stack.push(entry);
    };

    startListening();
    // A previous overlay's programmatic back may still be in flight (StrictMode remounts, or closing
    // and reopening quickly). Push only after it lands, so it can't remove this overlay's entry.
    if (pendingBacks > 0) waiting.push(push);
    else push();

    return () => {
      cancelled = true;
      const w = waiting.indexOf(push);
      if (w !== -1) waiting.splice(w, 1);
      const index = stack.indexOf(entry);
      if (index !== -1) stack.splice(index, 1);
      if (pushed && !closedByPop && stateId() === id) {
        // Closed with a button, Escape, or a backdrop tap: drop this overlay's history entry.
        pendingBacks++;
        window.history.back();
      } else if (pushed && !closedByPop) {
        // Two overlays closed at once (such as a picker and the selection it came from).
        dead.add(id);
      }
      stopListening();
    };
  }, [active]);
}

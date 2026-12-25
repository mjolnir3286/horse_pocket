import { useCallback, useState } from 'react';
import type { Shape } from '../lib/data';

export interface Drawing {
  shapes: Shape[];
  bg: string;
}

/** Undo and redo over whole drawings or block sets. */
export function useHistory<T = Drawing>(initial: T) {
  const [state, setState] = useState({ past: [] as T[], now: initial, future: [] as T[] });
  const set = useCallback((now: T) => setState((s) => ({ past: [...s.past.slice(-49), s.now], now, future: [] })), []);
  const undo = () => setState((s) => (s.past.length ? { past: s.past.slice(0, -1), now: s.past[s.past.length - 1], future: [s.now, ...s.future] } : s));
  const redo = () => setState((s) => (s.future.length ? { past: [...s.past, s.now], now: s.future[0], future: s.future.slice(1) } : s));
  return { value: state.now, set, undo, redo, canUndo: state.past.length > 0, canRedo: state.future.length > 0 };
}

export const PALETTE = ['#4a3428', '#ffffff', '#f3e6cc', '#eb7d34', '#c9503e', '#e8708a', '#e2a93b', '#6f9160', '#3f8a84', '#3f7fc4', '#2f4a6b', '#8a5a9a', '#a96f42', '#8b929e', '#22252b'];

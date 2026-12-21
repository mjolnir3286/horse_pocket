import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';

/** How long a plain toast stays, matching the apps' own toasts (3.2 s). */
export const TOAST_MS = 3200;
/** How long a toast with an action (such as Undo) stays, so there is time to tap it on a phone. */
export const TOAST_ACTION_MS = 5000;

export interface ToastAction {
  /** Button text, usually "Undo". */
  label: string;
  onAction: () => void;
}

export interface ToastOptions {
  /** Adds an action button. A toast with an action stays about 5 s instead of about 3 s. */
  action?: ToastAction;
  /** Overrides how long the toast stays, in milliseconds. */
  durationMs?: number;
}

export interface ToastItem {
  /** Changes with every `showToast`, so a repeated message shows again. */
  id: number;
  message: string;
  action?: ToastAction;
  /** How long this toast stays, in milliseconds. The countdown bar on an action toast uses it. */
  durationMs: number;
}

/** How long a toast stays: `durationMs` if given, else 5 s with an action and 3.2 s without. */
export function toastDuration(options?: ToastOptions): number {
  if (options?.durationMs !== undefined) return options.durationMs;
  return options?.action ? TOAST_ACTION_MS : TOAST_MS;
}

export interface UseToastResult {
  /** The toast on screen, or `null`. Pass it to `<Toast>`. */
  toast: ToastItem | null;
  /**
   * Shows a toast, replacing any toast on screen and clearing its timer.
   * `showToast('Removed event.')` or `showToast('Deleted note.', { action: { label: 'Undo', onAction: restore } })`.
   */
  showToast: (message: string, options?: ToastOptions) => void;
  /** Hides the current toast without running its action. */
  dismissToast: () => void;
}

/**
 * Toast state for an app (0.28.0, #419). Render `<Toast toast={toast} onDismiss={dismissToast} />` once,
 * near the end of the app.
 */
export function useToast(): UseToastResult {
  const [toast, setToast] = useState<ToastItem | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const nextId = useRef(0);

  const clearTimer = () => {
    if (timer.current !== undefined) clearTimeout(timer.current);
    timer.current = undefined;
  };

  const dismissToast = useCallback(() => {
    clearTimer();
    setToast(null);
  }, []);

  const showToast = useCallback((message: string, options?: ToastOptions) => {
    clearTimer();
    nextId.current += 1;
    const id = nextId.current;
    setToast({ id, message, action: options?.action, durationMs: toastDuration(options) });
    timer.current = setTimeout(() => {
      timer.current = undefined;
      setToast((current) => (current?.id === id ? null : current));
    }, toastDuration(options));
  }, []);

  useEffect(
    () => () => {
      if (timer.current !== undefined) clearTimeout(timer.current);
    },
    []
  );

  return useMemo(() => ({ toast, showToast, dismissToast }), [toast, showToast, dismissToast]);
}

export interface ToastProps {
  toast: ToastItem | null;
  /** Called after the action runs, to close the toast. Usually `dismissToast` from `useToast`. */
  onDismiss: () => void;
}

/**
 * A low-profile toast pill (0.28.0, #419) that sits above the phone tab bar and the floating add button,
 * with an optional action button such as **Undo**. The live region stays mounted so screen readers
 * announce each message. Tapping the action runs it once and closes the toast.
 * A toast with an action shows a slim countdown bar along its bottom edge, in the accent color, that
 * shrinks over the toast's time on screen.
 */
export function Toast({ toast, onDismiss }: ToastProps) {
  const ranFor = useRef<number | null>(null);
  return (
    <div className="hp-toast-region" role="status" aria-live="polite">
      {toast && (
        <div key={toast.id} className={`hp-toast${toast.action ? ' has-action' : ''}`}>
          <span className="hp-toast-message">{toast.message}</span>
          {toast.action && (
            <button
              type="button"
              className="hp-toast-action"
              onClick={() => {
                if (ranFor.current === toast.id) return;
                ranFor.current = toast.id;
                const action = toast.action;
                onDismiss();
                action?.onAction();
              }}
            >
              {toast.action.label}
            </button>
          )}
          {toast.action && (
            <span
              className="hp-toast-countdown"
              aria-hidden="true"
              style={{ '--hp-toast-duration': toast.durationMs + 'ms' } as CSSProperties}
            />
          )}
        </div>
      )}
    </div>
  );
}

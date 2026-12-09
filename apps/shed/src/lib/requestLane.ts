/**
 * One lane of requests: each start cancels only the earlier request and timer in the same lane.
 * Food search and barcode lookup each have their own lane, so starting one never cancels the other.
 * Pure TypeScript, so `node --test` can run it.
 */
export type LaneOutcome<T> = { ok: true; value: T } | { ok: false; error: unknown };

export interface RequestLane {
  /**
   * Cancels this lane's pending request and timer, then runs `work` after `delayMs`.
   * Resolves to undefined when this request was replaced or cancelled (including an AbortError).
   */
  run<T>(work: (signal: AbortSignal) => Promise<T>, delayMs?: number): Promise<LaneOutcome<T> | undefined>;
  cancel(): void;
}

const isAbort = (e: unknown) => (e as { name?: string } | null)?.name === 'AbortError';

export function createRequestLane(): RequestLane {
  let ctrl: AbortController | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let waiting: (() => void) | null = null;

  const cancel = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    ctrl?.abort();
    ctrl = null;
    // A request still waiting out its delay has no result coming: settle it as cancelled.
    waiting?.();
    waiting = null;
  };

  return {
    cancel,
    run<T>(work: (signal: AbortSignal) => Promise<T>, delayMs = 0) {
      cancel();
      const mine = new AbortController();
      ctrl = mine;
      const current = () => ctrl === mine;
      return new Promise<LaneOutcome<T> | undefined>((resolve) => {
        const go = () => {
          timer = null;
          waiting = null;
          work(mine.signal).then(
            (value) => resolve(current() ? { ok: true, value } : undefined),
            (error) => resolve(current() && !isAbort(error) ? { ok: false, error } : undefined)
          );
        };
        if (delayMs > 0) {
          timer = setTimeout(go, delayMs);
          waiting = () => resolve(undefined);
        } else {
          go();
        }
      });
    },
  };
}

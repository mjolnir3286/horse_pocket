/** Tap-and-hold detection (0.30.0, #444), kept apart from React so it can be tested. */
export const LONG_PRESS_MS = 450;
/** Moving further than this is a scroll or a drag, not a hold. */
export const LONG_PRESS_MOVE_PX = 10;
/** How long after release the click that follows a hold is still swallowed. */
const CLICK_AFTER_HOLD_MS = 400;

export interface LongPress {
  start: (x: number, y: number, onLongPress: () => void) => void;
  move: (x: number, y: number) => void;
  /** The finger or button was released. */
  end: () => void;
  /** The browser took the gesture over (it scrolled). No click follows. */
  cancel: () => void;
  /** True while a press is being held or has just fired. */
  isHolding: () => boolean;
  /** True once after a hold, so the click that follows it can be ignored. */
  consumeClick: () => boolean;
}

export function createLongPress(delayMs: number = LONG_PRESS_MS, tolerance: number = LONG_PRESS_MOVE_PX): LongPress {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let resetTimer: ReturnType<typeof setTimeout> | undefined;
  let origin = { x: 0, y: 0 };
  let fired = false;
  const stop = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };
  const clearFired = () => {
    if (resetTimer !== undefined) clearTimeout(resetTimer);
    resetTimer = undefined;
    fired = false;
  };
  return {
    start(x, y, onLongPress) {
      stop();
      clearFired();
      origin = { x, y };
      timer = setTimeout(() => {
        timer = undefined;
        fired = true;
        onLongPress();
      }, delayMs);
    },
    move(x, y) {
      if (timer !== undefined && Math.hypot(x - origin.x, y - origin.y) > tolerance) stop();
    },
    end() {
      stop();
      if (fired && resetTimer === undefined) resetTimer = setTimeout(clearFired, CLICK_AFTER_HOLD_MS);
    },
    cancel() {
      stop();
      clearFired();
    },
    isHolding: () => timer !== undefined || fired,
    consumeClick() {
      const was = fired;
      clearFired();
      return was;
    },
  };
}

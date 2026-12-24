/**
 * A short vibration when a roll or spin lands (Android). No sound (#158). Only when the setting
 * in the menu is on (on by default). Skipped where the browser can't vibrate, or before the
 * person has touched the page (browsers block it then).
 */
function canBuzz(enabled: boolean): boolean {
  if (!enabled) return false;
  if (!('vibrate' in navigator)) return false;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return false;
  return true;
}

export function buzz(enabled: boolean): void {
  if (!canBuzz(enabled)) return;
  navigator.vibrate(25);
}

/** A short tick when a Slot reel stops. */
export function buzzTick(enabled: boolean): void {
  if (!canBuzz(enabled)) return;
  navigator.vibrate(12);
}

/** A longer pulse when the Slot lands on 100. */
export function buzzJackpot(enabled: boolean): void {
  if (!canBuzz(enabled)) return;
  navigator.vibrate([30, 50, 30, 50, 90]);
}


/** A light tick while the Slot reels spin. */
export function buzzSpin(enabled: boolean): void {
  if (!canBuzz(enabled)) return;
  navigator.vibrate(8);
}

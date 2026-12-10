/**
 * A short vibration when a roll or spin lands (Android). No sound (#158). Only when the setting
 * in the menu is on (off by default). Skipped where the browser can't vibrate, or before the
 * person has touched the page (browsers block it then).
 */
export function buzz(enabled: boolean): void {
  if (!enabled) return;
  if (!('vibrate' in navigator)) return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  navigator.vibrate(25);
}

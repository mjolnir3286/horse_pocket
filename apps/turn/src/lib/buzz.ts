/**
 * A short vibration when a roll or spin lands (Android). No sound (#158). Skipped where the
 * browser can't vibrate, or before the person has touched the page (browsers block it then).
 */
export function buzz(): void {
  if (!('vibrate' in navigator)) return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  navigator.vibrate(25);
}

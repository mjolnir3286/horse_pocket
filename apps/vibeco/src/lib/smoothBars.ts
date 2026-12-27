/**
 * Display-only fill for the Terminal stage bars. Each bar also shows how far the bar before it has
 * crept toward its next push, so bars glide instead of jumping a whole cycle at a time.
 * shown_i = min(just under 1, (bars[i] + gains[i] * shown_{i-1}) / caps[i]).
 * A bar never shows full here; full is only drawn once the build is actually complete.
 */
const ALMOST_FULL = 1 - 1e-6;

export function smoothFractions(bars: readonly number[], caps: readonly number[], gains: readonly number[]): number[] {
  const shown: number[] = [];
  for (let i = 0; i < caps.length; i++) {
    const cap = caps[i]!;
    const carry = i === 0 ? 0 : (gains[i] ?? 0) * shown[i - 1]!;
    const raw = cap > 0 ? (bars[i]! + carry) / cap : 0;
    shown.push(Math.max(0, Math.min(ALMOST_FULL, raw)));
  }
  return shown;
}

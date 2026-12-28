/**
 * Display fill for the Terminal stage bars. With decoupled parallel stages, each bar fills directly
 * from its own progress, so display fill and stage dimming always agree.
 */
export function smoothFractions(bars: readonly number[], caps: readonly number[]): number[] {
  return caps.map((cap, i) => (cap > 0 ? Math.max(0, Math.min(1, (bars[i] ?? 0) / cap)) : 1));
}

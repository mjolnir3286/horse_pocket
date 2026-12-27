/**
 * AI Chat bot selection. Tapping a bot selects it, tapping the selected bot again deselects it,
 * and tapping a different bot selects that one instead.
 */
export function nextBotSelection(selected: number | null, tapped: number): number | null {
  return selected === tapped ? null : tapped;
}

/** The parts of an event target this check needs (an Element in the app). */
export interface TapTarget {
  closest(selector: string): unknown;
}

/**
 * While a bot is selected, a tap keeps the selection only when it lands on a bot (which handles
 * its own select, switch or deselect) or on a CI pipeline (which assigns the selected bot).
 * The tutorial's dim panels block taps, so they don't count as tapping off either.
 */
export function tapKeepsBotSelection(target: TapTarget | null): boolean {
  if (!target) return false;
  return Boolean(target.closest('[data-tut^="bot-"]') || target.closest('.vc-ci') || target.closest('.vc-coach > i'));
}

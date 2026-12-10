/**
 * What started a dice roll on the roll card: a tap, or a shake (#220). Pure TypeScript, so `node --test` can run it.
 *
 * A shake request labels the next roll. The label is used up by the roll that starts, and it is also cleared when the
 * request is refused (a roll is still animating) or nothing happens, so a later tap can't be counted as a shake.
 */
export type RollSource = 'tap' | 'shake';

/**
 * The result of a request to roll.
 * - `source`: what the roll that starts is credited to, or null when no roll starts.
 * - `pending`: the label left for the next roll. Always `tap`: a request is used up or dropped.
 */
export function requestRoll(requested: RollSource, busy: boolean): { source: RollSource | null; pending: RollSource } {
  return { source: busy ? null : requested, pending: 'tap' };
}

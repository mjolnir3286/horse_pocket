/**
 * Fully Loaded (#220): a wheel filled to the 12-entry max. Pure TypeScript, so `node --test` can run it.
 *
 * Only the user's own edit in the wheel editor counts. Replacing the saved data from somewhere else, such as a backup
 * import or the data loaded at start, never unlocks it.
 */
import { WHEEL_MAX_ENTRIES } from './achievements.ts';

/** Where a new wheel came from. */
export type WheelChangeSource = 'editor' | 'import' | 'startup';

/** True when this change to the wheel should unlock Fully Loaded. */
export function earnsFullyLoaded(source: WheelChangeSource, entryCount: number): boolean {
  return source === 'editor' && entryCount >= WHEEL_MAX_ENTRIES;
}

/** Timing for the roll animation (#158): about 1.5 seconds of tumble, then the landing. */

/** The tumble and rocking, in ms. Must match `--turn-roll-ms` in app.css. */
export const ROLL_MS = 1500;
/** The numbers stop flickering here and the result shows while the die rocks and settles. */
export const FLICKER_END_MS = 1220;
const FIRST_STEP_MS = 40;
const GROWTH = 1.2;

/**
 * When the shown number changes during a tumble, in ms from the start. Fast at first, then
 * slower, like a die losing speed.
 */
export function flickerTimes(): number[] {
  const times: number[] = [];
  let step = FIRST_STEP_MS;
  let at = step;
  while (at < FLICKER_END_MS) {
    times.push(Math.round(at));
    step *= GROWTH;
    at += step;
  }
  return times;
}

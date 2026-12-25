/** Resetting one calculator's form back to how it starts. Pure TypeScript. */
import type { AppData } from './data.ts';

/**
 * Clears what was typed in one calculator. Saved sites, satellites, link setups and the keypad history stay.
 * Standard / Scientific keeps its Scientific keys choice and clears only the expression.
 * Other calculators go back to their starting form, which also drops the saved site, satellite or setup picked in it.
 */
export function resetCalculator(data: AppData, id: string): AppData {
  const current = data.inputs[id];
  if (!current) return data;
  if (id === 'standard') {
    if (!current.expr) return data;
    return { ...data, inputs: { ...data.inputs, standard: { ...current, expr: '' } } };
  }
  if (Object.keys(current).length === 0) return data;
  const inputs = { ...data.inputs };
  delete inputs[id];
  return { ...data, inputs };
}

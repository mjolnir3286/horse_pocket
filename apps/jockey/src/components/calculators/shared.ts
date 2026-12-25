import type { AppData } from '../../lib/data';
import type { CalculatorProps } from '../types';

/** Saves what's typed in one calculator. */
export function setInputs(update: CalculatorProps['update'], id: string, patch: Record<string, string>) {
  update((d: AppData) => ({ ...d, inputs: { ...d.inputs, [id]: { ...d.inputs[id], ...patch } } }));
}

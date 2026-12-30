/** Resetting one calculator's form back to how it starts. Pure TypeScript. */
import { CONVERTER_CATEGORIES, inputPrefix, isConverterCategory } from './convert.ts';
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
  if (id === 'converter') {
    // Clear only the current category, including both of its modes, and stay in that category.
    const category = isConverterCategory(current.category) ? current.category : 'length';
    const def = CONVERTER_CATEGORIES.find((c) => c.id === category)!;
    const next: Record<string, string> = { ...current, category };
    for (const mode of def.modes ? def.modes.map((m) => m.id) : ['']) {
      const prefix = inputPrefix(category, mode);
      delete next[prefix + 'From'];
      delete next[prefix + 'Value'];
    }
    return { ...data, inputs: { ...data.inputs, converter: next } };
  }
  if (Object.keys(current).length === 0) return data;
  const inputs = { ...data.inputs };
  delete inputs[id];
  return { ...data, inputs };
}

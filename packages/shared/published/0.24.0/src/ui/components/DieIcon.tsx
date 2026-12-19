import { Dice5 } from 'lucide-react';

/**
 * The die symbol for random-pick buttons: Couch and Loft's die button (#157) and Turn (#158).
 * Decorative, so it is hidden from screen readers; the button around it carries the label
 * (for example `aria-label="Pick one at random"`). Uses `currentColor`, so it follows the theme.
 */
export function DieIcon({ size = 20 }: { size?: number }) {
  return <Dice5 size={size} aria-hidden="true" />;
}

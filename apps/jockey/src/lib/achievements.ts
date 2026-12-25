/**
 * Jockey's achievements. One-time unlocks from actions only; nothing is awarded on load or import.
 * Pure TypeScript, so `node --test` can run it.
 */
import type { AchievementDef } from '@hp/shared';

export const JOCKEY_ACHIEVEMENTS = [
  { id: 'first-calc', name: 'Out of the Gate', hint: 'Ran the numbers.' },
  { id: 'site', name: 'Staked a Claim', hint: 'Saved a ground site.' },
  { id: 'satellite', name: 'Bird in Hand', hint: 'Saved a satellite.' },
  { id: 'link', name: 'Loud and Clear', hint: 'Closed a link with margin.' },
  { id: 'visible', name: 'True Colors', hint: 'Checked the visible spectrum.' },
  { id: 'pinout', name: 'Color Inside the Lines', hint: 'Traced a pin.' },
  { id: 'subnet', name: 'Divide and Conquer', hint: 'Split a network.' },
  { id: 'resistor', name: 'Resistance Is Useful', hint: 'Read a resistor.' },
] as const satisfies readonly AchievementDef[];

export type AchievementId = (typeof JOCKEY_ACHIEVEMENTS)[number]['id'];

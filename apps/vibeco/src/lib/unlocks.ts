/** Themes, styles and bot sprites. Unlocks survive Acquisition. */
import type { GameState } from './types.ts';

export interface Style {
  id: string;
  name: string;
  color: string;
  unlocked: (s: GameState) => boolean;
}

export const CRT_COLORS: readonly Style[] = [
  { id: 'green', name: 'Phosphor Green', color: '#4ade80', unlocked: () => true },
  { id: 'amber', name: 'Amber', color: '#fbbf24', unlocked: (s) => s.unlocks.maxEdition >= 1 },
  { id: 'ice', name: 'Ice Cyan', color: '#67e8f9', unlocked: (s) => s.unlocks.maxApps >= 3 },
  { id: 'paper', name: 'Paper White', color: '#e5e7eb', unlocked: (s) => s.unlocks.maxApps >= 5 },
  { id: 'violet', name: 'Violet', color: '#c084fc', unlocked: (s) => s.prestige.round >= 1 },
];

export const BACKGROUNDS: readonly Style[] = [
  { id: 'default', name: 'Midnight', color: '#0e1116', unlocked: () => true },
  { id: 'grid', name: 'Blueprint Grid', color: '#0d1b2e', unlocked: (s) => s.unlocks.maxApps >= 2 },
  { id: 'dusk', name: 'Dusk', color: '#1c1226', unlocked: (s) => s.unlocks.botsHired >= 3 },
  { id: 'meadow', name: 'Meadow', color: '#0e1c14', unlocked: (s) => s.prestige.round >= 1 },
];

/** Terminal skin: -1 follows the app being built. */
export const skinUnlocked = (s: GameState, skin: number): boolean => skin <= s.unlocks.maxEdition;

export const SPRITES: readonly { id: number; name: string; tier: number }[] = [
  { id: 0, name: 'Rookie', tier: 0 },
  { id: 1, name: 'Shades', tier: 1 },
  { id: 2, name: 'Wizard', tier: 2 },
  { id: 3, name: 'Crowned', tier: 3 },
];
export const spriteUnlocked = (s: GameState, tier: number): boolean => s.unlocks.botsHired > 0 && s.unlocks.maxTier >= tier;

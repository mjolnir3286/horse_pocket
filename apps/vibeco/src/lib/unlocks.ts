/** Store cosmetics. Progression unlocks the ability to buy; Stars buy them. Unlocks and purchases persist through buyouts. */
import type { GameState } from './types.ts';

export type CosmeticKind = 'crt' | 'bg' | 'visual' | 'sprite';
export interface Cosmetic {
  id: string;
  kind: CosmeticKind;
  name: string;
  color?: string;
  price: number;
  unlock: string;
  reached: (s: GameState) => boolean;
}

const maxEdition = (s: GameState) => s.apps.reduce((m, a) => Math.max(m, a.edition), -1);
const licensed = (s: GameState) => s.bots.filter((b) => b.licensed).length;

export const COSMETICS: readonly Cosmetic[] = [
  { id: 'crt-green', kind: 'crt', name: 'Phosphor Green', color: '#4ade80', price: 0, unlock: 'Default', reached: () => true },
  { id: 'crt-amber', kind: 'crt', name: 'Amber', color: '#fbbf24', price: 250, unlock: "Any app reaches '98", reached: (s) => maxEdition(s) >= 1 },
  { id: 'crt-ice', kind: 'crt', name: 'Ice Cyan', color: '#67e8f9', price: 400, unlock: '3 apps deployed', reached: (s) => s.apps.length >= 3 },
  { id: 'crt-paper', kind: 'crt', name: 'Paper White', color: '#e5e7eb', price: 600, unlock: '5 apps deployed', reached: (s) => s.apps.length >= 5 },
  { id: 'crt-violet', kind: 'crt', name: 'Violet', color: '#c084fc', price: 1500, unlock: 'First buyout accepted', reached: (s) => s.lifetime.buyouts >= 1 },
  { id: 'bg-default', kind: 'bg', name: 'Midnight', color: '#0e1116', price: 0, unlock: 'Default', reached: () => true },
  { id: 'bg-grid', kind: 'bg', name: 'Blueprint Grid', color: '#0d1b2e', price: 300, unlock: '2 apps deployed', reached: (s) => s.apps.length >= 2 },
  { id: 'bg-dusk', kind: 'bg', name: 'Dusk', color: '#1c1226', price: 500, unlock: '3 bots licensed', reached: (s) => licensed(s) >= 3 },
  { id: 'bg-meadow', kind: 'bg', name: 'Meadow', color: '#0e1c14', price: 1500, unlock: 'First buyout accepted', reached: (s) => s.lifetime.buyouts >= 1 },
  { id: 'visual-crt', kind: 'visual', name: 'CRT', price: 0, unlock: 'Default', reached: () => true },
  { id: 'visual-0', kind: 'visual', name: "BitSoft '88", price: 200, unlock: "Edition '88 reached", reached: (s) => maxEdition(s) >= 0 },
  { id: 'visual-1', kind: 'visual', name: "BitSoft '98", price: 500, unlock: "Edition '98 reached", reached: (s) => maxEdition(s) >= 1 },
  { id: 'visual-2', kind: 'visual', name: "BitSoft '12", price: 1200, unlock: "Edition '12 reached", reached: (s) => maxEdition(s) >= 2 },
  { id: 'visual-3', kind: 'visual', name: "BitSoft '26", price: 3000, unlock: "Edition '26 reached", reached: (s) => maxEdition(s) >= 3 },
  { id: 'sprite-0', kind: 'sprite', name: 'Rookie', price: 0, unlock: 'Default', reached: () => true },
  { id: 'sprite-1', kind: 'sprite', name: 'Shades', price: 300, unlock: 'Any bot licensed', reached: (s) => licensed(s) >= 1 },
  { id: 'sprite-2', kind: 'sprite', name: 'Wizard', price: 1000, unlock: 'All 6 bots licensed', reached: (s) => licensed(s) >= 6 },
  { id: 'sprite-3', kind: 'sprite', name: 'Crowned', price: 2500, unlock: 'All 6 bots licensed and first buyout accepted', reached: (s) => licensed(s) >= 6 && s.lifetime.buyouts >= 1 },
];

export function refreshCosmeticUnlocks(s: GameState): void {
  for (const c of COSMETICS) {
    if (c.price > 0 && !s.cosmetics.unlocked.includes(c.id) && c.reached(s)) s.cosmetics.unlocked.push(c.id);
  }
}

export const isOwned = (s: GameState, id: string): boolean => {
  const c = COSMETICS.find((x) => x.id === id);
  return !!c && (c.price === 0 || s.cosmetics.owned.includes(id));
};
export const isUnlocked = (s: GameState, id: string): boolean => isOwned(s, id) || s.cosmetics.unlocked.includes(id);

export const cosmeticValue = (c: Cosmetic): string | number =>
  c.kind === 'sprite' ? Number(c.id.slice(7)) : c.kind === 'visual' ? c.id.slice(7) : c.id.slice(c.kind === 'crt' ? 4 : 3);

export function isEquipped(s: GameState, c: Cosmetic): boolean {
  const v = cosmeticValue(c);
  if (c.kind === 'crt') return s.cosmetics.crt === v;
  if (c.kind === 'bg') return s.cosmetics.bg === v;
  if (c.kind === 'visual') return s.cosmetics.visual === v;
  return s.cosmetics.sprite === v;
}

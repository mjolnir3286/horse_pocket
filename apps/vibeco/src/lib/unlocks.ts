/** Store cosmetics. Progression unlocks the ability to buy; Stars buy them. Unlocks and purchases persist through buyouts. */
import type { GameState } from './types.ts';

export type CosmeticKind = 'crt' | 'visual' | 'sprite';
/** The five regular color themes an app can show. Silver and gold are never app colors. */
export const APP_COLORS = ['green', 'amber', 'ice', 'paper', 'violet'] as const;

export interface Cosmetic {
  id: string;
  kind: CosmeticKind;
  name: string;
  color?: string;
  price: number;
  unlock: string;
  reached: (s: GameState) => boolean;
  /** Awarded for free once reached, and owned only once awarded. */
  reward?: boolean;
}

const maxEdition = (s: GameState) => s.apps.reduce((m, a) => Math.max(m, a.edition), -1);
const licensed = (s: GameState) => s.bots.filter((b) => b.licensed).length;

export const COSMETICS: readonly Cosmetic[] = [
  { id: 'crt-green', kind: 'crt', name: 'Phosphor Green', color: '#4ade80', price: 0, unlock: 'Default', reached: () => true },
  { id: 'crt-amber', kind: 'crt', name: 'Amber', color: '#fbbf24', price: 50, unlock: 'Open an app that shows Amber', reached: () => false },
  { id: 'crt-ice', kind: 'crt', name: 'Ice Cyan', color: '#67e8f9', price: 100, unlock: 'Open an app that shows Ice Cyan', reached: () => false },
  { id: 'crt-paper', kind: 'crt', name: 'Paper White', color: '#e5e7eb', price: 200, unlock: 'Open an app that shows Paper White', reached: () => false },
  { id: 'crt-violet', kind: 'crt', name: 'Violet', color: '#c084fc', price: 300, unlock: 'Open an app that shows Violet', reached: () => false },
  { id: 'crt-silver', kind: 'crt', name: 'Silver', color: 'linear-gradient(135deg, #f8fafc 0%, #94a3b8 45%, #e2e8f0 72%, #cbd5e1 100%)', price: 0, unlock: 'First buyout accepted', reached: (s) => s.lifetime.buyouts >= 1, reward: true },
  { id: 'crt-gold', kind: 'crt', name: 'Gold', color: 'linear-gradient(135deg, #fff7cc 0%, #d4a017 45%, #ffe58a 72%, #f5c542 100%)', price: 0, unlock: '10 buyouts accepted', reached: (s) => s.lifetime.buyouts >= 10, reward: true },
  { id: 'visual-crt', kind: 'visual', name: 'CRT', price: 0, unlock: 'Default', reached: () => true },
  { id: 'visual-0', kind: 'visual', name: "BitSoft '88", price: 50, unlock: "Edition '88 reached", reached: (s) => maxEdition(s) >= 0 },
  { id: 'visual-1', kind: 'visual', name: "BitSoft '98", price: 150, unlock: "Edition '98 reached", reached: (s) => maxEdition(s) >= 1 },
  { id: 'visual-2', kind: 'visual', name: "BitSoft '12", price: 300, unlock: "Edition '12 reached", reached: (s) => maxEdition(s) >= 2 },
  { id: 'visual-3', kind: 'visual', name: "BitSoft '26", price: 600, unlock: "Edition '26 reached", reached: (s) => maxEdition(s) >= 3 },
  { id: 'sprite-0', kind: 'sprite', name: 'Rookie', price: 0, unlock: 'Default', reached: () => true },
  { id: 'sprite-1', kind: 'sprite', name: 'Shades', price: 50, unlock: 'Any bot licensed', reached: (s) => licensed(s) >= 1 },
  { id: 'sprite-2', kind: 'sprite', name: 'Wizard', price: 150, unlock: 'All 6 bots licensed', reached: (s) => licensed(s) >= 6 },
  { id: 'sprite-3', kind: 'sprite', name: 'Crowned', price: 400, unlock: 'All 6 bots licensed and first buyout accepted', reached: (s) => licensed(s) >= 6 && s.lifetime.buyouts >= 1 },
];

export function refreshCosmeticUnlocks(s: GameState): void {
  for (const c of COSMETICS) {
    if (c.reward) {
      if (c.reached(s) && !s.cosmetics.owned.includes(c.id)) s.cosmetics.owned.push(c.id);
    } else if (c.price > 0 && !s.cosmetics.unlocked.includes(c.id) && c.reached(s)) s.cosmetics.unlocked.push(c.id);
  }
}

export const isOwned = (s: GameState, id: string): boolean => {
  const c = COSMETICS.find((x) => x.id === id);
  return !!c && ((c.price === 0 && !c.reward) || s.cosmetics.owned.includes(id));
};
export const isUnlocked = (s: GameState, id: string): boolean => isOwned(s, id) || s.cosmetics.unlocked.includes(id);

export const cosmeticValue = (c: Cosmetic): string | number =>
  c.kind === 'sprite' ? Number(c.id.slice(7)) : c.kind === 'visual' ? c.id.slice(7) : c.id.slice(4);

export function isEquipped(s: GameState, c: Cosmetic): boolean {
  const v = cosmeticValue(c);
  if (c.kind === 'crt') return s.cosmetics.crt === v;
  if (c.kind === 'visual') return s.cosmetics.visual === v;
  return s.cosmetics.sprite === v;
}

/** A regular color counts as revealed once it is unlocked or owned. Phosphor Green always is. */
export function colorRevealed(s: GameState, color: string): boolean {
  if (color === 'green') return true;
  const id = 'crt-' + color;
  return s.cosmetics.unlocked.includes(id) || s.cosmetics.owned.includes(id);
}

/**
 * Color for a newly deployed app: random among regular colors not yet revealed and not held by
 * another deployed app, or random among all five once that pool is empty.
 */
export function pickAppColor(s: GameState, rng: () => number = Math.random): string {
  const held = new Set(s.apps.map((a) => a.colorTheme));
  const pool = APP_COLORS.filter((c) => !colorRevealed(s, c) && !held.has(c));
  const from: readonly string[] = pool.length > 0 ? pool : APP_COLORS;
  return from[Math.min(from.length - 1, Math.floor(rng() * from.length))]!;
}

/** Opening an app reveals its color in the Shop. */
export function revealAppColor(s: GameState, id: string): void {
  const app = s.apps.find((a) => a.id === id);
  if (!app || app.colorTheme === 'green' || !(APP_COLORS as readonly string[]).includes(app.colorTheme)) return;
  const cid = 'crt-' + app.colorTheme;
  if (!s.cosmetics.unlocked.includes(cid) && !s.cosmetics.owned.includes(cid)) s.cosmetics.unlocked.push(cid);
}

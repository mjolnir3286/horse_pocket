/** Random names, taglines and bot chatter. */
import type { Genre } from './config.ts';

const pick = <T>(list: readonly T[], rng: () => number): T => list[Math.min(list.length - 1, Math.floor(rng() * list.length))]!;

const STUDIO_A = ['Tiny', 'Midnight', 'Copper', 'Turbo', 'Sleepy', 'Lucky', 'Neon', 'Paper', 'Rusty', 'Cosmic'];
const STUDIO_B = ['Kernel', 'Anvil', 'Otter', 'Compiler', 'Lantern', 'Socket', 'Badger', 'Semicolon', 'Pixel', 'Mule'];
const STUDIO_C = ['Labs', 'Works', 'Studio', 'Co', 'Forge', 'Dev'];
export const randomStudioName = (rng: () => number = Math.random): string => `${pick(STUDIO_A, rng)} ${pick(STUDIO_B, rng)} ${pick(STUDIO_C, rng)}`;

const APP_A: Record<Genre, string[]> = {
  tool: ['Bit', 'Quick', 'Handy', 'Snap'],
  personal: ['Habit', 'Day', 'Pocket', 'Mood'],
  educational: ['Fact', 'Page', 'Study', 'Word'],
  creative: ['Chip', 'Doodle', 'Loop', 'Color'],
  security: ['Cipher', 'Lock', 'Secret', 'Vault'],
  arcade: ['Pixel', 'Zap', 'Hop', 'Combo'],
};
const APP_B: Record<Genre, string[]> = {
  tool: ['Calc', 'Kit', 'Meter', 'Timer'],
  personal: ['Log', 'Nest', 'Diary', 'Tally'],
  educational: ['Shelf', 'Guide', 'Reader', 'Atlas'],
  creative: ['Tune', 'Pad', 'Board', 'Jam'],
  security: ['Box', 'Keep', 'Guard', 'Ring'],
  arcade: ['Dash', 'Pop', 'Quest', 'Stack'],
};
export const randomAppName = (genre: Genre, rng: () => number = Math.random): string => pick(APP_A[genre], rng) + pick(APP_B[genre], rng);

export const TAGLINES = [
  'Small free apps built by tiny bots.',
  'Works on my machine.',
  'Shipping before the coffee cools.',
  'Ten bots, one brain cell, zero meetings.',
  'Now with 40% fewer mystery bugs.',
  'Proudly over-engineering small things.',
  'It compiled, so we shipped it.',
];
export const randomTagline = (rng: () => number = Math.random): string => pick(TAGLINES, rng);

export const QUIPS = [
  'Refactored 12 lines into 3.',
  'Build queue looks tidy today.',
  'I renamed a variable. You are welcome.',
  'Who wrote this? ...Oh. Me.',
  'Tests pass if you do not run them.',
  'Coffee is just tokens for humans.',
  'I left a TODO for future me.',
  'Merging with confidence. Mostly.',
  'That bug is now a feature.',
];
export const REPLIES = ['On it, Boss.', 'Noted.', 'Copy that.', 'Sounds like a ticket.', 'Adding it to the backlog.', 'Thank you, Boss.', '10/10, would compile again.'];
export const quip = (list: readonly string[], rng: () => number = Math.random): string => pick(list, rng);

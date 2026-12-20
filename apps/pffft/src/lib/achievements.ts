/**
 * Pffft! achievements list. Pure TypeScript so node --test can run it.
 * Short, punchy hints without leading "You" or filler words.
 */
export type PffftAchievementId = 'first-balloon' | 'first-twist' | 'tied-together' | 'pffft' | 'hot-air' | 'gold-star' | 'gallery' | 'packed-house';

export interface PffftAchievementDef {
  id: PffftAchievementId;
  name: string;
  hint: string;
}

export const PFFFT_ACHIEVEMENTS: readonly PffftAchievementDef[] = [
  { id: 'first-balloon', name: 'Full of Air', hint: 'Blew up a balloon.' },
  { id: 'first-twist', name: 'Twister', hint: 'Twisted a balloon.' },
  { id: 'tied-together', name: 'Tied Together', hint: 'Joined two balloons.' },
  { id: 'pffft', name: 'Pffft!', hint: 'Popped a balloon.' },
  { id: 'hot-air', name: 'Hot Air', hint: 'Over-inflated a balloon.' },
  { id: 'gold-star', name: 'Gold Star', hint: 'Earned three stars.' },
  { id: 'gallery', name: 'Gallery', hint: 'Saved a creation.' },
  { id: 'packed-house', name: 'Packed House', hint: 'Filled the workspace.' },
];

import type { GameState } from './types.ts';

/** Earned from what the state shows, so nothing needs to be called from each button. */
const RULES: readonly { id: string; name: string; hint: string; when: (s: GameState) => boolean }[] = [
  { id: 'first-deploy', name: 'It Lives', hint: 'Deployed an app.', when: (s) => s.lifetime.deploys >= 1 },
  { id: 'first-bot', name: 'Hello, World', hint: 'Licensed a bot.', when: (s) => s.bots.some((b) => b.licensed) || s.lifetime.buyouts >= 1 },
  { id: 'all-bots', name: 'Full Crew', hint: 'Licensed all 6 bots.', when: (s) => s.bots.every((b) => b.licensed) },
  { id: 'pulse-code', name: 'Typing Speed', hint: 'Write Code started pulsing.', when: (s) => s.pulsed[0]! },
  { id: 'pulse-commit', name: 'Commit Streak', hint: 'Commit started pulsing.', when: (s) => s.pulsed[1]! },
  { id: 'pulse-debug', name: 'Bug Squasher', hint: 'Debug started pulsing.', when: (s) => s.pulsed[4]! },
  { id: 'pulse-release', name: 'Release Day', hint: 'Release started pulsing.', when: (s) => s.pulsed[5]! },
  { id: 'ten-apps', name: 'Portfolio', hint: 'Deployed 10 apps.', when: (s) => s.apps.length >= 10 },
  { id: 'twelve-apps', name: 'Full House', hint: 'Deployed all 12 apps.', when: (s) => s.apps.length >= 12 },
  { id: 'edition-26', name: 'State of the Art', hint: "Reached BitSoft '26.", when: (s) => s.apps.some((a) => a.edition >= 3) || s.cosmetics.unlocked.includes('visual-3') },
  { id: 'star-bug', name: 'Star Catcher', hint: 'Caught the Star bug.', when: (s) => s.starBugCaught },
  { id: 'first-buyout', name: 'Exit Strategy', hint: 'Accepted a studio buyout.', when: (s) => s.lifetime.buyouts >= 1 },
  { id: 'first-cosmetic', name: 'New Look', hint: 'Bought a cosmetic.', when: (s) => s.cosmeticBought },
  { id: 'fine-print', name: 'Diligent', hint: 'Read the fine print.', when: (s) => s.eggs.found.includes('footer-terms') },
  { id: 'neigh', name: 'Herd Mentality', hint: 'Got the bots to neigh.', when: (s) => s.eggs.found.includes('neigh') },
];

export const ACHIEVEMENTS = RULES.map(({ id, name, hint }) => ({ id, name, hint }));
export const earnedIds = (s: GameState): string[] => RULES.filter((r) => r.when(s)).map((r) => r.id);

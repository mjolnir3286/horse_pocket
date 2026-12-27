import type { GameState } from './types.ts';

/** Earned from what the state shows, so nothing needs to be called from each button. */
const RULES: readonly { id: string; name: string; hint: string; when: (s: GameState) => boolean }[] = [
  { id: 'founded', name: 'Open for Business', hint: 'Founded a studio.', when: (s) => s.studio !== null },
  { id: 'first-deploy', name: 'It Lives', hint: 'Deployed an app.', when: (s) => s.apps.length >= 1 },
  { id: 'first-bot', name: 'New Subscriber', hint: 'Put a bot to work.', when: (s) => s.bots.some((b) => b.ci !== null) },
  { id: 'five-apps', name: 'Portfolio', hint: 'Ran five apps at once.', when: (s) => s.unlocks.maxApps >= 5 },
  { id: 'edition-98', name: 'Beveled', hint: "Reached BitSoft '98.", when: (s) => s.unlocks.maxEdition >= 1 },
  { id: 'edition-26', name: 'State of the Art', hint: "Reached BitSoft '26.", when: (s) => s.unlocks.maxEdition >= 3 },
  { id: 'four-ci', name: 'Parallel Universe', hint: 'Ran four CIs.', when: (s) => s.cis.length >= 4 },
  { id: 'automated', name: 'Hands Off', hint: 'Let the Tokens buy themselves.', when: (s) => s.autoCashUnlocked },
  { id: 'cluster', name: 'Big Iron', hint: 'Promoted a bot to Cluster.', when: (s) => s.unlocks.maxTier >= 3 },
  { id: 'acquired', name: 'Exit Strategy', hint: 'Sold the studio.', when: (s) => s.prestige.round >= 1 },
  { id: 'bug-hunter', name: 'Exterminator', hint: 'Squashed a bug.', when: (s) => s.apps.some((a) => a.bugsFound.length > 0) },
  { id: 'fine-print', name: 'Diligent', hint: 'Read the fine print.', when: (s) => s.unlocks.eggs.includes('footer-terms') },
  { id: 'neigh', name: 'Herd Mentality', hint: 'Got the bots to neigh.', when: (s) => s.unlocks.eggs.includes('neigh') },
];

export const ACHIEVEMENTS = RULES.map(({ id, name, hint }) => ({ id, name, hint }));
export const earnedIds = (s: GameState): string[] => RULES.filter((r) => r.when(s)).map((r) => r.id);

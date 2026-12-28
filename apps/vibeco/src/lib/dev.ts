/** The ?dev=1 playtest shortcuts. They change the real save. */
import * as actions from './actions.ts';
import { fullBars } from './cascade.ts';
import { bucketBars, bucketCycles, bucketDone, offerStars, setBucketCyclesDone, tankSize } from './economy.ts';
import { canBuild, catchUp, type AwaySummary } from './engine.ts';
import type { GameState } from './types.ts';

export const DEV_WARP_MS = 6 * 3600_000;

export const devEnabled = (search: string): boolean => new URLSearchParams(search).get('dev') === '1';

/** Jumps ahead: every saved time moves back, then the normal offline catch-up runs. */
export function devWarp(s: GameState, now: number, ms = DEV_WARP_MS): AwaySummary | null {
  const back = (t: number) => (t > 0 ? t - ms : t);
  for (const bot of s.bots) bot.retrainUntil = back(bot.retrainUntil);
  for (const app of s.apps) app.boostUntil = back(app.boostUntil);
  s.prestige.requestAt = s.prestige.requestAt === null ? null : s.prestige.requestAt - ms;
  s.lastSeen = now - ms;
  s.maxSeen = now - ms;
  return catchUp(s, now);
}

/** Finishes a CI's build. An app updates straight away; a new app is left ready to ship. */
export function devShip(s: GameState, ci: number): 'updated' | 'ready' | null {
  const target = s.cis[ci]?.target;
  if (!target || !canBuild(s, target)) return null;
  if (!bucketDone(s, target)) {
    const full = fullBars();
    full.forEach((cap, i) => (bucketBars(s, target)[i] = cap));
    setBucketCyclesDone(s, target, bucketCycles(s, target));
  }
  if (target === 'new') return 'ready';
  return actions.updateApp(s, target) ? 'updated' : null;
}

export function devOffer(s: GameState): void {
  s.tutorial = -1;
  s.prestige.offer = offerStars(s);
}

export function devGrant(s: GameState, what: 'clicks' | 'shares' | 'tokens'): void {
  if (what === 'clicks') s.clicks += 10_000;
  else if (what === 'shares') s.shares += 5_000;
  else s.tokens = Math.max(s.tokens, tankSize(s));
}

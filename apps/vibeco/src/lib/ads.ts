import { addStars, findEgg } from './actions.ts';
import { dayKey, hasInputs, isPulsing } from './economy.ts';
import type { GameState } from './types.ts';

export const ADS = [
  { link: 'free-ram.download', headline: 'Download 16GB of FREE RAM!', bait: 'Download' },
  { link: 'virus-scan.fix', headline: 'Your PC has 4,096 viruses!', bait: 'Clean Now' },
  { link: 'deploy-turbo.win', headline: 'Make your builds 10x faster!', bait: 'Install' },
  { link: 'ai-intern.hire', headline: 'Hire a genius AI intern for $0!', bait: 'Hire' },
  { link: 'prize-click.vip', headline: "You're visitor #1,000,000!", bait: 'Claim Prize' },
] as const;

export const LOG_BURST_MIN_MS = 1000;
export const LOG_BURST_MAX_MS = 1500;
export const LOG_BURST_MIN_LINES = 1;
export const LOG_BURST_MAX_LINES = 4;

export const LINK_WINDOW_MS = 60_000;
export const LINK_CHANCE = 1 / 60;
export const LINK_COOLDOWN_MIN_MS = 60 * 60_000;
export const LINK_COOLDOWN_MAX_MS = 4 * 60 * 60_000;

/** Same `active` test as the Terminal button, except a pulsing licensed bot counts only while it has inputs. */
export function stageRunning(s: GameState, i: number): boolean {
  const st = s.stages[i]!;
  if (!isPulsing(s, i)) return st.running;
  if (s.bots[i]!.licensed) return hasInputs(s, i);
  return st.on;
}

export function anyStageRunning(s: GameState): boolean {
  return s.stages.some((_, i) => stageRunning(s, i));
}

export interface LinkTick {
  acc: number;
  ad: number | null;
}

/** Adds eligible milliseconds and rolls once per 60 seconds of that time. */
export function tickAdLink(s: GameState, accMs: number, elapsedMs: number, now: number, eligible: boolean, rng: () => number = Math.random): LinkTick {
  if (!eligible) return { acc: accMs, ad: null };
  let acc = accMs + elapsedMs;
  let ad: number | null = null;
  while (acc >= LINK_WINDOW_MS) {
    acc -= LINK_WINDOW_MS;
    if (s.adTappedDay === dayKey(now) || now < s.adCooldownUntil) continue;
    if (rng() < LINK_CHANCE) {
      ad = Math.floor(rng() * ADS.length);
      s.adCooldownUntil = now + LINK_COOLDOWN_MIN_MS + rng() * (LINK_COOLDOWN_MAX_MS - LINK_COOLDOWN_MIN_MS);
      break;
    }
  }
  return { acc, ad };
}

/** Tapping the log link awards the daily Star and blocks more links that local day. */
export function tapAdLink(s: GameState, now: number): void {
  const today = dayKey(now);
  if (s.adTappedDay !== today) addStars(s, 1);
  s.adTappedDay = today;
}

/** Bait button finds Phished!. Closing the ad does not call this. */
export function pressAdBait(s: GameState): void {
  findEgg(s, 'phished');
}

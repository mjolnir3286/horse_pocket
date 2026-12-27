/** Derived numbers: rates, caps and prices. Pure functions of the state. */
import { emptyBars, isComplete, overall, stageCaps, type Bars } from './cascade.ts';
import {
  AGENTS_MAX, BOOST_CLICKS, BOOST_MS, BOOST_SHARES, CLICK_RATE, CPU_FOR_STAGE, EDITION_INCOME, EDITION_SCALE, GENRE_CLICKS, GENRE_SHARES, HW_DEFS,
  NEW_APP_SCALE, OFFER_EDITION, OFFER_SLOTS, OFFER_SHARE_WEIGHT, OFFER_STARS, OFFER_THRESHOLDS, PACK_CLICKS, PACK_GROWTH, PACK_SHARES, SHARE_RATE, SKILL_BONUS,
  SKILLS, STAGES, PROMPT_TOKENS, STAGE_UPGRADE_BASE, STAGE_UPGRADE_BONUS, STAGE_UPGRADE_FLOOR, STAGE_UPGRADE_GROWTH, STAR_INCOME, TIERS, BILLING_BONUS,
  TOKEN_BASE_TANK, TOKEN_PACK, TOKEN_PER_LIMIT, TOOL_BASE_COST, TOOLS, type HwKey,
} from './config.ts';
import type { App, Bot, GameState } from './types.ts';

export const appSlots = (s: GameState): number => 1 + s.hw.slots;
export const ciCount = (s: GameState): number => 1 + s.hw.parallel;
export const stackCap = (s: GameState): number => 1 + s.hw.nodes;
export const seatCount = (s: GameState): number => 1 + s.hw.seats;

export const tankSize = (s: GameState): number =>
  Math.round((TOKEN_BASE_TANK + s.hw.tokenLimit * TOKEN_PER_LIMIT) * (1 + 0.4 * s.prestige.perms.ceiling));
/** Tokens the Daily Usage Reset fills to at local midnight: the full tank, plus the Billing Cycle bonus. */
export const resetTarget = (s: GameState): number => tankSize(s) * (1 + BILLING_BONUS * s.hw.billing);
export const billingBonusPercent = (s: GameState): number => Math.round(BILLING_BONUS * s.hw.billing * 100);
/** Tokens the tank needs before bots that ran dry take a new prompt. */
export const promptTokens = (s: GameState): number => Math.min(tankSize(s), Math.max(PROMPT_TOKENS, Math.round(tankSize(s) * 0.025)));
/** Bots can work: not waiting after running dry, and with Tokens left. */
export const botsPaused = (s: GameState): boolean => s.tokenPause || s.tokens < 1;
export const burnMultiplier = (s: GameState): number => 1 - 0.02 * Math.min(s.hw.contextWindow, HW_DEFS.contextWindow.max);
export const offlineCapHours = (s: GameState): number => 12 + 3 * s.prestige.perms.offline;
export const starMultiplier = (s: GameState): number => 1 + STAR_INCOME * s.prestige.lifetime;
export const coolingMultiplier = (s: GameState): number => 1 - 0.025 * Math.min(s.hw.stars, HW_DEFS.stars.max);
export const boostLength = (s: GameState): number => BOOST_MS * (1 + 0.025 * s.hw.stars);

export function stageSpeed(s: GameState, i: number): number {
  const cpu = 1 + 0.04 * s.hw[CPU_FOR_STAGE[i]!];
  // Each level knocks STAGE_UPGRADE_BONUS off the cycles this stage needs, down to the floor.
  const stage = 1 / Math.max(STAGE_UPGRADE_FLOOR, 1 - STAGE_UPGRADE_BONUS * s.stageLevels[i]!);
  const tool = TOOLS.filter((t) => t.stages.includes(i)).reduce((m, t) => m * (1 + 0.02 * s.tools[t.key]), 1);
  return cpu * stage * tool * (1 + 0.05 * s.prestige.perms.base);
}

/** Work units per second one bot types, before skills and stacking synergy. */
export function botRate(s: GameState, bot: Bot): number {
  const tier = TIERS[bot.tier]!;
  const cooldown = tier.cooldown * (1 - 0.02 * s.hw.vram);
  return tier.speed * (1 + 0.03 * s.hw.npu) * (1 - cooldown);
}
export function skillBonus(bot: Bot, stage: number): number {
  const skill = SKILLS.find((k) => k.id === bot.skill);
  return skill && (skill.stages as readonly number[]).includes(stage) ? SKILL_BONUS * bot.skillLevel : 0;
}
export const synergy = (s: GameState, stacked: number): number =>
  stacked < 2 ? 1 : 1 + (stacked - 1) * (0.05 + 0.006 * s.hw.tops + 0.03 * Math.min(s.agents, AGENTS_MAX));
export const botBurn = (s: GameState, bot: Bot): number => TIERS[bot.tier]!.burn * burnMultiplier(s);

/* ---------- crews ---------- */

/** Bots working a CI right now. A retraining bot sits out. */
export const crewOn = (s: GameState, ci: number, now: number): Bot[] => s.bots.filter((b) => b.ci === ci && b.retrainUntil <= now);

/** Each stage's multiplier on a CI: upgrades and hardware, times the crew's matching skills. */
export function stageGains(s: GameState, crew: readonly Bot[]): number[] {
  return STAGES.map((_, i) => stageSpeed(s, i) * (1 + crew.reduce((sum, b) => sum + skillBonus(b, i), 0)));
}

/** Work units per second a crew types into Write Code, before that stage's multiplier. */
export const crewInput = (s: GameState, crew: readonly Bot[]): number => synergy(s, crew.length) * crew.reduce((sum, b) => sum + botRate(s, b), 0);

/* ---------- buckets ---------- */

export function bucketScale(s: GameState, target: string): number {
  if (target === 'new') return NEW_APP_SCALE[Math.min(s.apps.length, NEW_APP_SCALE.length - 1)]!;
  const app = s.apps.find((a) => a.id === target);
  return app ? (EDITION_SCALE[app.edition] ?? 0) : 0;
}
export const bucketCaps = (s: GameState, target: string): number[] => stageCaps(bucketScale(s, target));
/** The bars themselves, so feeding them changes the state. */
export function bucketBars(s: GameState, target: string): Bars {
  if (target === 'new') return s.newBars;
  return s.apps.find((a) => a.id === target)?.bars ?? emptyBars();
}
/** True when there is nothing left to build: full bars, or an app already on the latest edition. */
export const bucketDone = (s: GameState, target: string): boolean =>
  bucketScale(s, target) <= 0 || isComplete(bucketBars(s, target), bucketCaps(s, target));
export const bucketFraction = (s: GameState, target: string): number =>
  bucketDone(s, target) ? 1 : overall(bucketBars(s, target), bucketCaps(s, target));

/* ---------- income ---------- */

export const popularity = (app: App): number => 0.35 + 0.65 * app.hype;

export function appRates(s: GameState, app: App, now: number): { clicks: number; shares: number } {
  let m = EDITION_INCOME[app.edition]! * s.market.demand[app.genre] * popularity(app) * starMultiplier(s);
  if (app.boostUntil > now) m *= 2;
  return { clicks: CLICK_RATE * GENRE_CLICKS * m * (1 + 0.03 * s.hw.ads), shares: SHARE_RATE * GENRE_SHARES * m * (1 + 0.03 * s.hw.streamers) };
}

export function totalRates(s: GameState, now: number): { clicks: number; shares: number } {
  return s.apps.reduce(
    (sum, app) => {
      const r = appRates(s, app, now);
      return { clicks: sum.clicks + r.clicks, shares: sum.shares + r.shares };
    },
    { clicks: 0, shares: 0 }
  );
}

/* ---------- prices ---------- */

export function hwCost(s: GameState, key: HwKey, level: number = s.hw[key]): number | null {
  const def = HW_DEFS[key];
  if (level >= def.max) return null;
  const raw = def.steps ? def.steps[level]! : def.base! * def.growth! ** level;
  return Math.ceil(raw * (1 - 0.05 * s.prestige.perms.discount));
}
export const stageCost = (i: number, level: number): number => Math.ceil(STAGE_UPGRADE_BASE[i]! * STAGE_UPGRADE_GROWTH ** level);
export const toolCost = (level: number): number => Math.ceil(TOOL_BASE_COST * 1.25 ** level);
export const tierCost = (tier: number): { clicks: number; shares: number } => ({ clicks: TIERS[tier]!.clicks, shares: TIERS[tier]!.shares });
export const skillCost = (level: number): { clicks: number; shares: number } => ({ clicks: 200 * 2 ** level, shares: 30 * 2 ** level });
export const agentsCost = (level: number): { clicks: number; shares: number } => ({ clicks: Math.ceil(500 * 1.8 ** level), shares: Math.ceil(60 * 1.8 ** level) });
export const boostCost = (edition: number): { clicks: number; shares: number } => ({ clicks: BOOST_CLICKS * (1 + edition * 3), shares: BOOST_SHARES * (1 + edition * 3) });

export const tokenValue = (s: GameState, now: number): number => (s.market.blipUntil > now ? s.market.blipValue : 1);
export function packOffer(s: GameState, currency: 'clicks' | 'shares', now: number, day: string): { price: number; tokens: number } {
  const count = s.exchange.day === day ? s.exchange.count : 0;
  const base = currency === 'clicks' ? PACK_CLICKS : PACK_SHARES;
  return { price: Math.ceil(base * PACK_GROWTH ** count), tokens: Math.round(TOKEN_PACK * tokenValue(s, now)) };
}

/* ---------- acquisition ---------- */

export const runScore = (s: GameState): number => s.runClicks + OFFER_SHARE_WEIGHT * s.runShares;
export function offerThreshold(round: number): number {
  const last = OFFER_THRESHOLDS.length - 1;
  return round <= last ? OFFER_THRESHOLDS[round]! : OFFER_THRESHOLDS[last]! * 6 ** (round - last);
}
export function offerStars(s: GameState): number {
  const round = s.prestige.round;
  const base = OFFER_STARS[Math.min(round, OFFER_STARS.length - 1)]!;
  // Never below the round's base.
  return Math.max(base, Math.floor(base * Math.sqrt(runScore(s) / offerThreshold(round))));
}

/** Apps on BitSoft '98 or later. */
export const offerReadyApps = (s: GameState): number => s.apps.filter((a) => a.edition >= OFFER_EDITION).length;
/** All 12 app slots filled, every app on BitSoft '98 or later. */
export const offerMilestone = (s: GameState): boolean => s.apps.length >= OFFER_SLOTS && offerReadyApps(s) === s.apps.length;

export function formatNumber(n: number): string {
  if (n < 1000) return String(Math.floor(n));
  const units = ['K', 'M', 'B', 'T'];
  let value = n;
  let i = -1;
  while (value >= 1000 && i < units.length - 1) {
    value /= 1000;
    i++;
  }
  return (value >= 100 ? Math.floor(value).toString() : (Math.floor(value * 10) / 10).toString()) + units[i];
}
/**
 * HUD amounts: whole numbers with thousands separators up to 999,999, then 3 decimals with a unit
 * (1.000M, 1.235M). Rounding that would show 1000.000 of a unit rolls over to the next unit.
 */
export function formatHud(n: number): string {
  const units = ['M', 'B', 'T', 'Qa', 'Qi', 'Sx'];
  if (!(n >= 1_000_000)) return Math.floor(Math.max(0, n)).toLocaleString('en-US');
  let value = n / 1_000_000;
  let i = 0;
  while (i < units.length - 1 && Number(value.toFixed(3)) >= 1000) {
    value /= 1000;
    i++;
  }
  return value.toFixed(3) + units[i];
}
export const formatRate = (n: number): string => (n < 10 ? (Math.round(n * 10) / 10).toString() : formatNumber(n));
export function formatDuration(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60000));
  return minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}
export const dayKey = (now: number): string => {
  const d = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

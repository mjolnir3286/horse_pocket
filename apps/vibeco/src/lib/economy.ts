/** Derived numbers: rates, caps and prices. Pure functions of the state. */
import { emptyBars, isComplete, overall, stageCaps, type Bars } from './cascade.ts';
import {
  AGENTS_BONUS, AGENTS_MAX, BILLING_BONUS, BOOST_CLICKS, BOOST_MS, BOOST_SHARES, CLICK_RATE, CPU_BONUS, EDITION_INCOME, EDITION_SCALE,
  GENRE_CLICKS, GENRE_SHARES, HW_DEFS, NEW_APP_SCALE, NPU_BONUS, OFFER_EDITION, OFFER_SHARE_WEIGHT, OFFER_SLOTS, OFFER_STARS, OFFER_THRESHOLDS,
  PACK_CLICKS, PACK_GROWTH, PACK_SHARES, PRESTIGE_BASE_BONUS, PROMPT_TOKENS, SHARE_RATE, SKILL_BONUS, STACK_BONUS, STAGE_GATES, STAGES,
  STAGE_UPGRADE_BASE, STAGE_UPGRADE_BONUS, STAGE_UPGRADE_GROWTH, STAR_INCOME, TAP_WORK, TICKS_PER_SEC, TIERS, TOKEN_BASE_TANK, TOKEN_PACK,
  TOKEN_PER_LIMIT, TOOL_BASE_COST, TOOL_BONUS, TOPS_BONUS, VRAM_BONUS, type HwKey,
} from './config.ts';
import type { App, Bot, GameState } from './types.ts';

export const appSlots = (s: GameState): number => 1 + s.hw.slots;
export const ciCount = (s: GameState): number => 1 + s.hw.parallel;
export const stackCap = (s: GameState): number => 1 + s.hw.nodes;
export const seatCount = (s: GameState): number => 1 + s.hw.seats;
/** Total bot slots across all CIs. */
export const botCapacity = (s: GameState): number => ciCount(s) * stackCap(s);
/** True when another bot license would have a CI slot to work in. */
export const hasFreeBotSlot = (s: GameState): boolean => seatCount(s) < botCapacity(s);
/** Lowest stage upgrade level across all eight stages; gates later upgrade tiers. */
export const lowestStage = (s: GameState): number => Math.min(...s.stageLevels);

/** Lowest stage level required to buy the next level of a hardware item (0 = unlocked from the start). */
export function hwGate(key: HwKey, level: number): number {
  if (key === 'npu') return STAGE_GATES.npu;
  if (key === 'vram') return STAGE_GATES.vram;
  if (key === 'tops') return STAGE_GATES.tops;
  if (key === 'nodes') return level === 0 ? 0 : level === 1 ? STAGE_GATES.nodes2 : STAGE_GATES.nodes3;
  return 0;
}
/** Lowest stage level required to promote a bot to nextTier. */
export function tierGate(nextTier: number): number {
  if (nextTier === 1) return STAGE_GATES.pro;
  if (nextTier === 2) return STAGE_GATES.super;
  if (nextTier === 3) return STAGE_GATES.cluster;
  return 0;
}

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

const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);

/** Additive speed bonus shared by taps and bots on a CI (fraction). */
export function sharedBonus(s: GameState, crew: readonly Bot[]): number {
  return (
    STAGE_UPGRADE_BONUS * sum(s.stageLevels) +
    CPU_BONUS * (s.hw.clock + s.hw.cache + s.hw.bus + s.hw.api) +
    TOOL_BONUS * (s.tools.lint + s.tools.diff + s.tools.buildCache + s.tools.canary) +
    SKILL_BONUS * crew.reduce((acc, b) => acc + b.skillLevel, 0)
  );
}

/** Additive speed bonus for bots only on a CI (fraction). */
export function botBonus(s: GameState, crew: readonly Bot[]): number {
  const extra = Math.max(0, crew.length - 1);
  return (
    NPU_BONUS * s.hw.npu +
    VRAM_BONUS * s.hw.vram +
    extra * (STACK_BONUS + TOPS_BONUS * s.hw.tops + AGENTS_BONUS * Math.min(s.agents, AGENTS_MAX))
  );
}

/** Prestige pipeline multiplier (+5% per level). */
export const prestigeMultiplier = (s: GameState): number => 1 + PRESTIGE_BASE_BONUS * s.prestige.perms.base;

/** Work units one tap (or held ENTER repeat) adds on a CI. */
export const tapWork = (s: GameState, crew: readonly Bot[]): number =>
  TAP_WORK * (1 + sharedBonus(s, crew)) * prestigeMultiplier(s);

/** Work units per second one solo bot types (4 ticks/s). */
export function botRate(s: GameState, bot: Bot): number {
  return TIERS[bot.tier]!.tickUnits * TICKS_PER_SEC * (1 + sharedBonus(s, [bot]) + botBonus(s, [bot])) * prestigeMultiplier(s);
}

export const botBurn = (s: GameState, bot: Bot): number => TIERS[bot.tier]!.burn * burnMultiplier(s);

/* ---------- crews ---------- */

/** Bots working a CI right now. A retraining bot sits out. */
export const crewOn = (s: GameState, ci: number, now: number): Bot[] => s.bots.filter((b) => b.ci === ci && b.retrainUntil <= now);

/** Stage step multipliers: 1 on every stage because all bonuses are additive on input work. */
export function stageGains(s?: GameState, crew?: readonly Bot[]): number[] {
  void s;
  void crew;
  return STAGES.map(() => 1);
}

/** Work units per second a crew adds to Write Code. */
export function crewInput(s: GameState, crew: readonly Bot[]): number {
  if (crew.length === 0) return 0;
  const base = crew.reduce((acc, b) => acc + TIERS[b.tier]!.tickUnits, 0) * TICKS_PER_SEC;
  return base * (1 + sharedBonus(s, crew) + botBonus(s, crew)) * prestigeMultiplier(s);
}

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

/** Derived numbers: rates, caps and prices. Pure functions of the state. */
import {
  AGENTS_MAX, BOOST_MS, CPU_FOR_STAGE, EDITION_INCOME, EDITION_SCALE, GENRES, HW_DEFS, NEW_APP_SCALE, OFFER_STARS,
  OFFER_THRESHOLDS, PACK_CLICKS, PACK_GROWTH, PACK_SHARES, SKILL_BONUS, SKILLS, STAGES, STAGE_TOTAL, STAGE_UPGRADE_BONUS,
  STAR_INCOME, TIERS, TOKEN_BASE_DAILY, TOKEN_BASE_TANK, TOKEN_PACK, TOKEN_PER_LIMIT, TOOLS, type HwKey,
} from './config.ts';
import type { App, Bot, GameState } from './types.ts';

export const appSlots = (s: GameState): number => 1 + s.hw.slots;
export const ciCount = (s: GameState): number => 1 + s.hw.parallel;
export const stackCap = (s: GameState): number => 1 + s.hw.nodes;
export const seatCount = (s: GameState): number => 1 + s.hw.seats;

export const tankSize = (s: GameState): number =>
  Math.round((TOKEN_BASE_TANK + s.hw.tokenLimit * TOKEN_PER_LIMIT) * (1 + 0.4 * s.prestige.perms.ceiling));
export const dailyRegen = (s: GameState): number => TOKEN_BASE_DAILY * (1 + 0.08 * s.hw.billing);
export const burnMultiplier = (s: GameState): number => 1 - 0.02 * Math.min(s.hw.contextWindow, HW_DEFS.contextWindow.max);
export const offlineCapHours = (s: GameState): number => 12 + 3 * s.prestige.perms.offline;
export const starMultiplier = (s: GameState): number => 1 + STAR_INCOME * s.prestige.lifetime;
export const coolingMultiplier = (s: GameState): number => 1 - 0.025 * Math.min(s.hw.stars, HW_DEFS.stars.max);
export const boostLength = (s: GameState): number => BOOST_MS * (1 + 0.025 * s.hw.stars);

export function stageSpeed(s: GameState, i: number): number {
  const cpu = 1 + 0.04 * s.hw[CPU_FOR_STAGE[i]!];
  const stage = 1 + STAGE_UPGRADE_BONUS * s.stageLevels[i]!;
  const tool = TOOLS.filter((t) => t.stages.includes(i)).reduce((m, t) => m * (1 + 0.02 * s.tools[t.key]), 1);
  return cpu * stage * tool * (1 + 0.05 * s.prestige.perms.base);
}

/** Work units per second one bot adds on a stage, before stacking synergy. */
export function botRate(s: GameState, bot: Bot, stage: number): number {
  const tier = TIERS[bot.tier]!;
  const cooldown = tier.cooldown * (1 - 0.02 * s.hw.vram);
  const skill = SKILLS.find((k) => k.id === bot.skill);
  const bonus = skill && (skill.stages as readonly number[]).includes(stage) ? 1 + SKILL_BONUS * bot.skillLevel : 1;
  return tier.speed * (1 + 0.03 * s.hw.npu) * (1 - cooldown) * bonus;
}
export const synergy = (s: GameState, stacked: number): number =>
  stacked < 2 ? 1 : 1 + (stacked - 1) * (0.05 + 0.006 * s.hw.tops + 0.03 * Math.min(s.agents, AGENTS_MAX));
export const botBurn = (s: GameState, bot: Bot): number => TIERS[bot.tier]!.burn * burnMultiplier(s);

/* ---------- buckets ---------- */

export function bucketScale(s: GameState, target: string): number {
  if (target === 'new') return NEW_APP_SCALE[Math.min(s.apps.length, NEW_APP_SCALE.length - 1)]!;
  const app = s.apps.find((a) => a.id === target);
  return app ? (EDITION_SCALE[app.edition] ?? 0) : 0;
}
export const bucketTotal = (s: GameState, target: string): number => bucketScale(s, target) * STAGE_TOTAL;
export function bucketWork(s: GameState, target: string): number {
  if (target === 'new') return s.newWork;
  return s.apps.find((a) => a.id === target)?.work ?? 0;
}
export function bucketFraction(s: GameState, target: string): number {
  const total = bucketTotal(s, target);
  return total > 0 ? Math.min(1, bucketWork(s, target) / total) : 1;
}
/** Stage being worked on (0-7), or 8 when the bucket is full. */
export function currentStage(work: number, scale: number): number {
  let end = 0;
  for (let i = 0; i < STAGES.length; i++) {
    end += STAGES[i]!.work * scale;
    if (work < end - 1e-6) return i;
  }
  return STAGES.length;
}
export function stageFractions(work: number, scale: number): number[] {
  let start = 0;
  return STAGES.map((st) => {
    const size = st.work * scale;
    const f = size > 0 ? Math.max(0, Math.min(1, (work - start) / size)) : 1;
    start += size;
    return f;
  });
}

/* ---------- income ---------- */

export const popularity = (app: App): number => 0.35 + 0.65 * app.hype;

export function appRates(s: GameState, app: App, now: number): { clicks: number; shares: number } {
  const genre = GENRES[app.genre];
  let m = EDITION_INCOME[app.edition]! * s.market.demand[app.genre] * popularity(app) * starMultiplier(s);
  if (app.boostUntil > now) m *= 2;
  // Security apps come in bursts (averages out to 1).
  if (app.genre === 'security') m *= 1 + 0.6 * Math.sin(now / 20000 + app.id.length);
  return { clicks: genre.clicks * m * (1 + 0.03 * s.hw.ads), shares: genre.shares * m * (1 + 0.03 * s.hw.streamers) };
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
export const stageCost = (i: number, level: number): number => Math.ceil(4 * STAGES[i]!.work * 1.035 ** level);
export const toolCost = (level: number): number => Math.ceil(200 * 1.25 ** level);
export const tierCost = (tier: number): { clicks: number; shares: number } => ({ clicks: TIERS[tier]!.clicks, shares: TIERS[tier]!.shares });
export const skillCost = (level: number): { clicks: number; shares: number } => ({ clicks: 150 * 2 ** level, shares: 50 * 2 ** level });
export const agentsCost = (level: number): { clicks: number; shares: number } => ({ clicks: Math.ceil(300 * 1.8 ** level), shares: Math.ceil(100 * 1.8 ** level) });

export const tokenValue = (s: GameState, now: number): number => (s.market.blipUntil > now ? s.market.blipValue : 1);
export function packOffer(s: GameState, currency: 'clicks' | 'shares', now: number, day: string): { price: number; tokens: number } {
  const count = s.exchange.day === day ? s.exchange.count : 0;
  const base = currency === 'clicks' ? PACK_CLICKS : PACK_SHARES;
  return { price: Math.ceil(base * PACK_GROWTH ** count), tokens: Math.round(TOKEN_PACK * tokenValue(s, now)) };
}

/* ---------- acquisition ---------- */

export const runScore = (s: GameState): number => s.runClicks + 2 * s.runShares;
export function offerThreshold(round: number): number {
  const last = OFFER_THRESHOLDS.length - 1;
  return round <= last ? OFFER_THRESHOLDS[round]! : OFFER_THRESHOLDS[last]! * 6 ** (round - last);
}
export function offerStars(s: GameState): number {
  const round = s.prestige.round;
  const base = OFFER_STARS[Math.min(round, OFFER_STARS.length - 1)]!;
  return Math.max(1, Math.floor(base * Math.sqrt(runScore(s) / offerThreshold(round))));
}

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

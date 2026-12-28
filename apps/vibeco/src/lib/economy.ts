/** Derived numbers: rates, caps and prices. Pure functions of the state. */
import { emptyBars, isComplete, overall, stageCaps, type Bars } from './cascade.ts';
import {
  AGENTS_BONUS, AGENTS_MAX, BOOST_CLICKS, BOOST_MS, BOOST_SHARES, CLICK_RATE, CPU_BONUS, CPU_FOR_STAGE, EDITION_CYCLES, EDITION_INCOME,
  GENRE_CLICKS, GENRE_SHARES, HW_DEFS, HW_KEYS, NEW_APP_CYCLES, NPU_BONUS, OFFER_EDITION, OFFER_SHARE_WEIGHT, OFFER_SLOTS, OFFER_STARS, OFFER_THRESHOLDS,
  BOT_CYCLE_MS, PACK_CLICKS, PACK_GROWTH, PACK_SHARES, PRESTIGE_BASE_BONUS, PROMPT_TOKENS, SHARE_RATE, SKILL_BONUS, SKILLS, STACK_BONUS, STAGES,
  STAGE_UPGRADE_BASE, STAGE_UPGRADE_GROWTH, STAGE_WEIGHT_CAP, STAGE_WEIGHT_STEP, STAR_INCOME, TAP_WORK, TICKS_PER_SEC, TIERS, TOKEN_BASE_TANK, TOKEN_PACK,
  TOKEN_PER_LIMIT, TOOL_BASE_COST, TOOL_BONUS, TOOL_COST_GROWTH, TOOLS, TOPS_SKILL_BONUS, UNLOCK_GATES, VRAM_COOLDOWN_CUT, type HwKey,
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
/** Total levels purchased in the CI Pipeline category (stage speed + Dev Tools). */
export const pipelineLevels = (s: GameState): number =>
  s.stageLevels.reduce((sum, lv) => sum + lv, 0) + TOOLS.reduce((sum, t) => sum + s.tools[t.key], 0);
/** Total levels purchased in the Hardware category (all Hardware rows). */
export const hardwareLevels = (s: GameState): number =>
  HW_KEYS.reduce((sum, k) => sum + s.hw[k], 0);
/** Total levels purchased in the AI Bots category (bot skills + promotions + AGENTS.md). */
export const botLevels = (s: GameState): number =>
  s.agents + s.bots.reduce((sum, b) => sum + b.tier + b.skillLevel, 0);
/** Maximum saved free boosts (1 per shipped app). */
export const savedBoostCap = (s: GameState): number => s.apps.length;

/** Hardware category levels required to buy the next level of a hardware item (0 = unlocked from the start). */
export function hwGate(key: HwKey, level: number): number {
  if (key === 'npu') return UNLOCK_GATES.hardware.npu;
  if (key === 'vram') return UNLOCK_GATES.hardware.vram;
  if (key === 'tops') return UNLOCK_GATES.hardware.tops;
  if (key === 'nodes') return level === 0 ? 0 : level === 1 ? UNLOCK_GATES.hardware.nodes2 : UNLOCK_GATES.hardware.nodes3;
  return 0;
}
/** AI Bots category levels required to promote a bot to nextTier. */
export function tierGate(nextTier: number): number {
  if (nextTier === 1) return UNLOCK_GATES.bots.pro;
  if (nextTier === 2) return UNLOCK_GATES.bots.super;
  if (nextTier === 3) return UNLOCK_GATES.bots.cluster;
  return 0;
}

export const tankSize = (s: GameState): number =>
  Math.round((TOKEN_BASE_TANK + s.hw.tokenLimit * TOKEN_PER_LIMIT) * (1 + 0.4 * s.prestige.perms.ceiling));
/** Tokens the Daily Usage Reset fills to at local midnight: the full tank, plus the Billing Cycle bonus. */
/** The Daily Usage Reset fills the tank to exactly its max, whatever the upgrades. */
export const resetTarget = (s: GameState): number => tankSize(s);
/** Tokens the tank needs before bots that ran dry take a new prompt. */
export const promptTokens = (s: GameState): number => Math.min(tankSize(s), Math.max(PROMPT_TOKENS, Math.round(tankSize(s) * 0.025)));
/** Bots can work: not waiting after running dry, and with Tokens left. */
export const botsPaused = (s: GameState): boolean => s.tokenPause || s.tokens < 1;
export const burnMultiplier = (s: GameState): number => 1 - 0.02 * Math.min(s.hw.contextWindow, HW_DEFS.contextWindow.max);
export const offlineCapHours = (s: GameState): number => 12 + 3 * s.prestige.perms.offline;
export const starMultiplier = (s: GameState): number => 1 + STAR_INCOME * s.prestige.lifetime;
export const coolingMultiplier = (s: GameState): number => 1 - 0.025 * Math.min(s.hw.stars, HW_DEFS.stars.max);
export const boostLength = (s: GameState): number => BOOST_MS * (1 + 0.025 * s.hw.embeds);


/** Additive speed bonus for bots only on a CI (fraction). */
export function botBonus(s: GameState, crew: readonly Bot[]): number {
  const extra = Math.max(0, crew.length - 1);
  return (
    NPU_BONUS * s.hw.npu +
    extra * (STACK_BONUS + AGENTS_BONUS * Math.min(s.agents, AGENTS_MAX))
  );
}

/** Prestige pipeline multiplier (+5% per level). */
export const prestigeMultiplier = (s: GameState): number => 1 + PRESTIGE_BASE_BONUS * s.prestige.perms.base;

/** Work units one tap (or held ENTER repeat) adds on a CI. */
export function tapWork(s: GameState): number {
  return TAP_WORK * prestigeMultiplier(s);
}

/** Share of each cycle a bot spends cooling down: its tier's share, cut 2% per VRAM level. */
export function botCooldown(s: GameState, bot: Bot): number {
  const vram = Math.min(s.hw.vram, HW_DEFS.vram.max);
  return TIERS[bot.tier]!.cooldown * (1 - VRAM_COOLDOWN_CUT * vram);
}

/**
 * Bots work in bursts and pause for a cooldown. While bursting, a bot runs 1 / (1 - tier cooldown) times
 * its old steady rate, so with no VRAM its average over a full cycle equals that steady rate
 * (a Free bot averages 4 units/s, the same as held ENTER at 4/s), and VRAM raises the average.
 */
const burstFactor = (bot: Bot): number => 1 / (1 - TIERS[bot.tier]!.cooldown);

/** Average work units per second one solo bot delivers, cooldowns included. */
export function botRate(s: GameState, bot: Bot): number {
  const duty = (1 - botCooldown(s, bot)) * burstFactor(bot);
  return TIERS[bot.tier]!.tickUnits * TICKS_PER_SEC * duty * (1 + botBonus(s, [bot])) * prestigeMultiplier(s);
}

/** Milliseconds a bot spends thinking (cooling down) before each work chunk. */
export const thinkMs = (s: GameState, bot: Bot): number => BOT_CYCLE_MS * botCooldown(s, bot);
/** Milliseconds of work in one chunk. */
export const workMs = (s: GameState, bot: Bot): number => BOT_CYCLE_MS - thinkMs(s, bot);
/** Tokens a bot pays up front for one work chunk: its burn over a whole cycle, so the average burn is unchanged. */
export const chunkCost = (s: GameState, bot: Bot): number => botBurn(s, bot) * (BOT_CYCLE_MS / 1000);
/** True while an assigned, working bot is in its cooldown pause. */
export const botThinking = (bot: Bot): boolean => bot.phase === 0;
/** True while a bot waits for enough Tokens to pay its next work chunk. */
export const botWaiting = (bot: Bot): boolean => bot.phase === 2;

export const botBurn = (s: GameState, bot: Bot): number => TIERS[bot.tier]!.burn * burnMultiplier(s);

/* ---------- crews ---------- */

/** Bots working a CI right now. A retraining bot sits out. */
export const crewOn = (s: GameState, ci: number, now: number): Bot[] => s.bots.filter((b) => b.ci === ci && b.retrainUntil <= now);

/** A bot's Agent Skill bonus on a stage (+15% per level), boosted by TOPS (+2% of the bonus per level). */
export function skillBonus(s: GameState, bot: Bot, stage: number): number {
  const skill = SKILLS.find((k) => k.id === bot.skill);
  if (!skill || !(skill.stages as readonly number[]).includes(stage)) return 0;
  return SKILL_BONUS * bot.skillLevel * (1 + TOPS_SKILL_BONUS * Math.min(s.hw.tops, HW_DEFS.tops.max));
}

/** Effective weight of stage `i`: starting weight plus direct per-level raises, capped at 1.00. */
export function stageWeight(s: GameState, i: number): number {
  return Math.min(STAGE_WEIGHT_CAP, STAGES[i]!.weight + STAGE_WEIGHT_STEP * (s.stageLevels[i] ?? 0));
}

/** Per-stage-pair work multiplier (CPU + Dev Tool + crew Agent Skills for that stage only). */
export function stageMultiplier(s: GameState, crew: readonly Bot[], i: number): number {
  const tool = TOOLS.find((x) => (x.stages as readonly number[]).includes(i));
  return (
    1 +
    CPU_BONUS * s.hw[CPU_FOR_STAGE[i]!] +
    (tool ? TOOL_BONUS * s.tools[tool.key] : 0) +
    crew.reduce((acc, b) => acc + skillBonus(s, b, i), 0)
  );
}

/**
 * Progress added to each stage bar (0..100) per 1 unit of incoming work:
 * `stageWeight(s, i) * stageMultiplier(s, crew, i)`.
 * Bot-wide bonuses stay on input work (`crewInput`/`botBurstRate`), and Prestige multiplies input.
 */
export function stageGains(s: GameState, crew: readonly Bot[]): number[] {
  return STAGES.map((_, i) => stageWeight(s, i) * stageMultiplier(s, crew, i));
}

/** Average work units per second a crew adds to Write Code, cooldowns included. */
export function crewInput(s: GameState, crew: readonly Bot[]): number {
  if (crew.length === 0) return 0;
  const base = crew.reduce((acc, b) => acc + TIERS[b.tier]!.tickUnits * (1 - botCooldown(s, b)) * burstFactor(b), 0) * TICKS_PER_SEC;
  return base * (1 + botBonus(s, crew)) * prestigeMultiplier(s);
}

/** Work units per second one bot produces while it is in its work burst. */
export function botBurstRate(s: GameState, bot: Bot, crew: readonly Bot[]): number {
  return TIERS[bot.tier]!.tickUnits * TICKS_PER_SEC * burstFactor(bot) * (1 + botBonus(s, crew)) * prestigeMultiplier(s);
}

/* ---------- buckets ---------- */

/** Total pipeline cycles required for `target`. */
export function bucketCycles(s: GameState, target: string): number {
  if (target === 'new') return NEW_APP_CYCLES[Math.min(s.apps.length, NEW_APP_CYCLES.length - 1)]!;
  const app = s.apps.find((a) => a.id === target);
  return app ? (EDITION_CYCLES[app.edition] ?? 0) : 0;
}
/** Alias kept for compatibility with callers that read a target's cycle count. */
export const bucketScale = bucketCycles;

/** Completed pipeline cycles so far for `target`. */
export function bucketCyclesDone(s: GameState, target: string): number {
  if (target === 'new') return s.newCycles;
  return s.apps.find((a) => a.id === target)?.cycles ?? 0;
}

/** Updates completed pipeline cycles for `target`. */
export function setBucketCyclesDone(s: GameState, target: string, cycles: number): void {
  if (target === 'new') {
    s.newCycles = cycles;
    return;
  }
  const app = s.apps.find((a) => a.id === target);
  if (app) app.cycles = cycles;
}

export function bucketCaps(s?: GameState, target?: string): number[] {
  void s;
  void target;
  return stageCaps();
}
/** The bars themselves, so feeding them changes the state. */
export function bucketBars(s: GameState, target: string): Bars {
  if (target === 'new') return s.newBars;
  return s.apps.find((a) => a.id === target)?.bars ?? emptyBars();
}
/** True when there is nothing left to build: all cycles completed, or an app already on the latest edition. */
export const bucketDone = (s: GameState, target: string): boolean =>
  isComplete(bucketCyclesDone(s, target), bucketCycles(s, target));
export const bucketFraction = (s: GameState, target: string): number =>
  bucketDone(s, target) ? 1 : overall(bucketBars(s, target), bucketCyclesDone(s, target), bucketCycles(s, target));

/* ---------- income ---------- */

export const popularity = (app: App): number => 0.35 + 0.65 * app.hype;

export function appRates(s: GameState, app: App, now: number): { clicks: number; shares: number } {
  let m = EDITION_INCOME[app.edition]! * s.market.demand[app.genre] * popularity(app) * starMultiplier(s);
  if (app.boostUntil > now) m *= 2;
  return { clicks: CLICK_RATE * GENRE_CLICKS * m * (1 + 0.03 * s.hw.ads), shares: SHARE_RATE * GENRE_SHARES * m * (1 + 0.04 * s.hw.streamers) };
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
export const toolCost = (level: number): number => Math.ceil(TOOL_BASE_COST * TOOL_COST_GROWTH ** level);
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

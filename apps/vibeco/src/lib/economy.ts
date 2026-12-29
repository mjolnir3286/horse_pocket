import {
  APP_SLOTS, BASE_YIELD, BOT_EFF_BASE, BOT_EFF_GROWTH, BOT_EFF_MAX, BOT_OUT_BASE, BOT_OUT_GROWTH, BOT_OUT_MAX, BOT_SPEED_BASE, BOT_SPEED_GROWTH,
  BOT_SPEED_MAX, CURRENCIES, DAILY_BONUS_BASE, DAILY_BONUS_PER_STEP, DAILY_CAP_HOURS, EDITION_BASE_RECIPES, EDITION_MIN, EDITION_MULT, EDITION_SCALE,
  INPUT_FLOOR, MILESTONE_EVERY, NEW_APP_RECIPES, OFFER_BASE, OFFER_MULTIPLIERS, OFFLINE_BASE_H, OFFLINE_PER_LEVEL_H, PERKS, PULSE_BELOW, SPEED_LEVEL_CAP, SPEED_PER_LEVEL,
  STAGES, TOKEN_RATE, speedPayIndex, type Currency, type PerkKey, type Recipe,
} from './config.ts';
import type { BuyMult } from './bulk.ts';
import type { App, GameState } from './types.ts';

export const dayKey = (now: number): string => {
  const d = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** Whole numbers with commas below 1,000,000; M, B, T, Qa, Qi, Sx with 3 decimals from 1,000,000. */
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

export const curIndex = (c: Currency): number => CURRENCIES.indexOf(c);

export const prestigeSpeed = (s: GameState): number => 1 + 6 * s.perks.speed;
export const botSpeed = (s: GameState, i: number): number => (i === 0 ? 1 + 0.05 * s.bots[0]!.speed : 1);
export const speedMult = (s: GameState, i: number): number => SPEED_PER_LEVEL ** s.speed[i]! * prestigeSpeed(s) * botSpeed(s, i);
/** Stage timer in seconds. */
export const stageTimer = (s: GameState, i: number): number => STAGES[i]!.base / speedMult(s, i);
export const isPulsing = (s: GameState, i: number): boolean => stageTimer(s, i) < PULSE_BELOW;
export const cyclesPerSecond = (s: GameState, i: number): number => speedMult(s, i) / STAGES[i]!.base;

export const milestoneMult = (level: number): number => 2 ** Math.floor(level / MILESTONE_EVERY);
export const stageYield = (s: GameState, i: number): number =>
  BASE_YIELD * milestoneMult(s.speed[i]!) * (1 + 0.1 * s.bots[i]!.out) * (1 + 0.5 * s.perks.output);

/** Tokens for the level-up that reaches `level` (0 when it is not a milestone). */
export function milestoneTokens(i: number, level: number): number {
  if (level <= 0 || level % MILESTONE_EVERY !== 0) return 0;
  return Math.max(1, Math.round(STAGES[i]!.factor * (level / MILESTONE_EVERY) ** 1.5));
}

/** Currency cost of raising stage i from `level` to `level + 1`. */
export const speedCost = (i: number, level: number): number => Math.ceil(STAGES[i]!.speedBase * STAGES[i]!.speedGrowth ** level);

export interface SpeedQuote {
  count: number;
  cost: number | null;
  tokens: number;
  can: boolean;
  atMax: boolean;
}

/** Bulk quote for a stage speed upgrade, including milestone Token costs. Fixed ×N is atomic. */
export function quoteSpeed(s: GameState, i: number, mult: BuyMult): SpeedQuote {
  const level = s.speed[i]!;
  const remaining = SPEED_LEVEL_CAP - level;
  const pay = s.cur[speedPayIndex(i)]!;
  if (remaining <= 0) return { count: 0, cost: null, tokens: 0, can: false, atMax: true };
  if (mult === 'max') {
    let cost = 0;
    let tokens = 0;
    let count = 0;
    while (count < remaining) {
      const c = speedCost(i, level + count);
      const t = milestoneTokens(i, level + count + 1);
      if (cost + c > pay || tokens + t > s.tokens) break;
      cost += c;
      tokens += t;
      count++;
    }
    if (count > 0) return { count, cost, tokens, can: true, atMax: false };
    return { count: 0, cost: speedCost(i, level), tokens: milestoneTokens(i, level + 1), can: false, atMax: false };
  }
  if (remaining < mult) return { count: 0, cost: null, tokens: 0, can: false, atMax: false };
  let cost = 0;
  let tokens = 0;
  for (let n = 0; n < mult; n++) {
    cost += speedCost(i, level + n);
    tokens += milestoneTokens(i, level + n + 1);
  }
  const can = pay >= cost && s.tokens >= tokens;
  return { count: can ? mult : 0, cost, tokens, can, atMax: false };
}

export type BotUpgrade = 'out' | 'eff' | 'speed';
export function botUpgradeMax(i: number, kind: BotUpgrade): number {
  if (kind === 'out') return BOT_OUT_MAX;
  if (kind === 'speed') return i === 0 ? BOT_SPEED_MAX : 0;
  return i === 0 ? 0 : BOT_EFF_MAX;
}
export function botUpgradeCost(i: number, kind: BotUpgrade, level: number): number {
  if (kind === 'out') return Math.ceil(BOT_OUT_BASE[i]! * BOT_OUT_GROWTH ** level);
  if (kind === 'speed') return Math.ceil(BOT_SPEED_BASE * BOT_SPEED_GROWTH ** level);
  return Math.ceil(BOT_EFF_BASE[i]! * BOT_EFF_GROWTH ** level);
}
export const botUpgradeLabel = (kind: BotUpgrade): string =>
  kind === 'out' ? 'Output +10%/lv' : kind === 'speed' ? 'Speed +5%/lv' : 'Input cost −3%/lv';

export interface BulkQuote {
  count: number;
  cost: number | null;
  can: boolean;
  atMax: boolean;
}
export function quoteBotUpgrade(s: GameState, i: number, kind: BotUpgrade, mult: BuyMult): BulkQuote {
  const level = s.bots[i]![kind];
  const max = botUpgradeMax(i, kind);
  const remaining = max - level;
  if (remaining <= 0) return { count: 0, cost: null, can: false, atMax: true };
  if (mult === 'max') {
    let cost = 0;
    let count = 0;
    while (count < remaining) {
      const c = botUpgradeCost(i, kind, level + count);
      if (cost + c > s.tokens) break;
      cost += c;
      count++;
    }
    if (count > 0) return { count, cost, can: true, atMax: false };
    return { count: 0, cost: botUpgradeCost(i, kind, level), can: false, atMax: false };
  }
  if (remaining < mult) return { count: 0, cost: null, can: false, atMax: false };
  let cost = 0;
  for (let n = 0; n < mult; n++) cost += botUpgradeCost(i, kind, level + n);
  const can = s.tokens >= cost;
  return { count: can ? mult : 0, cost, can, atMax: false };
}

/** Input multiplier from the bot efficiency upgrade, never below 40% of base. */
export const inputFactor = (s: GameState, i: number): number => Math.max(INPUT_FLOOR, 1 - 0.03 * s.bots[i]!.eff);
export function stageInputs(s: GameState, i: number): { index: number; amount: number }[] {
  const f = inputFactor(s, i);
  return Object.entries(STAGES[i]!.inputs).map(([c, v]) => ({ index: curIndex(c as Currency), amount: (v as number) * f }));
}
export const hasInputs = (s: GameState, i: number): boolean => stageInputs(s, i).every((x) => s.cur[x.index]! >= x.amount - 1e-9);

export const recipeList = (r: Recipe): { currency: Currency; amount: number }[] =>
  CURRENCIES.filter((c) => (r[c] ?? 0) > 0).map((c) => ({ currency: c, amount: r[c]! }));
export const canPayRecipe = (s: GameState, r: Recipe): boolean => recipeList(r).every((x) => s.cur[curIndex(x.currency)]! >= x.amount - 1e-9);
export function payRecipe(s: GameState, r: Recipe): void {
  for (const x of recipeList(r)) s.cur[curIndex(x.currency)]! -= x.amount;
}

/** Recipe for deploying the next app (null when all 12 slots are filled). */
export const nextAppRecipe = (s: GameState): Recipe | null => (s.apps.length < APP_SLOTS ? NEW_APP_RECIPES[s.apps.length]! : null);

/** Edition recipe for app k (0-based) upgrading to target edition t (1..3). */
export function editionRecipe(k: number, t: number): Recipe {
  const base = EDITION_BASE_RECIPES[k]!;
  const mult = EDITION_MULT[t - 1]!;
  const min = EDITION_MIN[t - 1]!;
  const out: Recipe = {};
  for (const c of CURRENCIES) {
    const b = base[c] ?? 0;
    const m = min[c] ?? 0;
    if (b === 0 && m === 0) continue;
    const v = Math.max(b * mult, m) * EDITION_SCALE;
    if (v > 0) out[c] = v;
  }
  return out;
}

export const editionSteps = (s: GameState): number => s.apps.reduce((n, a) => n + a.edition, 0);
export const tokenRate = (app: App, now: number): number => TOKEN_RATE[app.edition]! * (app.boostUntil > now ? 2 : 1);
export const tokenCap = (app: App): number => TOKEN_RATE[app.edition]! * DAILY_CAP_HOURS;
export const atTokenCap = (app: App): boolean => app.pending >= tokenCap(app) - 1e-9;
export const dailyBonus = (s: GameState): number => DAILY_BONUS_BASE + DAILY_BONUS_PER_STEP * editionSteps(s);

export const offerStars = (s: GameState): number =>
  Math.round(OFFER_BASE * ((s.apps.length + editionSteps(s)) / 10) * (OFFER_MULTIPLIERS[s.perks.offer] ?? 1));

export const offlineCapMs = (s: GameState): number => (OFFLINE_BASE_H + OFFLINE_PER_LEVEL_H * s.perks.offline) * 3_600_000;

export const perkLevel = (s: GameState, key: PerkKey): number => (key === 'autoCollect' ? (s.perks.autoCollect ? 1 : 0) : s.perks[key]);
export function perkCost(s: GameState, key: PerkKey): number | null {
  const def = PERKS.find((p) => p.key === key)!;
  return def.costs[perkLevel(s, key)] ?? null;
}

export function formatTimer(seconds: number): string {
  if (seconds < 0.01) return '<0.01s';
  if (seconds < 1) return seconds.toFixed(2) + 's';
  if (seconds < 10) return seconds.toFixed(1) + 's';
  if (seconds < 60) {
    const total = Math.ceil(seconds);
    if (total >= 60) return '1m0s';
    return total + 's';
  }
  if (seconds < 3600) {
    const total = Math.ceil(seconds);
    if (total >= 3600) return '1h0m';
    return Math.floor(total / 60) + 'm' + (total % 60) + 's';
  }
  const total = Math.ceil(seconds / 60);
  return Math.floor(total / 60) + 'h' + (total % 60) + 'm';
}

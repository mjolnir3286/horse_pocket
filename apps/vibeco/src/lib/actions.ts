/** Player actions. Each mutates the state and returns false when it isn't allowed. */
import {
  AGENTS_MAX, AUTO_CASH_COST, BOT_NAMES, BUGS_PER_APP, EDITIONS, HW_DEFS, LAUNCH_CLICKS, LAUNCH_SHARES, PERMS, QOL, RETRAIN_MS,
  RETRAIN_TOKENS, SKILL_MAX, STAGE_GATES, STAGE_UPGRADE_MAX, STAGES, TAP_SHARE_EVERY, TIERS, TOOL_MAX, UPDATE_TOKEN_SHARE,
  type Genre, type HwKey, type PermKey, type QolKey, type SkillId, type ToolKey,
} from './config.ts';
import { quoteBulk, type BuyMult } from './bulk.ts';
import { emptyBars } from './cascade.ts';
import {
  agentsCost, boostCost, boostLength, bucketBars, bucketCaps, bucketDone, ciCount, crewInput, crewOn, dayKey, hasFreeBotSlot, hwCost, hwGate,
  lowestStage, offerStars, packOffer, resetTarget, seatCount, skillBonus, skillCost, stackCap, stageCost, stageGains, tankSize, tapWork, tierCost,
  tierGate, toolCost,
} from './economy.ts';
import { bestTarget, canBuild, feedBuild, logLine, postChat } from './engine.ts';
import { newGame } from './state.ts';
import type { App, Emblem, GameState } from './types.ts';

function pay(s: GameState, clicks: number, shares = 0): boolean {
  if (s.clicks < clicks || s.shares < shares) return false;
  s.clicks -= clicks;
  s.shares -= shares;
  return true;
}

/** One press of ENTER on a CI. Single taps and held repeats both add one unit of work times shared bonuses. */
export function pressEnter(s: GameState, ci: number, now: number = Date.now(), heldRepeat = false): boolean {
  const target = s.cis[ci]?.target;
  if (!target || !canBuild(s, target) || bucketDone(s, target)) return false;
  // The tutorial's first app takes one ENTER per stage, to show the flow.
  if (s.tutorial >= 0 && s.apps.length === 0 && target === 'new') {
    const ok = tutorialStageTap(s);
    if (ok) awardTapIncome(s);
    return ok;
  }
  const crew = crewOn(s, ci, now);
  const units = heldRepeat ? heldRepeatWork(s) : tapWork(s);
  const used = feedBuild(s, target, stageGains(s, crew), units);
  if (used <= 0) return false;
  awardTapIncome(s);
  return true;
}

function awardTapIncome(s: GameState): void {
  s.clicks += 1;
  s.runClicks += 1;
  s.tapCount += 1;
  if (s.tapCount % TAP_SHARE_EVERY === 0) {
    s.shares += 1;
    s.runShares += 1;
  }
}

/** Work for one held-ENTER auto-repeat: one Free bot base tick (1 unit) times shared bonuses. */
export function heldRepeatWork(s: GameState): number {
  return tapWork(s);
}

/**
 * One tutorial ENTER finishes the furthest stage that has started and bumps the next one.
 * A save already partway through the first app only moves forward.
 */
function tutorialStageTap(s: GameState): boolean {
  const bars = s.newBars;
  const caps = bucketCaps(s, 'new');
  const last = caps.length - 1;
  let stage = 0;
  for (let i = 1; i <= last; i++) if (bars[i]! > 1e-7) stage = i;
  if (stage === last) {
    for (let i = 0; i <= last; i++) bars[i] = caps[i]!;
    logLine(s, 'Deploy done · New App #1');
    logLine(s, 'New App #1 ready to ship');
    return true;
  }
  for (let i = 0; i <= last; i++) bars[i] = 0;
  bars[stage + 1] = 1;
  logLine(s, `${STAGES[stage]!.name} done · New App #1`);
  return true;
}

export function retarget(s: GameState, ci: number, target: string): boolean {
  if (ci < 0 || ci >= ciCount(s) || (target !== 'new' && !s.apps.some((a) => a.id === target))) return false;
  s.cis[ci] = { target };
  return true;
}

export interface NewAppInput {
  name: string;
  genre: Genre;
  accent: number;
  emblem: Emblem;
}

export function shipApp(s: GameState, input: NewAppInput, now: number, rng: () => number = Math.random): App | null {
  if (!canBuild(s, 'new') || !bucketDone(s, 'new')) return null;
  const app: App = {
    id: 'app' + s.nextAppId,
    name: input.name.trim().slice(0, 18) || 'Untitled',
    genre: input.genre,
    style: rng() < 0.5 ? 0 : 1,
    accent: input.accent,
    emblem: input.emblem,
    edition: 0,
    bars: emptyBars(),
    hype: 1,
    boostUntil: 0,
    freeBoost: false,
    bugsFound: [],
  };
  s.apps.push(app);
  s.nextAppId += 1;
  s.newBars = emptyBars();
  s.unlocks.maxApps = Math.max(s.unlocks.maxApps, s.apps.length);
  logLine(s, `${app.name} shipped on BitSoft ${EDITIONS[0]}`);
  // Launch day traffic.
  s.clicks += LAUNCH_CLICKS;
  s.shares += LAUNCH_SHARES;
  // With no free slot left, CIs building new apps move to this app's next edition.
  if (!canBuild(s, 'new') && s.bots.length > 0) s.cis = s.cis.map((c) => (c.target === 'new' ? { target: app.id } : c));
  if (s.bots.length === 0) {
    hireBot(s);
    s.cis[0] = { target: canBuild(s, 'new') ? 'new' : app.id };
    postChat(s, BOT_NAMES[0]!, `Hi Boss! ${app.name} is live. Put me on CI 1.`, true);
    s.lastAlertAt = now;
  }
  return app;
}

function hireBot(s: GameState): void {
  s.bots.push({ name: BOT_NAMES[s.bots.length]!, tier: 0, ci: null, skill: null, skillLevel: 0, retrainUntil: 0 });
  s.unlocks.botsHired = Math.max(s.unlocks.botsHired, s.bots.length);
}

/** Ships the next BitSoft edition of an app whose bucket is full. */
export function updateApp(s: GameState, id: string): boolean {
  const app = s.apps.find((a) => a.id === id);
  if (!app || app.edition >= 3 || !bucketDone(s, id)) return false;
  app.edition += 1;
  app.bars = emptyBars();
  app.hype = 1;
  app.bugsFound = [];
  s.unlocks.maxEdition = Math.max(s.unlocks.maxEdition, app.edition);
  s.tokens += tankSize(s) * UPDATE_TOKEN_SHARE;
  logLine(s, `${app.name} updated to BitSoft ${EDITIONS[app.edition]}`);
  return true;
}

/** Assigns or removes a bot. A CI holds up to the Node Links cap. */
export function toggleAssign(s: GameState, bot: number, ci: number): boolean {
  const b = s.bots[bot];
  if (!b || ci < 0 || ci >= ciCount(s)) return false;
  if (b.ci === ci) {
    b.ci = null;
    return true;
  }
  const crew = s.bots.filter((x) => x.ci === ci);
  if (crew.length >= stackCap(s)) {
    // A single-bot CI swaps, which is what a tap means there.
    if (stackCap(s) !== 1) return false;
    crew[0]!.ci = null;
  }
  b.ci = ci;
  return true;
}

/** Buys hardware levels under `mult` (fixed ×N is atomic; 'max' buys all affordable). Horizontal milestones always buy 1. */
export function buyHardware(s: GameState, key: HwKey, mult: BuyMult = 1): boolean {
  const def = HW_DEFS[key];
  if (lowestStage(s) < hwGate(key, s.hw[key])) return false;
  if (key === 'seats' && !hasFreeBotSlot(s)) return false;
  const effective: BuyMult = def.steps ? 1 : mult;
  const q = quoteBulk(s.hw[key], def.max, s.shares, effective, (lv) => hwCost(s, key, lv));
  if (!q.can || q.count === 0 || q.cost === null || !pay(s, 0, q.cost)) return false;
  s.hw[key] += q.count;
  if (key === 'parallel') while (s.cis.length < ciCount(s)) s.cis.push({ target: 'new' });
  if (key === 'seats') while (s.bots.length < seatCount(s)) hireBot(s);
  return true;
}

/** Buys stage speed levels under `mult` (fixed ×N is atomic; 'max' buys all affordable). */
export function buyStage(s: GameState, i: number, mult: BuyMult = 1): boolean {
  const q = quoteBulk(s.stageLevels[i]!, STAGE_UPGRADE_MAX, s.clicks, mult, (lv) => stageCost(i, lv));
  if (!q.can || q.count === 0 || q.cost === null || !pay(s, q.cost)) return false;
  s.stageLevels[i]! += q.count;
  return true;
}

export function buyTool(s: GameState, key: ToolKey): boolean {
  if (lowestStage(s) < STAGE_GATES.tools || s.tools[key] >= TOOL_MAX || !pay(s, toolCost(s.tools[key]))) return false;
  s.tools[key] += 1;
  return true;
}

export function unlockQol(s: GameState, key: QolKey): boolean {
  const def = QOL.find((q) => q.key === key);
  if (!def || s.qol[key] || !pay(s, def.cost)) return false;
  s.qol[key] = true;
  return true;
}

/**
 * Puts every idle bot on a CI in one go. Each bot goes where it adds the most: the build's Market Demand
 * and popularity, the crew it would join (stacking synergy and free seats), and how well its Agent Skill
 * matches the stages that build still has ahead.
 */
export function autoAssign(s: GameState, now: number): number {
  let placed = 0;
  const idle = s.bots.flatMap((b, i) => (b.ci === null && b.retrainUntil <= now ? [i] : [])).slice(0).filter((i) => s.bots[i]!.ci === null && s.bots[i]!.retrainUntil <= now);
  // Strongest bots first, so they pick the best builds.
  idle.sort((a, b) => s.bots[b]!.tier - s.bots[a]!.tier);
  for (const i of idle) {
    const bot = s.bots[i]!;
    let best = -1;
    let bestScore = 0;
    for (let ci = 0; ci < ciCount(s); ci++) {
      const target = s.cis[ci]!.target;
      if (!canBuild(s, target) || bucketDone(s, target)) continue;
      const crew = s.bots.filter((b) => b.ci === ci);
      if (crew.length >= stackCap(s)) continue;
      const app = s.apps.find((x) => x.id === target);
      const worth = app ? s.market.demand[app.genre] * (0.35 + 0.65 * app.hype) : 1;
      const gain = crewInput(s, [...crew, bot]) - crewInput(s, crew);
      const bars = bucketBars(s, target);
      const caps = bucketCaps(s, target);
      // Stages still ahead count more.
      let skill = 0;
      let weight = 0;
      for (let st = 0; st < caps.length; st++) {
        const left = Math.max(0, 1 - bars[st]! / caps[st]!);
        skill += skillBonus(s, bot, st) * left;
        weight += left;
      }
      const skillFit = 1 + (weight > 0 ? skill / weight : 0) * 2;
      const score = worth * Math.max(gain, 0.01) * skillFit;
      if (score > bestScore) {
        bestScore = score;
        best = ci;
      }
    }
    if (best < 0) {
      // No CI has room: start one on the best build if a CI is empty.
      const free = Array.from({ length: ciCount(s) }, (_, ci) => ci).find((ci) => !s.bots.some((b) => b.ci === ci));
      const target = bestTarget(s);
      if (free === undefined || !target) continue;
      s.cis[free] = { target };
      best = free;
    }
    bot.ci = best;
    placed++;
  }
  if (placed > 0) logLine(s, `Auto-Assign: ${placed} bot${placed === 1 ? '' : 's'} put to work`);
  return placed;
}

export function unlockAutoCash(s: GameState): boolean {
  if (s.autoCashUnlocked || !pay(s, AUTO_CASH_COST)) return false;
  s.autoCashUnlocked = true;
  return true;
}

export function promoteBot(s: GameState, i: number): boolean {
  const bot = s.bots[i];
  if (!bot || bot.tier >= TIERS.length - 1 || lowestStage(s) < tierGate(bot.tier + 1)) return false;
  const cost = tierCost(bot.tier + 1);
  if (!pay(s, cost.clicks, cost.shares)) return false;
  bot.tier += 1;
  s.unlocks.maxTier = Math.max(s.unlocks.maxTier, bot.tier);
  return true;
}

/** Learns a first skill, or levels the current one. */
export function trainSkill(s: GameState, i: number, skill: SkillId): boolean {
  const bot = s.bots[i];
  if (!bot || (bot.skill !== null && bot.skill !== skill) || bot.skillLevel >= SKILL_MAX) return false;
  const cost = skillCost(bot.skillLevel);
  if (!pay(s, cost.clicks, cost.shares)) return false;
  bot.skill = skill;
  bot.skillLevel += 1;
  return true;
}

/** Switches specialty: costs Tokens and pauses the bot for a few hours, also while away. */
export function retrain(s: GameState, i: number, skill: SkillId, now: number): boolean {
  const bot = s.bots[i];
  if (!bot || bot.skill === null || bot.skill === skill || bot.retrainUntil > now || s.tokens < RETRAIN_TOKENS) return false;
  s.tokens -= RETRAIN_TOKENS;
  bot.skill = skill;
  bot.retrainUntil = now + RETRAIN_MS;
  return true;
}

export function buyAgents(s: GameState): boolean {
  if (lowestStage(s) < STAGE_GATES.agents || s.agents >= AGENTS_MAX) return false;
  const cost = agentsCost(s.agents);
  if (!pay(s, cost.clicks, cost.shares)) return false;
  s.agents += 1;
  return true;
}

export function cashIn(s: GameState, currency: 'clicks' | 'shares', now: number): boolean {
  const day = dayKey(now);
  const offer = packOffer(s, currency, now, day);
  // A pack is bought whole, and only if it fits under the reset ceiling (tank plus the Billing Cycle bonus).
  if (s.tokens + offer.tokens > resetTarget(s) + 1e-9 || s[currency] < offer.price) return false;
  s[currency] -= offer.price;
  s.tokens += offer.tokens;
  s.exchange = { day, count: (s.exchange.day === day ? s.exchange.count : 0) + 1 };
  return true;
}

export function boostApp(s: GameState, id: string, now: number): boolean {
  const app = s.apps.find((a) => a.id === id);
  if (!app || app.boostUntil > now) return false;
  if (app.freeBoost) app.freeBoost = false;
  else {
    const cost = boostCost(app.edition);
    if (!pay(s, cost.clicks, cost.shares)) return false;
  }
  app.boostUntil = now + boostLength(s);
  return true;
}

/** Returns true when this squash earned the free boost. */
export function squashBug(s: GameState, id: string, bug: number): boolean {
  const app = s.apps.find((a) => a.id === id);
  if (!app || bug < 0 || bug >= BUGS_PER_APP || app.bugsFound.includes(bug)) return false;
  app.bugsFound.push(bug);
  if (app.bugsFound.length < BUGS_PER_APP) return false;
  app.freeBoost = true;
  return true;
}

export function buyPerm(s: GameState, key: PermKey): boolean {
  const def = PERMS.find((p) => p.key === key)!;
  const cost = def.costs[s.prestige.perms[key]];
  if (cost === undefined || s.prestige.stars < cost) return false;
  s.prestige.stars -= cost;
  s.prestige.perms[key] += 1;
  return true;
}

export function declineOffer(s: GameState): void {
  s.prestige.offer = null;
  s.prestige.declined = true;
  s.prestige.requestAt = null;
}

/** After declining, asks again. The recalculated offer arrives after a random wait, also while away. */
export function requestOffer(s: GameState, now: number, rng: () => number = Math.random): boolean {
  const p = s.prestige;
  if (!p.declined || p.requestAt !== null || p.offer !== null) return false;
  p.requestAt = now + (2 + rng() * 46) * 3600_000;
  return true;
}

/** Sells the studio. Returns a fresh run that keeps Studio Rep, permanent upgrades, unlocks and settings. */
export function acceptOffer(s: GameState, now: number): GameState {
  if (s.prestige.offer === null) return s;
  const stars = offerStars(s);
  const next = newGame(now);
  next.maxSeen = Math.max(s.maxSeen, now);
  next.tutorial = -1;
  next.checkin = s.checkin;
  next.exchange = s.exchange;
  next.market = s.market;
  next.settings = s.settings;
  next.unlocks = s.unlocks;
  next.qol = s.qol;
  next.autoUpdateOn = s.autoUpdateOn;
  next.autoRetargetOn = s.autoRetargetOn;
  next.spikeSniperOn = s.spikeSniperOn;
  next.tokenDay = s.tokenDay;
  next.prestige = {
    stars: s.prestige.stars + stars,
    lifetime: s.prestige.lifetime + stars,
    round: s.prestige.round + 1,
    perms: s.prestige.perms,
    offer: null,
    declined: false,
    requestAt: null,
  };
  next.tokens = tankSize(next);
  return next;
}

export function findEgg(s: GameState, id: string): boolean {
  if (s.unlocks.eggs.includes(id)) return false;
  s.unlocks.eggs.push(id);
  return true;
}

import { BUY_MULTS } from './bulk.ts';
import { APP_SLOTS, BUGS_PER_APP, TOKEN_BUG_CAP, TOKEN_BUG_INTERVAL_MS, TOKEN_BUG_REWARD, BOOST_BUG_MIN_MS, BOOST_BUG_SPAN_MS, BOOST_MS, COLLECT_ALL_COST, STAGES, speedPayIndex, type PerkKey } from './config.ts';
import {
  canPayRecipe, dayKey, editionRecipe, hasInputs, isPulsing, nextAppRecipe, payRecipe, perkCost, quoteBotUpgrade, quoteSpeed, type BotUpgrade,
} from './economy.ts';
import { bugDelay, collectAllApps, startStage } from './engine.ts';
import { COSMETICS, cosmeticValue, isOwned, isUnlocked, pickAppColor, refreshCosmeticUnlocks, revealAppColor } from './unlocks.ts';
export { revealAppColor };
import { newGame } from './state.ts';
import type { Genre } from './config.ts';
import type { App, Emblem, GameState } from './types.ts';

export function findEgg(s: GameState, id: string): boolean {
  if (s.eggs.found.includes(id)) return false;
  s.eggs.found.push(id);
  return true;
}

export function claimEgg(s: GameState, id: string): boolean {
  if (!s.eggs.found.includes(id) || s.eggs.claimed.includes(id)) return false;
  s.eggs.claimed.push(id);
  addStars(s, 1);
  return true;
}

export function addStars(s: GameState, n: number): void {
  s.stars += n;
  s.lifetime.starsEarned += n;
}

/** Taps a stage button. Returns what happened. */
export function tapStage(s: GameState, i: number): 'started' | 'on' | 'short' | 'busy' {
  const st = s.stages[i]!;
  if (isPulsing(s, i)) {
    if (s.bots[i]!.licensed || st.on) return 'busy';
    if (!hasInputs(s, i)) return 'short';
    st.on = true;
    return 'on';
  }
  if (st.running) return 'busy';
  if (!hasInputs(s, i)) return 'short';
  startStage(s, i);
  return 'started';
}

export function buySpeed(s: GameState, i: number): boolean {
  const q = quoteSpeed(s, i, s.settings.buyMult);
  if (!q.can) return false;
  s.cur[speedPayIndex(i)]! -= q.cost ?? 0;
  s.tokens -= q.tokens;
  s.speed[i]! += q.count;
  return true;
}

export function licenseBot(s: GameState, i: number): boolean {
  const bot = s.bots[i]!;
  if (bot.licensed || s.tokens < STAGES[i]!.license) return false;
  s.tokens -= STAGES[i]!.license;
  bot.licensed = true;
  refreshCosmeticUnlocks(s);
  return true;
}

export function buyBotUpgrade(s: GameState, i: number, kind: BotUpgrade): boolean {
  if (!s.bots[i]!.licensed) return false;
  const q = quoteBotUpgrade(s, i, kind, s.settings.buyMult);
  if (!q.can) return false;
  s.tokens -= q.cost ?? 0;
  s.bots[i]![kind] += q.count;
  return true;
}

export function cycleBuyMult(s: GameState): void {
  const i = BUY_MULTS.indexOf(s.settings.buyMult);
  s.settings.buyMult = BUY_MULTS[(i + 1) % BUY_MULTS.length]!;
}

export interface NewAppInput {
  name: string;
  genre: Genre;
  emblem: Emblem;
}

export function deployApp(s: GameState, input: NewAppInput, now: number, rng: () => number = Math.random): App | null {
  const recipe = nextAppRecipe(s);
  if (!recipe || s.apps.length >= APP_SLOTS || !canPayRecipe(s, recipe)) return null;
  payRecipe(s, recipe);
  const emblem = input.emblem;
  const app: App = {
    id: 'app' + s.nextAppId++,
    name: input.name.trim().slice(0, 18) || 'Untitled',
    genre: input.genre,
    style: rng() < 0.5 ? 0 : 1,
    accent: emblem.color,
    emblem,
    colorTheme: pickAppColor(s, rng),
    edition: 0,
    pending: 0,
    boostUntil: 0,
    boostBug: false,
    starBug: false,
    bugsFound: [],
    freeBoost: false,
    tokenBugs: 0,
    nextTokenBugAt: now + bugDelay(TOKEN_BUG_INTERVAL_MS, rng),
  };
  s.apps.push(app);
  s.lifetime.deploys++;
  if (s.nextBoostBugAt === 0) s.nextBoostBugAt = now + BOOST_BUG_MIN_MS + rng() * BOOST_BUG_SPAN_MS;
  refreshCosmeticUnlocks(s);
  return app;
}

export function upgradeEdition(s: GameState, id: string): boolean {
  const k = s.apps.findIndex((a) => a.id === id);
  if (k < 0) return false;
  const app = s.apps[k]!;
  if (app.edition >= 3) return false;
  const recipe = editionRecipe(k, app.edition + 1);
  if (!canPayRecipe(s, recipe)) return false;
  payRecipe(s, recipe);
  app.edition++;
  app.bugsFound = [];
  refreshCosmeticUnlocks(s);
  return true;
}

export function buyCollectAll(s: GameState): boolean {
  if (s.collectAll || s.tokens < COLLECT_ALL_COST) return false;
  s.tokens -= COLLECT_ALL_COST;
  s.collectAll = true;
  return true;
}

/** Using an app's toy collects its waiting Tokens. */
export function collectAppTokens(s: GameState, id: string): number {
  const app = s.apps.find((a) => a.id === id);
  if (!app) return 0;
  const got = app.pending;
  app.pending = 0;
  s.tokens += got;
  return got;
}

export function collectAll(s: GameState): number {
  if (!s.collectAll) return 0;
  return collectAllApps(s);
}

export function toggleAutoCollect(s: GameState): void {
  if (s.perks.autoCollect) s.autoCollectOn = !s.autoCollectOn;
}

export function tapBoostBug(s: GameState, id: string): boolean {
  const app = s.apps.find((a) => a.id === id);
  if (!app || !app.boostBug) return false;
  app.boostBug = false;
  s.savedBoosts = Math.min(s.apps.length, s.savedBoosts + 1);
  return true;
}

export function boostApp(s: GameState, id: string, now: number): boolean {
  const app = s.apps.find((a) => a.id === id);
  if (!app || app.boostUntil > now) return false;
  if (app.freeBoost) app.freeBoost = false;
  else if (s.savedBoosts > 0) s.savedBoosts -= 1;
  else return false;
  app.boostUntil = now + BOOST_MS;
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

export function tapStarBug(s: GameState, id: string): boolean {
  const app = s.apps.find((a) => a.id === id);
  if (!app || !app.starBug) return false;
  app.starBug = false;
  addStars(s, 1);
  s.starBugCaught = true;
  return true;
}

export const bonusAvailable = (s: GameState, now: number): boolean => s.apps.length > 0 && s.inbox.bonusDay !== dayKey(now);

export function claimDailyBonus(s: GameState, now: number): number {
  if (!bonusAvailable(s, now)) return 0;
  const steps = s.apps.reduce((n, a) => n + a.edition, 0);
  const amount = 60 + 10 * steps;
  s.tokens += amount;
  s.inbox.bonusDay = dayKey(now);
  return amount;
}

export function declineOffer(s: GameState): void {
  s.inbox.offer = null;
}

export function acceptBuyout(s: GameState, now: number): boolean {
  const offer = s.inbox.offer;
  if (!offer) return false;
  addStars(s, offer.stars);
  s.lifetime.buyouts++;
  const fresh = newGame(now);
  s.cur = fresh.cur;
  s.stages = fresh.stages;
  s.speed = fresh.speed;
  const kudosDays = s.bots.map((b) => b.kudosDay);
  s.bots = fresh.bots;
  s.bots.forEach((b, i) => {
    b.kudosDay = kudosDays[i] ?? '';
  });
  s.tokens = 0;
  s.apps = [];
  s.collectAll = false;
  s.autoCollectOn = false;
  s.inbox.offer = null;
  s.nextBoostBugAt = 0;
  s.savedBoosts = 0;
  s.tutorial = -1;
  refreshCosmeticUnlocks(s);
  return true;
}

export function buyPerk(s: GameState, key: PerkKey): boolean {
  const cost = perkCost(s, key);
  if (cost === null || s.stars < cost) return false;
  s.stars -= cost;
  if (key === 'autoCollect') {
    s.perks.autoCollect = true;
    s.autoCollectOn = true;
  } else s.perks[key]++;
  return true;
}

export function buyCosmetic(s: GameState, id: string): boolean {
  const c = COSMETICS.find((x) => x.id === id);
  if (!c || isOwned(s, id) || !isUnlocked(s, id) || s.stars < c.price) return false;
  s.stars -= c.price;
  s.cosmetics.owned.push(id);
  s.cosmeticBought = true;
  equipCosmetic(s, id);
  return true;
}

export function equipCosmetic(s: GameState, id: string): boolean {
  const c = COSMETICS.find((x) => x.id === id);
  if (!c || !isOwned(s, id)) return false;
  const v = cosmeticValue(c);
  if (c.kind === 'crt') s.cosmetics.crt = String(v);
  else if (c.kind === 'visual') s.cosmetics.visual = String(v);
  else s.cosmetics.sprite = Number(v);
  return true;
}

/** Daily kudos for a hired bot: 1 Star per bot per day. */
export function kudos(s: GameState, i: number, now: number): boolean {
  const bot = s.bots[i];
  if (!bot || !bot.licensed || bot.kudosDay === dayKey(now)) return false;
  bot.kudosDay = dayKey(now);
  addStars(s, 1);
  return true;
}

/** Squashes one waiting Token bug on an app; returns Tokens awarded (0 if none). */
export function squashTokenBug(s: GameState, id: string, now: number, rng: () => number = Math.random): number {
  const app = s.apps.find((a) => a.id === id);
  if (!app || app.tokenBugs <= 0) return 0;
  app.tokenBugs -= 1;
  if (app.tokenBugs < TOKEN_BUG_CAP && app.nextTokenBugAt <= 0) {
    app.nextTokenBugAt = now + bugDelay(TOKEN_BUG_INTERVAL_MS, rng);
  }
  const reward = TOKEN_BUG_REWARD[app.edition] ?? TOKEN_BUG_REWARD[0];
  s.tokens += reward;
  return reward;
}

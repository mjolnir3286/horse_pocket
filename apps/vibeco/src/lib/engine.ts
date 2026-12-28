import { BOOST_BUG_MIN_MS, BOOST_BUG_SPAN_MS, OFFER_EXPIRE_MS, OFFER_MIN_APPS, STAR_BUG_WINDOW_MS, STAGES, TOKEN_BUG_CAP, TOKEN_BUG_INTERVAL_MS } from './config.ts';
import { QUIPS, quip } from './names.ts';
import {
  atTokenCap, cyclesPerSecond, dayKey, hasInputs, isPulsing, offerStars, offlineCapMs, stageInputs, stageTimer, stageYield, tokenCap, tokenRate,
} from './economy.ts';
import { refreshCosmeticUnlocks } from './unlocks.ts';
import type { GameState } from './types.ts';

export interface AwaySummary {
  ms: number;
  capped: boolean;
  currencies: number[];
  tokens: number;
}

const EPS = 1e-9;

function payInputs(s: GameState, i: number, cycles: number): void {
  for (const x of stageInputs(s, i)) s.cur[x.index] = Math.max(0, s.cur[x.index]! - x.amount * cycles);
}

/** Starts an idle timed stage if its inputs are there. */
export function startStage(s: GameState, i: number): boolean {
  const st = s.stages[i]!;
  if (st.running || !hasInputs(s, i)) return false;
  payInputs(s, i, 1);
  st.running = true;
  st.progress = 0;
  return true;
}

/** Runs one stage for dt seconds. `active` is true while the player is playing. */
function runStage(s: GameState, i: number, dt: number, active: boolean): void {
  const st = s.stages[i]!;
  const bot = s.bots[i]!.licensed;
  if (isPulsing(s, i)) {
    s.pulsed[i] = true;
    st.running = false;
    st.progress = 0;
    if (bot || active) st.on = true;
    if (!st.on) return;
    let cycles = cyclesPerSecond(s, i) * dt;
    for (const x of stageInputs(s, i)) cycles = Math.min(cycles, s.cur[x.index]! / x.amount);
    if (cycles <= EPS) {
      if (!bot) st.on = false;
      return;
    }
    payInputs(s, i, cycles);
    s.cur[i]! += cycles * stageYield(s, i);
    return;
  }
  st.on = false;
  let left = dt;
  let guard = 0;
  while (left > EPS && guard++ < 200_000) {
    if (!st.running) {
      if (!bot || !startStage(s, i)) break;
    }
    const t = stageTimer(s, i);
    const remain = (1 - st.progress) * t;
    if (remain <= left + EPS) {
      left -= remain;
      st.progress = 0;
      st.running = false;
      s.cur[i]! += stageYield(s, i);
    } else {
      st.progress += left / t;
      left = 0;
    }
  }
}

function runTokens(s: GameState, dt: number, now: number): void {
  for (const a of s.apps) {
    const cap = tokenCap(a);
    a.pending = Math.min(cap, a.pending + (tokenRate(a, now) * dt) / 3600);
  }
  if (s.perks.autoCollect && s.autoCollectOn) collectAllApps(s);
}

export function collectAllApps(s: GameState): number {
  let total = 0;
  for (const a of s.apps) {
    total += a.pending;
    a.pending = 0;
  }
  s.tokens += total;
  return total;
}

/** Random delay around `mean` ms (uniform 0.5x..1.5x, average = mean). */
export const bugDelay = (mean: number, rng: () => number = Math.random): number =>
  Math.round(mean * (0.5 + rng()));

function spawnBugs(s: GameState, now: number, active: boolean, rng: () => number, elapsed: number): void {
  if (s.apps.length === 0) return;
  for (const app of s.apps) {
    if (app.tokenBugs >= TOKEN_BUG_CAP) {
      app.nextTokenBugAt = 0;
      continue;
    }
    if (app.nextTokenBugAt <= 0) {
      app.nextTokenBugAt = now + bugDelay(TOKEN_BUG_INTERVAL_MS, rng);
      continue;
    }
    while (app.tokenBugs < TOKEN_BUG_CAP && app.nextTokenBugAt <= now) {
      app.tokenBugs += 1;
      app.nextTokenBugAt = app.tokenBugs >= TOKEN_BUG_CAP ? 0 : app.nextTokenBugAt + bugDelay(TOKEN_BUG_INTERVAL_MS, rng);
    }
  }
  if (s.savedBoosts >= s.apps.length) {
    if (!s.apps.some((a) => a.boostBug)) s.nextBoostBugAt = 0;
  } else {
  if (s.nextBoostBugAt === 0) s.nextBoostBugAt = now + BOOST_BUG_MIN_MS + rng() * BOOST_BUG_SPAN_MS;
  if (now >= s.nextBoostBugAt && !s.apps.some((a) => a.boostBug)) {
    s.apps[Math.floor(rng() * s.apps.length)]!.boostBug = true;
    s.nextBoostBugAt = now + BOOST_BUG_MIN_MS + rng() * BOOST_BUG_SPAN_MS;
  }
  }
  const day = dayKey(now);
  if (active && s.starBugDay !== day) {
    if (s.starBugDelayDay !== day) {
      s.starBugDelayDay = day;
      s.starBugDelayMs = rng() * STAR_BUG_WINDOW_MS;
      s.starBugPlayMs = 0;
    }
    s.starBugPlayMs += elapsed;
    if (s.starBugPlayMs >= s.starBugDelayMs && !s.apps.some((a) => a.starBug)) {
      s.apps[Math.floor(rng() * s.apps.length)]!.starBug = true;
      s.starBugDay = day;
    }
  }
}

/** Buyout offers: 1–2 per day, arriving while the player is playing, once 10 apps are deployed. */
function spawnOffers(s: GameState, now: number, active: boolean, rng: () => number): void {
  if (s.inbox.offer && now - s.inbox.offer.arrivedAt >= OFFER_EXPIRE_MS) s.inbox.offer = null;
  if (!active || s.apps.length < OFFER_MIN_APPS) return;
  const day = dayKey(now);
  if (s.offers.day !== day) {
    const midnight = new Date(now);
    midnight.setHours(0, 0, 0, 0);
    const at = (h: number) => midnight.getTime() + h * 3_600_000;
    s.offers = { day, times: [at(8 + rng() * 12)], delivered: 0 };
    if (rng() < 0.5) s.offers.times.push(at(8 + rng() * 12));
    s.offers.times.sort((a, b) => a - b);
  }
  if (s.offers.delivered >= s.offers.times.length) return;
  if (now < s.offers.times[s.offers.delivered]!) return;
  s.inbox.offer = { stars: offerStars(s), arrivedAt: now };
  s.offers.delivered++;
}

export function expireOffer(s: GameState, now: number): void {
  if (s.inbox.offer && now - s.inbox.offer.arrivedAt >= OFFER_EXPIRE_MS) s.inbox.offer = null;
}

/**
 * Advances the game to `now`. While the player is away, production and Token accumulation stop once the
 * offline cap has elapsed since the session ended.
 */
const pendingTokens = (s: GameState): number => s.apps.reduce((n, a) => n + a.pending, 0);

export function chatter(s: GameState, now: number, rng: () => number): void {
  const licensed = s.bots.map((b, i) => (b.licensed ? i : -1)).filter((i) => i >= 0);
  if (licensed.length === 0 || s.tutorial >= 0 || now - s.lastChatAt < 120_000) return;
  if (rng() >= 0.004) return;
  const bot = STAGES[licensed[Math.floor(rng() * licensed.length)]!]!.bot;
  const text = quip(QUIPS, rng);
  const previous = [...s.chat].reverse().find((m) => m.alert);
  if (previous?.text === text && now - s.lastChatAt < 20 * 60_000) return;
  s.lastChatAt = now;
  postChat(s, bot, text, true);
}

export function advance(s: GameState, now: number, active: boolean, rng: () => number = Math.random): AwaySummary | null {
  const elapsed = Math.max(0, now - s.lastSeen);
  const beforeCur = [...s.cur];
  const beforeTokens = s.tokens + pendingTokens(s);
  s.lastSeen = Math.max(s.lastSeen, now);
  let sim = elapsed;
  let summary: AwaySummary | null = null;
  if (!active) {
    const cap = offlineCapMs(s);
    sim = Math.min(elapsed, cap);
  }
  const seconds = sim / 1000;
  if (seconds > 0) {
    // Step so boosts that end mid-span are respected and long timers finish cleanly.
    const steps = Math.max(1, Math.min(20_000, Math.ceil(seconds / 5)));
    const dt = seconds / steps;
    let t = now - elapsed;
    for (let k = 0; k < steps; k++) {
      t += dt * 1000;
      for (let i = 0; i < 6; i++) runStage(s, i, dt, active);
      runTokens(s, dt, t);
    }
  }
  if (active) s.lifetime.playMs += elapsed;
  spawnBugs(s, now, active, rng, elapsed);
  spawnOffers(s, now, active, rng);
  if (active) chatter(s, now, rng);
  refreshCosmeticUnlocks(s);
  for (let i = 0; i < 6; i++) if (isPulsing(s, i)) s.pulsed[i] = true;
  if (!active && elapsed > 120_000) {
    summary = {
      ms: sim,
      capped: elapsed > offlineCapMs(s),
      currencies: s.cur.map((v, i) => v - beforeCur[i]!),
      tokens: s.tokens + pendingTokens(s) - beforeTokens,
    };
  }
  return summary;
}

export const appAtCap = atTokenCap;

export function postChat(s: GameState, from: string, text: string, alert = false): void {
  s.chat.push(alert ? { from, text, alert } : { from, text });
  if (s.chat.length > 60) s.chat.splice(0, s.chat.length - 60);
  if (from !== 'You') s.unread += 1;
}

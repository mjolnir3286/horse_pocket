/** The game clock. `tick` advances a state in place. */
import { GENRE_IDS, STAGES, CHECKIN_TOKENS, OFFER_MIN_APPS } from './config.ts';
import {
  botBurn, botRate, bucketScale, bucketTotal, bucketWork, ciCount, coolingMultiplier, currentStage, dailyRegen, dayKey,
  offerStars, offerThreshold, offlineCapHours, packOffer, runScore, stageSpeed, synergy, tankSize, totalRates,
} from './economy.ts';
import { GENRES } from './config.ts';
import { QUIPS, quip } from './names.ts';
import type { GameState } from './types.ts';

export const CHAT_LIMIT = 40;

export function postChat(s: GameState, from: string, text: string, alert = false): void {
  s.chat.push(alert ? { from, text, alert } : { from, text });
  if (s.chat.length > CHAT_LIMIT) s.chat.splice(0, s.chat.length - CHAT_LIMIT);
  if (from !== 'You') s.unread += 1;
}

export function setBucketWork(s: GameState, target: string, work: number): void {
  if (target === 'new') s.newWork = work;
  else {
    const app = s.apps.find((a) => a.id === target);
    if (app) app.work = work;
  }
}

/** A new app can only be built while there is a free slot. */
export const canBuild = (s: GameState, target: string): boolean =>
  target === 'new' ? s.apps.length < 1 + s.hw.slots : bucketScale(s, target) > 0;

/**
 * Runs `seconds` of bot work at `rate` into a bucket, stage by stage. Stops at the first stage that
 * is not automated. Returns the seconds actually worked.
 */
function runBots(s: GameState, target: string, rateFor: (stage: number) => number, seconds: number): number {
  const scale = bucketScale(s, target);
  let work = bucketWork(s, target);
  let left = seconds;
  while (left > 1e-9) {
    const stage = currentStage(work, scale);
    if (stage >= STAGES.length || stage >= s.automation) break;
    const end = STAGES.slice(0, stage + 1).reduce((sum, st) => sum + st.work * scale, 0);
    const speed = rateFor(stage) * stageSpeed(s, stage);
    if (speed <= 0) break;
    const need = (end - work) / speed;
    if (need <= left) {
      work = end;
      left -= need;
    } else {
      work += speed * left;
      left = 0;
    }
  }
  setBucketWork(s, target, work);
  return seconds - left;
}

export interface TickOptions {
  rng?: () => number;
  /** Offline catch-up: no chatter, no market moves, and no auto cash-in. */
  offline?: boolean;
  /** Offline: income stops past the cap but tokens keep refilling. */
  noIncome?: boolean;
  noBots?: boolean;
}

export function tick(s: GameState, seconds: number, now: number, options: TickOptions = {}): void {
  const rng = options.rng ?? Math.random;
  if (!s.studio) return;

  if (!options.noIncome) {
    const rates = totalRates(s, now);
    s.clicks += rates.clicks * seconds;
    s.shares += rates.shares * seconds;
    s.runClicks += rates.clicks * seconds;
    s.runShares += rates.shares * seconds;
  }
  for (const app of s.apps) {
    app.hype *= 0.5 ** ((seconds * coolingMultiplier(s)) / (GENRES[app.genre].halfLife * 3600));
  }

  const tank = tankSize(s);
  s.tokens = Math.min(Math.max(tank, s.tokens), s.tokens + (dailyRegen(s) / 86400) * seconds);

  if (!options.noBots) {
    for (let ci = 0; ci < ciCount(s); ci++) {
      const target = s.cis[ci]?.target;
      if (!target || !canBuild(s, target)) continue;
      const crew = s.bots.filter((b) => b.ci === ci && b.retrainUntil <= now);
      if (crew.length === 0) continue;
      const stage = currentStage(bucketWork(s, target), bucketScale(s, target));
      if (stage >= STAGES.length || stage >= s.automation) continue;
      const need = crew.reduce((sum, b) => sum + botBurn(s, b), 0) * seconds;
      const share = need > 0 ? Math.min(1, s.tokens / need) : 0;
      if (share <= 0) continue;
      const boost = synergy(s, crew.length);
      const worked = runBots(s, target, (st) => boost * crew.reduce((sum, b) => sum + botRate(s, b, st), 0), seconds * share);
      s.tokens = Math.max(0, s.tokens - need * (worked / seconds));
    }
  }

  if (!options.offline && s.autoCashUnlocked && s.autoCashOn && s.tokens < tank * 0.2) autoCashIn(s, now);
  if (!options.offline) {
    moveMarket(s, now, rng);
    chatter(s, now, rng);
  }
  checkOffer(s, now);
}

function autoCashIn(s: GameState, now: number): void {
  const day = dayKey(now);
  const byClicks = packOffer(s, 'clicks', now, day);
  const byShares = packOffer(s, 'shares', now, day);
  const useClicks = s.clicks / byClicks.price >= s.shares / byShares.price;
  const offer = useClicks ? byClicks : byShares;
  const key = useClicks ? 'clicks' : 'shares';
  if (s[key] < offer.price || s.tokens + offer.tokens > tankSize(s)) return;
  s[key] -= offer.price;
  s.tokens += offer.tokens;
  s.exchange = { day, count: (s.exchange.day === day ? s.exchange.count : 0) + 1 };
}

export const SECRET_TICKERS = ['HAY ▲9.9×', 'OATS ▲4.2×', 'CARROT ▼0.1×'];

export function moveMarket(s: GameState, now: number, rng: () => number): void {
  const m = s.market;
  if (now >= m.nextShift) {
    if (m.nextShift > 0) {
      for (const g of GENRE_IDS) m.demand[g] = Math.round(Math.max(0.75, Math.min(1.5, m.demand[g] + (rng() - 0.5) * 0.35)) * 100) / 100;
      if (rng() < 0.04) {
        m.secretId = Math.floor(rng() * SECRET_TICKERS.length);
        m.secretUntil = now + 25_000;
      }
    }
    m.nextShift = now + 8 * 60_000;
  }
  if (now >= m.blipAt) {
    // Once or twice a day. A window that passed while the app was closed is simply missed.
    if (m.blipAt > 0 && now - m.blipAt < 120_000) {
      m.blipUntil = now + 90_000 + rng() * 90_000;
      m.blipValue = Math.round((1.25 + rng() * 0.25) * 100) / 100;
    }
    m.blipAt = now + (8 + rng() * 10) * 3600_000;
  }
}

function chatter(s: GameState, now: number, rng: () => number): void {
  if (s.bots.length === 0 || s.tutorial >= 0 || now - s.lastAlertAt < 120_000) return;
  const awake = s.bots.filter((b) => b.retrainUntil <= now);
  if (awake.length === 0) return;
  const bot = awake[Math.floor(rng() * awake.length)]!;
  const idle = awake.find((b) => b.ci === null);
  const blocked = s.cis.slice(0, ciCount(s)).some((c) => {
    const stage = currentStage(bucketWork(s, c.target), bucketScale(s, c.target));
    return stage < STAGES.length && stage >= s.automation;
  });
  let text: string;
  let from = bot.name;
  if (s.tokens < tankSize(s) * 0.1 && awake.some((b) => b.ci !== null)) text = 'Token tank is getting low!';
  else if (s.cis.slice(0, ciCount(s)).some((c) => canBuild(s, c.target) && bucketWork(s, c.target) >= bucketTotal(s, c.target))) text = 'A build is ready. Go ship it!';
  else if (idle) {
    from = idle.name;
    text = 'I am idle. Put me on a CI?';
  } else if (blocked) text = 'Paused: that stage is not automated yet.';
  else if (rng() < 0.004) text = quip(QUIPS, rng);
  else return;
  // The same alert again waits much longer, so a stuck pipeline doesn't nag.
  const previous = [...s.chat].reverse().find((m) => m.alert);
  if (previous?.text === text && now - s.lastAlertAt < 20 * 60_000) return;
  s.lastAlertAt = now;
  postChat(s, from, text, true);
}

function checkOffer(s: GameState, now: number): void {
  const p = s.prestige;
  if (p.offer !== null) return;
  const eligible = s.apps.length >= OFFER_MIN_APPS && runScore(s) >= offerThreshold(p.round);
  if (!eligible) return;
  if (!p.declined) p.offer = offerStars(s);
  else if (p.requestAt !== null && now >= p.requestAt) {
    p.offer = offerStars(s);
    p.requestAt = null;
  }
}

/** Claims today's check-in once. Returns the tokens granted, or 0. */
export function checkIn(s: GameState, now: number): number {
  const day = dayKey(now);
  // A clock set back can't claim again: the day must be later than the last one claimed.
  if (!s.studio || s.tutorial >= 0 || day <= s.checkin.day) return 0;
  const streak = (s.checkin.streak % 7) + 1;
  s.checkin = { day, streak };
  const grant = CHECKIN_TOKENS[streak - 1]!;
  const before = s.tokens;
  s.tokens = Math.min(Math.max(tankSize(s), s.tokens), s.tokens + grant);
  return Math.round(s.tokens - before);
}

export interface AwaySummary {
  ms: number;
  clicks: number;
  shares: number;
  tokensUsed: number;
  outOfTokens: boolean;
  capped: boolean;
  /** Tokens from a daily check-in claimed on the way back. */
  checkIn?: number;
}

/** Catches up from the last save. A clock set backwards earns nothing. */
export function catchUp(s: GameState, now: number): AwaySummary | null {
  const from = Math.max(s.lastSeen, s.maxSeen);
  const ms = Math.max(0, now - from);
  s.lastSeen = now;
  s.maxSeen = Math.max(s.maxSeen, now);
  if (!s.studio || ms < 1000) return null;
  const capMs = offlineCapHours(s) * 3600_000;
  const before = { clicks: s.clicks, shares: s.shares, tokens: s.tokens };
  const active = Math.min(ms, capMs) / 1000;
  const step = Math.max(1, Math.min(60, active / 60));
  let outOfTokens = false;
  for (let t = 0; t < active; t += step) {
    const dt = Math.min(step, active - t);
    tick(s, dt, from + (t + dt) * 1000, { offline: true, noBots: outOfTokens });
    // Bots run until the tank empties, then stay stopped while it refills.
    if (!outOfTokens && s.tokens < 1 && s.bots.some((b) => b.ci !== null)) outOfTokens = true;
  }
  const rest = (ms - Math.min(ms, capMs)) / 1000;
  if (rest > 0) tick(s, rest, now, { offline: true, noBots: true, noIncome: true });
  return {
    ms,
    clicks: s.clicks - before.clicks,
    shares: s.shares - before.shares,
    tokensUsed: Math.max(0, before.tokens - s.tokens),
    outOfTokens,
    capped: ms > capMs,
  };
}

/** The running game's clock: a short gap ticks, a long one (app was away) catches up. */
export function advance(s: GameState, now: number, rng: () => number = Math.random): AwaySummary | null {
  const elapsed = now - s.lastSeen;
  if (elapsed > 10_000) return catchUp(s, now);
  if (elapsed > 0) tick(s, elapsed / 1000, now, { rng });
  s.lastSeen = now;
  s.maxSeen = Math.max(s.maxSeen, now);
  return null;
}

/** What the chat list shows beside a bot. */
export function botStatus(game: GameState, i: number, now: number): { label: string; tone: string } {
  const bot = game.bots[i]!;
  if (bot.retrainUntil > now) return { label: 'Retraining', tone: 'warn' };
  if (bot.ci === null) return { label: 'Idle', tone: 'off' };
  const target = game.cis[bot.ci]!.target;
  const stage = currentStage(bucketWork(game, target), bucketScale(game, target));
  if (!canBuild(game, target) || stage >= STAGES.length) return { label: 'Done', tone: 'off' };
  if (stage >= game.automation) return { label: 'Paused', tone: 'warn' };
  if (game.tokens < 1) return { label: 'No tokens', tone: 'bad' };
  return { label: 'Working', tone: 'ok' };
}

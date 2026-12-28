/** The game clock. `tick` advances a state in place. */
import { emptyBars, feed } from './cascade.ts';
import { BLIP_GAP_MIN, BLIP_GAP_SPREAD, BLIP_MS, BILLING_BONUS, BOOST_BUG_INTERVAL_MS, CHECKIN_TOKENS, EDITIONS, EDITION_INCOME, GENRE_IDS, HYPE_HALF_LIFE, LOG_LIMIT, SHARE_BUG_CAP, SHARE_BUG_INTERVAL_MS, STAGES, UPDATE_TOKEN_SHARE } from './config.ts';
import {
  botsPaused, bucketBars, bucketCaps, bucketDone, bucketScale, botBurstRate, chunkCost, ciCount, coolingMultiplier, crewOn, resetTarget, thinkMs, workMs,
  dayKey, offerStars, offlineCapHours, offerMilestone, packOffer, promptTokens, stageGains, tankSize, tokenValue, totalRates,
} from './economy.ts';
import { QUIPS, quip } from './names.ts';
import type { GameState } from './types.ts';

/** Safety cap on chat messages kept in memory while the AI Chat screen isn't showing. */
export const CHAT_LIMIT = 30;

/** Adds a line to the Terminal console log. */
export function logLine(s: GameState, text: string): void {
  s.log.push(text);
  if (s.log.length > LOG_LIMIT) s.log.splice(0, s.log.length - LOG_LIMIT);
}

const buildName = (s: GameState, target: string): string =>
  target === 'new' ? 'New App #' + (s.apps.length + 1) : (s.apps.find((a) => a.id === target)?.name ?? 'App');

/**
 * Feeds work into a build and logs the stages that finished. Lines from the same build and stage in a row
 * merge into one counted line, so a fast crew doesn't flood the log.
 */
export function feedBuild(s: GameState, target: string, gains: readonly number[], units: number): number {
  const wraps = STAGES.map(() => 0);
  const used = feed(bucketBars(s, target), bucketCaps(s, target), gains, units, wraps);
  if (used <= 0) return used;
  const name = buildName(s, target);
  for (let i = 0; i < STAGES.length; i++) {
    const n = wraps[i]!;
    if (n <= 0) continue;
    const head = `${STAGES[i]!.name} done`;
    const last = s.log[s.log.length - 1];
    const m = last?.match(/^(.*) ×(\d+) · (.*)$/);
    if (last && (last === `${head} · ${name}` || (m && m[1] === head && m[3] === name))) {
      const count = m && m[1] === head ? Number(m[2]) : 1;
      s.log[s.log.length - 1] = `${head} ×${count + n} · ${name}`;
    } else logLine(s, n > 1 ? `${head} ×${n} · ${name}` : `${head} · ${name}`);
  }
  if (bucketDone(s, target)) logLine(s, target === 'new' ? `${name} ready to ship` : `${name} ready to update`);
  return used;
}

export function postChat(s: GameState, from: string, text: string, alert = false): void {
  s.chat.push(alert ? { from, text, alert } : { from, text });
  if (s.chat.length > CHAT_LIMIT) s.chat.splice(0, s.chat.length - CHAT_LIMIT);
  if (from !== 'You') s.unread += 1;
}

/** A new app can only be built while there is a free slot. */
export const canBuild = (s: GameState, target: string): boolean =>
  target === 'new' ? s.apps.length < 1 + s.hw.slots : bucketScale(s, target) > 0;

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

  // Market moves change hype fade by the same percentage, the other way: +15% demand fades 15% slower.
  refreshMarket(s, now, rng);
  if (!options.noIncome) {
    const rates = totalRates(s, now);
    s.clicks += rates.clicks * seconds;
    s.shares += rates.shares * seconds;
    s.runClicks += rates.clicks * seconds;
    s.runShares += rates.shares * seconds;
  }
  for (const app of s.apps) {
    app.hype *= 0.5 ** ((seconds * coolingMultiplier(s) * fadeFactor(s, app.genre, now)) / (HYPE_HALF_LIFE * 3600));
  }

  const tank = tankSize(s);
  dailyReset(s, now);
  spawnBugs(s, now, rng);

  // Spike Sniper modifies Auto Cash-In: when both are on, only buy on a spike (never without one).
  if (!options.offline && s.autoCashUnlocked && s.autoCashOn) {
    if (s.qol.spikeSniper && s.spikeSniperOn) {
      if (tokenValue(s, now) > 1) spikeCashIn(s, now);
    } else if (s.tokens < tank * 0.2) {
      autoCashIn(s, now);
    }
  }
  // Bots that ran dry wait for a fresh prompt's worth of Tokens.
  if (s.tokenPause && s.tokens >= promptTokens(s)) s.tokenPause = false;

  if (!options.noBots && !botsPaused(s)) runBotChunks(s, seconds, now, !!options.offline);

  runAutomation(s);
  if (!options.offline) {
    moveMarket(s, now, rng);
    chatter(s, now, rng);
  }
  checkOffer(s, now);
}

/** Local midnight: Tokens refill to the full tank, plus the Billing Cycle bonus. Nothing trickles in between. */
function dailyReset(s: GameState, now: number): void {
  const day = dayKey(now);
  if (!s.tokenDay) {
    s.tokenDay = day;
    return;
  }
  // A clock set back never resets again.
  if (day <= s.tokenDay) return;
  s.tokenDay = day;
  const before = s.tokens;
  // Never takes Tokens away if the player already holds more.
  s.tokens = Math.max(s.tokens, resetTarget(s));
  if (s.tokenPause && s.tokens >= promptTokens(s)) s.tokenPause = false;
  logLine(s, `Daily usage reset: +${Math.round(s.tokens - before)} Tokens`);
}

function autoCashIn(s: GameState, now: number): void {
  const day = dayKey(now);
  const byClicks = packOffer(s, 'clicks', now, day);
  const byShares = packOffer(s, 'shares', now, day);
  const useClicks = s.clicks / byClicks.price >= s.shares / byShares.price;
  const offer = useClicks ? byClicks : byShares;
  const key = useClicks ? 'clicks' : 'shares';
  if (s[key] < offer.price || s.tokens + offer.tokens > resetTarget(s) + 1e-9) return;
  s[key] -= offer.price;
  s.tokens += offer.tokens;
  s.exchange = { day, count: (s.exchange.day === day ? s.exchange.count : 0) + 1 };
}

/** Spike Sniper: while Token Value is up, buys packs while they fit in the tank. */
function spikeCashIn(s: GameState, now: number): void {
  for (let n = 0; n < 20; n++) {
    const day = dayKey(now);
    const byClicks = packOffer(s, 'clicks', now, day);
    const byShares = packOffer(s, 'shares', now, day);
    const options = (['clicks', 'shares'] as const)
      .map((key) => ({ key, offer: key === 'clicks' ? byClicks : byShares }))
      .filter((o) => s[o.key] >= o.offer.price && s.tokens + o.offer.tokens <= resetTarget(s) + 1e-9)
      .sort((a, b) => b.key.localeCompare(a.key) === 0 ? 0 : s[a.key] / a.offer.price >= s[b.key] / b.offer.price ? -1 : 1);
    const pick = options[0];
    if (!pick) return;
    s[pick.key] -= pick.offer.price;
    s.tokens += pick.offer.tokens;
    s.exchange = { day, count: (s.exchange.day === day ? s.exchange.count : 0) + 1 };
  }
}

/** The unfinished build worth the most: demand and popularity for apps, a flat value for a new app. */
export function bestTarget(s: GameState): string | null {
  let best: string | null = null;
  let score = -1;
  const consider = (target: string, value: number) => {
    if (!canBuild(s, target) || bucketDone(s, target)) return;
    if (value > score) {
      score = value;
      best = target;
    }
  };
  consider('new', 1);
  for (const app of s.apps) {
    const r = appRatesSafe(s, app);
    consider(app.id, r);
  }
  return best;
}

function appRatesSafe(s: GameState, app: GameState['apps'][number]): number {
  return EDITION_INCOME[app.edition]! * s.market.demand[app.genre] * (0.35 + 0.65 * app.hype);
}

/** Auto-Update ships finished edition builds; Auto-Retarget moves a CI off a finished build. */
function runAutomation(s: GameState): void {
  if (s.qol.autoUpdate && s.autoUpdateOn) {
    for (const app of [...s.apps]) {
      if (app.edition < 3 && bucketDone(s, app.id)) {
        app.edition += 1;
        app.bars = emptyBars();
        app.hype = 1;
        app.bugsFound = [];
        s.unlocks.maxEdition = Math.max(s.unlocks.maxEdition, app.edition);
        s.tokens += tankSize(s) * UPDATE_TOKEN_SHARE;
        logLine(s, `${app.name} updated to BitSoft ${EDITIONS[app.edition]}`);
      }
    }
  }
  if (s.qol.autoRetarget && s.autoRetargetOn) {
    for (let ci = 0; ci < ciCount(s); ci++) {
      const target = s.cis[ci]?.target;
      if (!target || (canBuild(s, target) && !bucketDone(s, target))) continue;
      const next = bestTarget(s);
      if (next && next !== target) {
        s.cis[ci] = { target: next };
        logLine(s, `CI ${ci + 1} retargeted to ${buildName(s, next)}`);
      }
    }
  }
}

export const SECRET_TICKERS = ['HAY ▲9.9×', 'OATS ▲4.2×', 'CARROT ▼0.1×'];

export const VIRAL_MS = 3600_000;
export const VIRAL_DEMAND = 2;
/** Hype fades at a tenth of its normal speed while a genre is viral. */
export const VIRAL_FADE = 0.1;
const MOVE_CHECK_MS = 3 * 60_000;
const MOVE_CHANCE = 0.5;
const MOVE_MAX_ACTIVE = 2;

const endOfDay = (now: number): number => {
  const d = new Date(now);
  const end = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
  return end;
};

/**
 * Schedules the day's viral hour once, at a random time in whatever is left of the local day, so it
 * can't be skipped. A day already scheduled (or a clock set back) is left alone.
 */
function scheduleViral(s: GameState, now: number, rng: () => number): void {
  const m = s.market;
  const day = dayKey(now);
  if (m.viral.day && day <= m.viral.day) return;
  const end = endOfDay(now);
  const start = now + rng() * Math.max(0, end - now);
  m.viral = { day, genre: GENRE_IDS[Math.min(GENRE_IDS.length - 1, Math.floor(rng() * GENRE_IDS.length))]!, start, end: start + VIRAL_MS };
}

export const isViral = (s: GameState, genre: string, now: number): boolean =>
  s.market.viral.genre === genre && now >= s.market.viral.start && now < s.market.viral.end;

/** Ends finished moves, schedules the daily viral hour, and writes each genre's current multiplier. */
export function refreshMarket(s: GameState, now: number, rng: () => number = Math.random): void {
  const m = s.market;
  scheduleViral(s, now, rng);
  m.moves = m.moves.filter((mv) => mv.until > now);
  for (const g of GENRE_IDS) {
    const move = m.moves.find((mv) => mv.genre === g);
    m.demand[g] = isViral(s, g, now) ? VIRAL_DEMAND : move ? move.factor : 1;
  }
}

/** How fast hype fades for a genre, relative to normal. */
export function fadeFactor(s: GameState, genre: GameState['apps'][number]['genre'], now: number): number {
  if (isViral(s, genre, now)) return VIRAL_FADE;
  return Math.max(0, 2 - s.market.demand[genre]);
}

export function moveMarket(s: GameState, now: number, rng: () => number): void {
  const m = s.market;
  if (now >= m.nextShift) {
    if (m.nextShift > 0) {
      // Every few minutes, maybe give one unmoved genre a small move for a limited time.
      if (m.moves.length < MOVE_MAX_ACTIVE && rng() < MOVE_CHANCE) {
        const free = GENRE_IDS.filter((g) => !m.moves.some((mv) => mv.genre === g) && !isViral(s, g, now));
        if (free.length > 0) {
          const genre = free[Math.min(free.length - 1, Math.floor(rng() * free.length))]!;
          const size = 0.05 + rng() * 0.15;
          const factor = Math.round((rng() < 0.5 ? 1 - size : 1 + size) * 100) / 100;
          const until = now + (10 + rng() * 20) * 60_000;
          m.moves.push({ genre, factor, until });
        }
      }
      if (rng() < 0.09) {
        m.secretId = Math.floor(rng() * SECRET_TICKERS.length);
        m.secretUntil = now + 40_000;
      }
    }
    m.nextShift = now + MOVE_CHECK_MS;
  }
  refreshMarket(s, now, rng);
  const gap = () => (BLIP_GAP_MIN + rng() * BLIP_GAP_SPREAD) * 60_000;
  // A blip scheduled further out than the longest gap (an older save) is brought closer.
  if (m.blipAt - now > (BLIP_GAP_MIN + BLIP_GAP_SPREAD) * 60_000) m.blipAt = now + gap();
  if (now >= m.blipAt) {
    // A short window every few minutes. One that passed while the app was closed is simply missed.
    if (m.blipAt > 0 && now - m.blipAt < 120_000) {
      m.blipUntil = now + BLIP_MS * (1 + rng());
      m.blipValue = Math.round((1.25 + rng() * 0.25) * 100) / 100;
    }
    m.blipAt = now + gap();
  }
}

function chatter(s: GameState, now: number, rng: () => number): void {
  if (s.bots.length === 0 || s.tutorial >= 0 || now - s.lastAlertAt < 120_000) return;
  const awake = s.bots.filter((b) => b.retrainUntil <= now);
  if (awake.length === 0) return;
  const bot = awake[Math.floor(rng() * awake.length)]!;
  const idle = awake.find((b) => b.ci === null);
  let text: string;
  let from = bot.name;
  if (s.tokens < tankSize(s) * 0.1 && awake.some((b) => b.ci !== null)) text = 'Approaching usage limit!';
  else if (s.cis.slice(0, ciCount(s)).some((c) => canBuild(s, c.target) && bucketDone(s, c.target))) text = 'A build is ready. Go ship it!';
  else if (idle) {
    from = idle.name;
    text = 'I am idle. Put me on a CI?';
  } else if (rng() < 0.004) text = quip(QUIPS, rng);
  else return;
  // The same alert again waits much longer, so it doesn't nag.
  const previous = [...s.chat].reverse().find((m) => m.alert);
  if (previous?.text === text && now - s.lastAlertAt < 20 * 60_000) return;
  s.lastAlertAt = now;
  postChat(s, from, text, true);
}


/** Random delay around `mean` ms (uniform 0.5x..1.5x, average = mean). */
export const bugDelay = (mean: number, rng: () => number = Math.random): number =>
  Math.round(mean * (0.5 + rng()));

/** Spawns waiting Share bugs (up to 10/app) and the special boost bug (~2x/day, paused at saved-boost cap). */
export function spawnBugs(s: GameState, now: number, rng: () => number = Math.random): void {
  for (const app of s.apps) {
    if (app.shareBugs >= SHARE_BUG_CAP) {
      app.nextShareBugAt = 0;
      continue;
    }
    if (app.nextShareBugAt <= 0) {
      app.nextShareBugAt = now + bugDelay(SHARE_BUG_INTERVAL_MS, rng);
      continue;
    }
    while (app.shareBugs < SHARE_BUG_CAP && app.nextShareBugAt <= now) {
      app.shareBugs += 1;
      app.nextShareBugAt = app.shareBugs >= SHARE_BUG_CAP ? 0 : app.nextShareBugAt + bugDelay(SHARE_BUG_INTERVAL_MS, rng);
    }
  }
  if (s.apps.length === 0 || s.savedBoosts >= s.apps.length) {
    if (s.boostBugAppId === null) s.nextBoostBugAt = 0;
    return;
  }
  if (s.boostBugAppId !== null) return;
  if (s.nextBoostBugAt <= 0) {
    s.nextBoostBugAt = now + bugDelay(BOOST_BUG_INTERVAL_MS, rng);
    return;
  }
  if (now >= s.nextBoostBugAt) {
    s.boostBugAppId = s.apps[Math.floor(rng() * s.apps.length)]!.id;
    s.nextBoostBugAt = 0;
  }
}

function checkOffer(s: GameState, now: number): void {
  const p = s.prestige;
  const eligible = offerMilestone(s);
  // An offer saved before the milestone gate (or from before a reset) goes away until the milestone is met.
  if (p.offer !== null) {
    if (!eligible) p.offer = null;
    return;
  }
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
  // Billing Cycle boosts the daily check-in grant.
  const grant = CHECKIN_TOKENS[streak - 1]! * (1 + BILLING_BONUS * s.hw.billing);
  const before = s.tokens;
  // The check-in always pays, even past the tank.
  s.tokens += grant;
  return Math.round(s.tokens - before);
}

export interface AwaySummary {
  ms: number;
  clicks: number;
  shares: number;
  tokensUsed: number;
  outOfTokens: boolean;
  capped: boolean;
  /** Bots taken off their CIs when the session ended. */
  unassigned?: number;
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
  // A new session only when the session actually ended while away: the offline cap was reached, the bots
  // ran out of Tokens, or a Daily Usage Reset happened (so they can't spend a fresh reset unseen).
  // Shorter breaks with Tokens left and no midnight crossed keep every bot on its CI.
  const resetWhileAway = dayKey(from) !== dayKey(now);
  const sessionEnded = ms > capMs || outOfTokens || resetWhileAway;
  const assigned = sessionEnded ? s.bots.filter((b) => b.ci !== null).length : 0;
  if (assigned > 0) {
    for (const bot of s.bots) bot.ci = null;
    logLine(s, `Session ended: ${assigned} bot${assigned === 1 ? '' : 's'} unassigned`);
  }
  dailyReset(s, now);
  return {
    ms,
    clicks: s.clicks - before.clicks,
    shares: s.shares - before.shares,
    tokensUsed: Math.max(0, before.tokens - s.tokens),
    outOfTokens,
    capped: ms > capMs,
    unassigned: assigned,
  };
}


/**
 * Bots work in chunks. Each bot thinks (cools down), then pays its whole next chunk's Tokens up front and
 * works the chunk. If the tank can't cover the chunk, the bot waits, still assigned, until it can.
 * Phases are stepped event by event, so long offline steps stay exact.
 */
function runBotChunks(s: GameState, seconds: number, now: number, offline: boolean): void {
  const total = seconds * 1000;
  // Bots that aren't working start fresh with a thinking pause next time.
  for (const bot of s.bots) {
    if (bot.ci === null || bot.retrainUntil > now) {
      bot.phase = 0;
      bot.phaseLeft = thinkMs(s, bot);
    }
  }
  const active = () => {
    const list: { bot: GameState['bots'][number]; ci: number; target: string }[] = [];
    for (let ci = 0; ci < ciCount(s); ci++) {
      const target = s.cis[ci]?.target;
      if (!target || !canBuild(s, target) || bucketDone(s, target)) continue;
      for (const bot of crewOn(s, ci, now)) list.push({ bot, ci, target });
    }
    return list;
  };
  let left = total;
  let guard = 0;
  while (left > 1e-6 && guard++ < 100000) {
    const list = active();
    if (list.length === 0) break;
    // Waiting bots pay as soon as the tank covers their chunk.
    for (const { bot } of list) {
      if (bot.phase === undefined) {
        bot.phase = 0;
        bot.phaseLeft = thinkMs(s, bot);
      }
      if (bot.phase === 2 && s.tokens >= chunkCost(s, bot)) {
        s.tokens -= chunkCost(s, bot);
        bot.phase = 1;
        bot.phaseLeft = workMs(s, bot);
      }
    }
    let dt = left;
    for (const { bot } of list) if (bot.phase !== 2) dt = Math.min(dt, Math.max(0, bot.phaseLeft ?? 0));
    if (dt > 0) {
      const byTarget = new Map<string, { ci: number; units: number }>();
      for (const { bot, ci, target } of list) {
        if (bot.phase !== 1) continue;
        const crew = crewOn(s, ci, now);
        const units = botBurstRate(s, bot, crew) * (dt / 1000);
        const cur = byTarget.get(target) ?? { ci, units: 0 };
        cur.units += units;
        byTarget.set(target, cur);
      }
      for (const [target, v] of byTarget) {
        const crew = crewOn(s, v.ci, now);
        if (v.units > 0) feedBuild(s, target, stageGains(s, crew), v.units);
      }
      for (const { bot } of list) if (bot.phase !== 2) bot.phaseLeft = (bot.phaseLeft ?? 0) - dt;
      left -= dt;
    }
    // Phase changes at the end of thinking or working.
    for (const { bot } of list) {
      if (bot.phase === 2 || (bot.phaseLeft ?? 0) > 1e-6) continue;
      if (bot.phase === 0) {
        const cost = chunkCost(s, bot);
        if (s.tokens >= cost) {
          s.tokens -= cost;
          bot.phase = 1;
          bot.phaseLeft = workMs(s, bot);
        } else bot.phase = 2;
      } else {
        bot.phase = 0;
        bot.phaseLeft = thinkMs(s, bot);
      }
    }
    if (dt <= 0 && list.every(({ bot }) => bot.phase === 2)) break;
    if (s.tokens < 1 && list.every(({ bot }) => bot.phase === 2 || chunkCost(s, bot) > s.tokens)) {
      // Everyone who could pay has; the rest wait.
      if (list.every(({ bot }) => bot.phase === 2)) break;
    }
  }
  if (s.tokens < 1 && s.bots.some((b) => b.ci !== null)) {
    s.tokens = 0;
    if (!s.tokenPause) {
      s.tokenPause = true;
      if (!offline) logLine(s, 'Bots stopped: out of Tokens');
    }
  }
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
  if (!canBuild(game, target) || bucketDone(game, target)) return { label: 'Done', tone: 'off' };
  if (botsPaused(game)) return { label: 'Usage paused', tone: 'bad' };
  return { label: 'Working', tone: 'ok' };
}

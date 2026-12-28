import { emptyBars } from './cascade.ts';
import { GENRE_IDS, HW_KEYS, QOL, TOKEN_BASE_TANK, type Genre, type HwKey, type QolKey } from './config.ts';
import { dayKey } from './economy.ts';
import { randomTagline } from './names.ts';
import type { Emblem, GameState } from './types.ts';

export function newGame(now: number): GameState {
  return {
    createdAt: now,
    lastSeen: now,
    maxSeen: now,
    studio: null,
    tutorial: 0,
    clicks: 0,
    shares: 0,
    tokens: TOKEN_BASE_TANK,
    tokenDay: dayKey(now),
    tokenPause: false,
    log: [],
    runClicks: 0,
    runShares: 0,
    tapCount: 0,
    nextTapShare: 12,
    savedBoosts: 0,
    boostBugAppId: null,
    nextBoostBugAt: 0,
    apps: [],
    nextAppId: 1,
    newBars: emptyBars(),
    newCycles: 0,
    cis: [{ target: 'new' }],
    bots: [],
    chat: [],
    unread: 0,
    lastAlertAt: 0,
    hw: Object.fromEntries(HW_KEYS.map((k) => [k, 0])) as Record<HwKey, number>,
    stageLevels: [0, 0, 0, 0, 0, 0, 0, 0],
    tools: { lint: 0, diff: 0, buildCache: 0, canary: 0 },
    autoCashUnlocked: false,
    autoCashOn: false,
    qol: Object.fromEntries(QOL.map((q) => [q.key, false])) as Record<QolKey, boolean>,
    autoUpdateOn: true,
    autoRetargetOn: true,
    spikeSniperOn: true,
    agents: 0,
    exchange: { day: '', count: 0 },
    market: {
      demand: Object.fromEntries(GENRE_IDS.map((g) => [g, 1])) as Record<Genre, number>,
      moves: [],
      viral: { day: '', genre: 'tool', start: 0, end: 0 },
      nextShift: 0,
      blipAt: 0,
      blipUntil: 0,
      blipValue: 1,
      secretUntil: 0,
      secretId: 0,
    },
    checkin: { day: '', streak: 0 },
    prestige: { stars: 0, lifetime: 0, round: 0, perms: { offline: 0, ceiling: 0, discount: 0, base: 0 }, offer: null, declined: false, requestAt: null },
    unlocks: { maxTier: 0, maxEdition: 0, maxApps: 0, botsHired: 0, crt: 'green', bg: 'default', skin: -1, eggs: [] },
    settings: { sfx: true, music: false, buyMult: 1 },
  };
}

export function foundStudio(state: GameState, name: string, emblem: Emblem, rng: () => number = Math.random): void {
  state.studio = { name: name.trim().slice(0, 28), emblem, tagline: randomTagline(rng) };
}

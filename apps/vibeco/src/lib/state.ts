import { randomTagline } from './names.ts';
import type { Emblem, GameState } from './types.ts';

export function newGame(now: number): GameState {
  return {
    createdAt: now,
    lastSeen: now,
    studio: null,
    tutorial: 0,
    cur: [0, 0, 0, 0, 0, 0],
    stages: Array.from({ length: 6 }, () => ({ running: false, progress: 0, on: false })),
    speed: [0, 0, 0, 0, 0, 0],
    bots: Array.from({ length: 6 }, () => ({ licensed: false, out: 0, eff: 0, speed: 0, kudosDay: '' })),
    tokens: 0,
    apps: [],
    nextAppId: 1,
    collectAll: false,
    autoCollectOn: false,
    stars: 0,
    perks: { speed: 0, output: 0, offline: 0, autoCollect: false, offer: 0 },
    cosmetics: { owned: [], unlocked: [], crt: 'green', bg: 'default', visual: 'crt', sprite: 0 },
    eggs: { found: [], claimed: [] },
    pulsed: [false, false, false, false, false, false],
    starBugCaught: false,
    cosmeticBought: false,
    inbox: { offer: null, bonusDay: '', readOfferAt: 0, bonusSeenDay: '' },
    offers: { day: '', times: [], delivered: 0 },
    starBugDay: '',
    starBugDelayDay: '',
    starBugDelayMs: 0,
    starBugPlayMs: 0,
    nextBoostBugAt: 0,
    savedBoosts: 0,
    unread: 0,
    lastChatAt: 0,
  adCooldownUntil: 0,
  adTappedDay: '',
    chat: [],
    lifetime: { deploys: 0, buyouts: 0, starsEarned: 0, playMs: 0 },
    settings: { sfx: true, music: false, buyMult: 1 },
  };
}

export function foundStudio(state: GameState, name: string, emblem: Emblem, rng: () => number = Math.random): void {
  state.studio = { name: name.trim().slice(0, 28), emblem, tagline: randomTagline(rng) };
}

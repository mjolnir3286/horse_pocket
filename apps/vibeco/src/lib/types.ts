import type { BuyMult } from './bulk.ts';
import type { Genre } from './config.ts';

export interface Emblem {
  shape: number;
  frame: number;
  glyph: number;
  color: number;
  back: number;
}

export interface App {
  id: string;
  name: string;
  genre: Genre;
  style: 0 | 1;
  accent: number;
  emblem: Emblem;
  /** Color theme shown inside this app: green, amber, ice, paper, or violet. */
  colorTheme: string;
  /** 0 = BitSoft '88 … 3 = '26. */
  edition: number;
  /** Tokens waiting on this app, up to its daily cap. */
  pending: number;
  /** Boost bug boost end time (0 when none). */
  boostUntil: number;
  boostBug: boolean;
  starBug: boolean;
  bugsFound: number[];
  freeBoost: boolean;
  tokenBugs: number;
  nextTokenBugAt: number;
}

export interface Stage {
  /** A timed cycle is running. */
  running: boolean;
  /** Fraction of the running cycle done (0..1). */
  progress: number;
  /** A pulsing stage with no bot has been switched on by a tap. */
  on: boolean;
}

export interface Bot {
  licensed: boolean;
  /** Output +10%/lv. */
  out: number;
  /** Input cost −3%/lv (Pip..Zed). */
  eff: number;
  /** Speed +5%/lv (Byte). */
  speed: number;
  /** Local day of the last kudos. */
  kudosDay: string;
  lastReply?: string;
}

export interface ChatMessage {
  from: string;
  text: string;
  alert?: boolean;
}

export interface Offer {
  stars: number;
  arrivedAt: number;
}

export interface Lifetime {
  deploys: number;
  buyouts: number;
  starsEarned: number;
  playMs: number;
}

export interface GameState {
  createdAt: number;
  lastSeen: number;
  studio: { name: string; emblem: Emblem; tagline: string } | null;
  /** 0..4 while the tutorial is unfinished, or -1 when finished or skipped. */
  tutorial: number;
  /** LOC, Commits, Pushes, Builds, Debugs, Releases. */
  cur: number[];
  stages: Stage[];
  speed: number[];
  bots: Bot[];
  tokens: number;
  apps: App[];
  nextAppId: number;
  collectAll: boolean;
  autoCollectOn: boolean;
  stars: number;
  perks: { speed: number; output: number; offline: number; autoCollect: boolean; offer: number };
  cosmetics: {
    /** Purchased cosmetic ids (defaults are always owned). */
    owned: string[];
    /** Cosmetic unlocks reached, kept through buyouts. */
    unlocked: string[];
    crt: string;
    /** 'crt' or '0'..'3' for the BitSoft skins. */
    visual: string;
    sprite: number;
  };
  eggs: { found: string[]; claimed: string[] };
  pulsed: boolean[];
  starBugCaught: boolean;
  cosmeticBought: boolean;
  inbox: {
    offer: Offer | null;
    /** Local day the daily bonus was claimed. */
    bonusDay: string;
    readOfferAt: number;
    bonusSeenDay: string;
  };
  offers: { day: string; times: number[]; delivered: number };
  starBugDay: string;
  /** Local day the Star bug delay was chosen. */
  starBugDelayDay: string;
  /** Active-play delay before today's Star bug, in ms. */
  starBugDelayMs: number;
  /** Active play counted toward today's Star bug delay, in ms. */
  starBugPlayMs: number;
  nextBoostBugAt: number;
  savedBoosts: number;
  unread: number;
  lastChatAt: number;
  /** Time before another spyware-ad link may appear. */
  adCooldownUntil: number;
  /** Local day a spyware-ad link was tapped. */
  adTappedDay: string;
  chat: ChatMessage[];
  lifetime: Lifetime;
  settings: { sfx: boolean; music: boolean; buyMult: BuyMult };
}

import type { BuyMult } from './bulk.ts';
import type { Genre, HwKey, PermKey, QolKey, SkillId, ToolKey } from './config.ts';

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
  /** 0 = BitSoft '88 … 3 = '26. */
  edition: number;
  /** Persistent pipeline bars (0..100) for the active cycle toward the next edition. */
  bars: number[];
  /** Completed pipeline cycles toward the next edition. */
  cycles: number;
  /** 1 right after shipping or updating, cooling toward 0. */
  hype: number;
  boostUntil: number;
  freeBoost: boolean;
  bugsFound: number[];
  /** Waiting random Share bugs on this app (0..10). */
  shareBugs: number;
  /** Timestamp for next Share bug spawn (0 while at cap). */
  nextShareBugAt: number;
}

export interface Bot {
  name: string;
  tier: number;
  ci: number | null;
  skill: SkillId | null;
  skillLevel: number;
  retrainUntil: number;
  /** Burst cycle: 0 thinking (cooldown), 1 working a paid chunk, 2 waiting for Tokens to pay the next chunk. */
  phase?: 0 | 1 | 2;
  /** Milliseconds left in the thinking or working phase. */
  phaseLeft?: number;
  /** Last plain AI Chat reply from this bot, so it never repeats its own previous line. */
  lastReply?: string;
}

export interface Ci {
  /** 'new' or an app id. */
  target: string;
}

export interface ChatMessage {
  from: string;
  text: string;
  alert?: boolean;
}

export interface GameState {
  createdAt: number;
  lastSeen: number;
  maxSeen: number;
  studio: { name: string; emblem: Emblem; tagline: string } | null;
  /** Tutorial step, or -1 when finished or skipped. */
  tutorial: number;
  clicks: number;
  shares: number;
  tokens: number;
  /** Local date (YYYY-MM-DD) of the last Daily Usage Reset. */
  tokenDay: string;
  /** Bots ran the tank dry and wait for a fresh prompt's worth of Tokens. */
  tokenPause: boolean;
  /** Terminal console log, oldest first. */
  log: string[];
  runClicks: number;
  runShares: number;
  /** Successful ENTER taps since the last tap-earned Share. */
  tapCount: number;
  /** Taps required to earn the next tap Share (random 4..20, re-rolled each time). */
  nextTapShare: number;
  /** Saved free boosts earned from special boost bugs (capped at 1 per shipped app). */
  savedBoosts: number;
  /** App id holding the waiting special boost bug, or null if none is spawned. */
  boostBugAppId: string | null;
  /** Timestamp when the next special boost bug spawns (0 while one is waiting or at cap). */
  nextBoostBugAt: number;
  apps: App[];
  nextAppId: number;
  /** Pipeline bars (0..100) for the active cycle of the next new app. */
  newBars: number[];
  /** Completed pipeline cycles of the next new app. */
  newCycles: number;
  cis: Ci[];
  bots: Bot[];
  chat: ChatMessage[];
  unread: number;
  lastAlertAt: number;
  hw: Record<HwKey, number>;
  stageLevels: number[];
  tools: Record<ToolKey, number>;
  autoCashUnlocked: boolean;
  autoCashOn: boolean;
  qol: Record<QolKey, boolean>;
  autoUpdateOn: boolean;
  autoRetargetOn: boolean;
  spikeSniperOn: boolean;
  agents: number;
  exchange: { day: string; count: number };
  market: {
    /** Current multiplier per genre: 1, a small move, or 2 while viral. */
    demand: Record<Genre, number>;
    /** Small temporary moves away from 1. */
    moves: { genre: Genre; factor: number; until: number }[];
    /** The daily viral hour: the local day it belongs to, its genre and its window. */
    viral: { day: string; genre: Genre; start: number; end: number };
    nextShift: number;
    blipAt: number;
    blipUntil: number;
    blipValue: number;
    secretUntil: number;
    secretId: number;
  };
  checkin: { day: string; streak: number };
  prestige: {
    stars: number;
    lifetime: number;
    round: number;
    perms: Record<PermKey, number>;
    /** Stars on the offer waiting for an answer. */
    offer: number | null;
    declined: boolean;
    requestAt: number | null;
  };
  /** Kept through Acquisition resets. */
  unlocks: {
    maxTier: number;
    maxEdition: number;
    maxApps: number;
    botsHired: number;
    crt: string;
    bg: string;
    skin: number;
    eggs: string[];
  };
  settings: { sfx: boolean; music: boolean; buyMult: BuyMult };
}

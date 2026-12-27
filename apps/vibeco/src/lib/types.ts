import type { Genre, HwKey, PermKey, SkillId, ToolKey } from './config.ts';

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
  /** Persistent progress bucket toward the next edition, in stage work units. */
  work: number;
  /** 1 right after shipping or updating, cooling toward 0. */
  hype: number;
  boostUntil: number;
  freeBoost: boolean;
  bugsFound: number[];
}

export interface Bot {
  name: string;
  tier: number;
  ci: number | null;
  skill: SkillId | null;
  skillLevel: number;
  retrainUntil: number;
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
  runClicks: number;
  runShares: number;
  apps: App[];
  nextAppId: number;
  newWork: number;
  cis: Ci[];
  bots: Bot[];
  chat: ChatMessage[];
  unread: number;
  lastAlertAt: number;
  hw: Record<HwKey, number>;
  stageLevels: number[];
  /** Number of stages bots can run, counted from Write Code. */
  automation: number;
  tools: Record<ToolKey, number>;
  autoCashUnlocked: boolean;
  autoCashOn: boolean;
  agents: number;
  exchange: { day: string; count: number };
  market: {
    demand: Record<Genre, number>;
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
  settings: { sfx: boolean; music: boolean; buyTen: boolean };
}

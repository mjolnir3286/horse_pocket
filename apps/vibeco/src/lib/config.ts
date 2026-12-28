/** Game data and tuning numbers. All names are generic (no third-party trademarks). */

/** Every stage bar runs from 0 to 100. */
export const STAGE_BAR_MAX = 100;
/** Maximum stage weight (1.00). */
export const STAGE_WEIGHT_CAP = 1;

/**
 * The 8 stages fill 0..100 in parallel. One unit of work adds each stage's weight (times any pair
 * multiplier) to its bar. When every bar reaches 100, one cycle finishes and all bars reset.
 */
export const STAGES = [
  { id: 'code', name: 'Write Code', weight: 1.0 },
  { id: 'compile', name: 'Compile', weight: 0.7 },
  { id: 'commit', name: 'Commit', weight: 0.9 },
  { id: 'merge', name: 'Merge', weight: 0.6 },
  { id: 'push', name: 'Push', weight: 0.9 },
  { id: 'build', name: 'Build', weight: 0.45 },
  { id: 'debug', name: 'Debug', weight: 0.35 },
  { id: 'deploy', name: 'Deploy', weight: 0.55 },
] as const;

/** Caps of the 0.2.0 pipeline, kept only to carry a 0.2.0 save's bar progress over as the same fractions. */
export const V2_STAGES = [
  { cap: 3, weight: 0 },
  { cap: 1.5, weight: 0.06 },
  { cap: 1.5, weight: 0.08 },
  { cap: 2, weight: 0.1 },
  { cap: 2, weight: 0.13 },
  { cap: 2, weight: 0.17 },
  { cap: 2, weight: 0.21 },
  { cap: 3, weight: 0.25 },
] as const;
/** A bar finishing at least this often draws as solid. */
export const BLUR_RATE = 5;

export type Genre = 'tool' | 'personal' | 'educational' | 'creative' | 'security' | 'arcade';
export interface GenreDef {
  name: string;
  ticker: string;
  styles: readonly [string, string];
}
/** Every genre earns and cools the same; only the Market Demand ticker sets them apart. */
export const GENRES: Record<Genre, GenreDef> = {
  tool: { name: 'Tool', ticker: 'TOOL', styles: ['Utility', 'Calculator'] },
  personal: { name: 'Personal', ticker: 'PERSONAL', styles: ['Tracker', 'Log'] },
  educational: { name: 'Educational', ticker: 'EDU', styles: ['Reader', 'Reference'] },
  creative: { name: 'Creative', ticker: 'CREATIVE', styles: ['Audio Synth', 'Sketchpad'] },
  security: { name: 'Security', ticker: 'SECURITY', styles: ['Cipher', 'Vault'] },
  arcade: { name: 'Arcade', ticker: 'ARCADE', styles: ['Reflex', 'Puzzle'] },
};
/** Income multipliers shared by every genre: the averages of the old per-genre values. */
export const GENRE_CLICKS = 0.8;
export const GENRE_SHARES = 4.4 / 6;
/** Hours for the launch hype to halve, for every genre. */
export const HYPE_HALF_LIFE = 7;
export const GENRE_IDS = Object.keys(GENRES) as Genre[];

export const EDITIONS = ["'88", "'98", "'12", "'26"] as const;
export const EDITION_INCOME = [1, 3, 9, 27];
/** Pipeline cycles required for each new app's first edition ('88), by app number (#1..#12). */
export const NEW_APP_CYCLES = [1, 75, 120, 200, 320, 520, 820, 1300, 1900, 2600, 3300, 4000] as const;
/** Pipeline cycles required to reach editions '98, '12 and '26. */
export const EDITION_CYCLES = [3100, 3600, 4100] as const;

export type HwKey =
  | 'clock' | 'cache' | 'bus' | 'api'
  | 'npu' | 'vram' | 'tops'
  | 'tokenLimit' | 'contextWindow' | 'billing'
  | 'ads' | 'streamers' | 'stars' | 'embeds'
  | 'parallel' | 'nodes' | 'seats' | 'slots';

export interface HwDef {
  key: HwKey;
  name: string;
  detail: string;
  max: number;
  /** Vertical upgrades: cost = base * growth^level. */
  base?: number;
  growth?: number;
  /** Horizontal milestones: one price per step. */
  steps?: readonly number[];
}

export const HARDWARE: readonly { group: string; items: readonly HwDef[] }[] = [
  {
    group: 'CPUs',
    items: [
      { key: 'parallel', name: 'Parallel CIs', detail: 'One more CI', max: 3, steps: [1200, 7500, 38000] },
      { key: 'clock', name: 'Clock Speed', detail: 'Code + Compile +0.1%/lv', max: 120, base: 20, growth: 1.11 },
      { key: 'cache', name: 'Cache Size', detail: 'Commit + Merge +0.1%/lv', max: 120, base: 20, growth: 1.11 },
      { key: 'bus', name: 'Bus Timing', detail: 'Build + Debug +0.1%/lv', max: 120, base: 25, growth: 1.11 },
      { key: 'api', name: 'API Version', detail: 'Push + Deploy +0.1%/lv', max: 120, base: 20, growth: 1.11 },
    ],
  },
  {
    group: 'GPUs',
    items: [
      { key: 'nodes', name: 'Node Links', detail: 'Stack more bots on a CI', max: 3, steps: [900, 6000, 30000] },
      { key: 'npu', name: 'NPU Cores', detail: 'Bot speed +0.2%/lv', max: 100, base: 35, growth: 1.15 },
      { key: 'vram', name: 'VRAM', detail: 'Cooldown −2%/lv', max: 25, base: 35, growth: 1.32 },
      { key: 'tops', name: 'TOPS', detail: 'Skill bonus +2%/lv', max: 50, base: 40, growth: 1.23 },
    ],
  },
  {
    group: 'Memory',
    items: [
      { key: 'seats', name: 'Bot Licenses', detail: 'Add a bot license', max: 7, steps: [1600, 4000, 10000, 24000, 50000, 100000, 200000] },
      { key: 'tokenLimit', name: 'Token Limit', detail: 'Bank size +150/lv', max: 80, base: 25, growth: 1.11 },
      { key: 'contextWindow', name: 'Context Window', detail: 'Token cost −2%/lv', max: 20, base: 60, growth: 1.36 },
      { key: 'billing', name: 'Billing Cycle', detail: 'Check-in +3%/lv', max: 30, base: 40, growth: 1.23 },
    ],
  },
  {
    group: 'Cloud Hosts',
    items: [
      { key: 'slots', name: 'App Slots', detail: 'One more app', max: 11, steps: [80, 1500, 6000, 16000, 35000, 70000, 130000, 220000, 360000, 560000, 850000] },
      { key: 'ads', name: 'Ads & Mentions', detail: 'Clicks +3%/lv', max: 120, base: 15, growth: 1.08 },
      { key: 'streamers', name: 'Live Streamers', detail: 'Shares +4%/lv', max: 120, base: 15, growth: 1.08 },
      { key: 'stars', name: 'Ratings', detail: 'Hype fade −2.5%/lv', max: 20, base: 80, growth: 1.4 },
      { key: 'embeds', name: 'Embeds', detail: 'Boost time +2.5%/lv', max: 20, base: 80, growth: 1.4 },
    ],
  },
];
export const HW_DEFS = Object.fromEntries(HARDWARE.flatMap((g) => g.items).map((d) => [d.key, d])) as Record<HwKey, HwDef>;
export const HW_KEYS = Object.keys(HW_DEFS) as HwKey[];

/** Which CPU upgrade speeds each stage, in STAGES order. */
export const CPU_FOR_STAGE: readonly HwKey[] = ['clock', 'clock', 'cache', 'cache', 'api', 'bus', 'bus', 'api'];

export type ToolKey = 'lint' | 'diff' | 'buildCache' | 'canary';
export const TOOLS: readonly { key: ToolKey; name: string; detail: string; stages: readonly number[] }[] = [
  { key: 'lint', name: 'Linter & Autocomplete', detail: 'Code + Compile +0.12%/lv', stages: [0, 1] },
  { key: 'diff', name: 'Fast Diff', detail: 'Commit + Merge +0.12%/lv', stages: [2, 3] },
  { key: 'buildCache', name: 'Build Cache', detail: 'Build + Debug +0.12%/lv', stages: [5, 6] },
  { key: 'canary', name: 'Canary Deployments', detail: 'Push + Deploy +0.12%/lv', stages: [4, 7] },
];
export const TOOL_MAX = 100;
/** Direct flat weight added per stage upgrade level, capped at STAGE_WEIGHT_CAP (1.00). */
export const STAGE_WEIGHT_STEP = 0.0025;
/** Max upgrade level for stage `i` to reach weight 1.00 (at least 1 so Write Code stays buyable in the tutorial). */
export const stageMaxLevel = (i: number): number =>
  Math.max(1, Math.ceil((STAGE_WEIGHT_CAP - STAGES[i]!.weight - 1e-9) / STAGE_WEIGHT_STEP));
export const CPU_BONUS = 0.001;
export const TOOL_BONUS = 0.0012;
export const NPU_BONUS = 0.002;
/** Each VRAM level cuts this share of a bot's tier cooldown (max 25 halves it). */
export const VRAM_COOLDOWN_CUT = 0.02;
/** Length of one bot work-and-cooldown cycle. */
export const BOT_CYCLE_MS = 1000;
export const STACK_BONUS = 0.03;
/** Each TOPS level adds this share of every bot's Agent Skill bonus (max 50 doubles it). */
export const TOPS_SKILL_BONUS = 0.02;
export const AGENTS_BONUS = 0.005;
export const PRESTIGE_BASE_BONUS = 0.05;
/**
 * Category-level unlock thresholds. Each lock counts total levels purchased in its own upgrade category:
 * - pipeline: total CI Pipeline levels (stage speed + Dev Tools)
 * - hardware: total Hardware levels (all Hardware items)
 * - bots: total AI Bots levels (bot skills + promotions + AGENTS.md)
 */
export const UNLOCK_GATES = {
  pipeline: {
    tools: 320,
  },
  hardware: {
    npu: 150,
    vram: 150,
    nodes2: 200,
    nodes3: 280,
    tops: 280,
  },
  bots: {
    pro: 6,
    super: 15,
    cluster: 26,
    agents: 26,
  },
} as const;
export const STAGE_UPGRADE_GROWTH = 1.042;
/** Clicks for each stage's first speed upgrade, in STAGES order. */
export const STAGE_UPGRADE_BASE = [3, 4, 5, 6, 7, 8, 9, 10];
export const TOOL_BASE_COST = 100;
export const TOOL_COST_GROWTH = 1.12;
export const AUTO_CASH_COST = 4000;

/** Unlockable QoL upgrades, bought with Clicks in CI Pipeline and used on the play screens. */
export const QOL = [
  { key: 'keyRepeat', name: 'Key Repeat', detail: 'Hold ENTER to keep typing', cost: 5000 },
  { key: 'autoAssign', name: 'Auto-Assign', detail: 'Puts idle bots to work in one tap', cost: 8000 },
  { key: 'autoUpdate', name: 'Auto-Update', detail: 'Ships finished edition updates', cost: 40000 },
  { key: 'autoRetarget', name: 'Auto-Retarget', detail: 'Moves a finished CI to the next build', cost: 750000 },
  { key: 'spikeSniper', name: 'Spike Sniper', detail: 'Auto Cash-In waits for spikes', cost: 2500000 },
] as const;
export type QolKey = (typeof QOL)[number]['key'];

/** Scale on every app's income. Clicks roll in; Shares are the scarce one. */
export const CLICK_RATE = 3;
export const SHARE_RATE = 0.35;
export const LAUNCH_CLICKS = 100;
export const LAUNCH_SHARES = 20;

export const BOT_NAMES = ['Byte', 'Pip', 'Nova', 'Juno', 'Rex', 'Zed', 'Ada', 'Mox'];
export const BOT_COLORS = ['#fbbf24', '#2dd4bf', '#c084fc', '#f472b6', '#60a5fa', '#4ade80', '#f87171', '#e2e8f0'] as const;
/** Base work units per bot tick (4 ticks/s = the 250 ms App beat). */
export const TICKS_PER_SEC = 4;
export const TIERS = [
  { name: 'Free', tickUnits: 1, cooldown: 0.3, burn: 0.028, clicks: 0, shares: 0 },
  { name: 'Pro', tickUnits: 1.8, cooldown: 0.22, burn: 0.042, clicks: 1000, shares: 120 },
  { name: 'Super', tickUnits: 3, cooldown: 0.14, burn: 0.063, clicks: 12000, shares: 1200 },
  { name: 'Cluster', tickUnits: 4.8, cooldown: 0.08, burn: 0.091, clicks: 100000, shares: 9000 },
] as const;

export const SKILLS = [
  { id: 'front', file: '/skills/code_compile.md', stages: [0, 1] },
  { id: 'merge', file: '/skills/commit_merge.md', stages: [2, 3] },
  { id: 'build', file: '/skills/build_debug.md', stages: [5, 6] },
  { id: 'ship', file: '/skills/push_deploy.md', stages: [4, 7] },
] as const;
export type SkillId = (typeof SKILLS)[number]['id'];
export const SKILL_MAX = 5;
export const SKILL_BONUS = 0.015;
export const RETRAIN_TOKENS = 50;
export const RETRAIN_MS = 3 * 3600_000;
export const AGENTS_MAX = 10;

export const TOKEN_BASE_TANK = 400;
export const TOKEN_PER_LIMIT = 150;
/** Billing Cycle: each level adds this share of the tank on top of a full tank at the Daily Usage Reset. */
export const BILLING_BONUS = 0.03;
/** After running dry, bots wait until the tank holds at least this many Tokens (or a tenth of it). */
export const PROMPT_TOKENS = 10;
/** Console log lines kept: the number of log lines visible in the Terminal at phone width (360×800). */
export const LOG_LIMIT = 15;
export const TOKEN_PACK = 50;
export const PACK_CLICKS = 240;
export const PACK_SHARES = 15;
/** Token Value blips: minutes between them (min plus up to the spread) and how long one lasts. */
export const BLIP_GAP_MIN = 6;
export const BLIP_GAP_SPREAD = 8;
export const BLIP_MS = 45_000;
export const PACK_GROWTH = 1.15;
export const CHECKIN_TOKENS = [100, 150, 200, 250, 300, 400, 600];

export const BOOST_MS = 15 * 60_000;
export const BOOST_CLICKS = 300;
export const BOOST_SHARES = 25;
export const BUGS_PER_APP = 3;
/** Random Share bugs: up to 10 waiting per shipped app, spawning ~1 per 2.4h. */
export const SHARE_BUG_CAP = 10;
export const SHARE_BUG_INTERVAL_MS = 2.4 * 3600_000;
/** Flat Share reward per squashed random Share bug, by edition ('88, '98, '12, '26). */
export const SHARE_BUG_REWARD = [35, 150, 400, 1000] as const;
/** Special boost bug: spawns ~2x/day on a random shipped app when below the saved-boost cap. */
export const BOOST_BUG_INTERVAL_MS = 12 * 3600_000;
export const TAP_WORK = 1;
/** Successful ENTER taps award +1 Click each, and +1 Share after a random TAP_SHARE_MIN..TAP_SHARE_MAX taps. */
export const TAP_SHARE_MIN = 4;
export const TAP_SHARE_MAX = 20;
/** Share of the Token tank awarded when shipping an edition update. */
export const UPDATE_TOKEN_SHARE = 0.25;
/** Held ENTER (Key Repeat) auto-repeats in step with the App beat, 4 times a second. */
export const HOLD_REPEAT_MS = 250;

export const OFFER_THRESHOLDS = [90_000, 900_000, 7_500_000, 60_000_000];
/** How much a Share counts toward an offer, next to a Click. */
export const OFFER_SHARE_WEIGHT = 4;
export const OFFER_STARS = [10, 30, 75, 160];
/** The first offer each run needs every app slot filled (12) with every app on BitSoft '98 (edition 1) or later. */
export const OFFER_SLOTS = 12;
export const OFFER_EDITION = 1;

export type PermKey = 'offline' | 'ceiling' | 'discount' | 'base';
export const PERMS: readonly { key: PermKey; name: string; detail: (level: number) => string; costs: readonly number[] }[] = [
  { key: 'offline', name: 'Offline Cap', detail: () => 'Offline progress +3h/lv', costs: [3, 8, 20, 45] },
  { key: 'ceiling', name: 'Max Token Bank', detail: () => 'Bank size +40%/lv', costs: [2, 5, 10, 20, 40] },
  { key: 'discount', name: 'Hardware Vendor Discounts', detail: () => 'Hardware cost −5%/lv', costs: [2, 5, 10, 20, 40] },
  { key: 'base', name: 'Base CI Speed', detail: () => 'All stages +5%/lv', costs: [1, 2, 3, 5, 8, 12, 18, 25, 35, 50] },
];
export const STAR_INCOME = 0.02;

export const EMBLEM_SHAPES = ['hex', 'shield', 'circle', 'diamond', 'square'] as const;
export const EMBLEM_FRAMES = ['plain', 'double', 'notched'] as const;
export const EMBLEM_GLYPHS = ['bolt', 'star', 'terminal', 'cube', 'wave', 'eye', 'leaf', 'key', 'ring', 'crown'] as const;
export const EMBLEM_COLORS = ['#2dd4bf', '#60a5fa', '#c084fc', '#f472b6', '#f87171', '#fbbf24', '#4ade80', '#e2e8f0', '#134e4a', '#1e293b', '#3b0764', '#7f1d1d'];

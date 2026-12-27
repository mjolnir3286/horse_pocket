/** Game data and tuning numbers. All names are generic (no third-party trademarks). */

export const STAGES = [
  { id: 'code', name: 'Write Code', work: 10 },
  { id: 'compile', name: 'Compile', work: 6 },
  { id: 'commit', name: 'Commit', work: 3 },
  { id: 'merge', name: 'Merge', work: 4 },
  { id: 'push', name: 'Push', work: 3 },
  // Build and Debug are the built-in bottlenecks: even upgrading is not the best play.
  { id: 'build', name: 'Build', work: 14 },
  { id: 'debug', name: 'Debug', work: 18 },
  { id: 'deploy', name: 'Deploy', work: 5 },
] as const;
export const STAGE_TOTAL = STAGES.reduce((sum, s) => sum + s.work, 0);

export type Genre = 'tool' | 'personal' | 'educational' | 'creative' | 'security' | 'arcade';
export interface GenreDef {
  name: string;
  ticker: string;
  styles: readonly [string, string];
  clicks: number;
  shares: number;
  /** Hours for the launch hype to halve. */
  halfLife: number;
  note: string;
}
export const GENRES: Record<Genre, GenreDef> = {
  tool: { name: 'Tool', ticker: 'TOOL', styles: ['Utility', 'Calculator'], clicks: 1.4, shares: 0.2, halfLife: 8, note: 'Steady Clicks' },
  personal: { name: 'Personal', ticker: 'PERSONAL', styles: ['Tracker', 'Log'], clicks: 0.9, shares: 0.5, halfLife: 6, note: 'Balanced' },
  educational: { name: 'Educational', ticker: 'EDU', styles: ['Reader', 'Reference'], clicks: 0.7, shares: 0.4, halfLife: 16, note: 'Cools slowly' },
  creative: { name: 'Creative', ticker: 'CREATIVE', styles: ['Audio Synth', 'Sketchpad'], clicks: 0.4, shares: 1.1, halfLife: 5, note: 'High Shares' },
  security: { name: 'Security', ticker: 'SECURITY', styles: ['Cipher', 'Vault'], clicks: 0.9, shares: 0.8, halfLife: 5, note: 'Bursty' },
  arcade: { name: 'Arcade', ticker: 'ARCADE', styles: ['Reflex', 'Puzzle'], clicks: 0.5, shares: 1.4, halfLife: 3, note: 'Most Shares, cools fast' },
};
export const GENRE_IDS = Object.keys(GENRES) as Genre[];

export const EDITIONS = ["'88", "'98", "'12", "'26"] as const;
export const EDITION_INCOME = [1, 3, 9, 27];
/** Work multiplier to reach editions '98, '12 and '26. */
export const EDITION_SCALE = [40, 200, 800];
export const NEW_APP_SCALE = [1, 8, 24, 60, 120, 220, 360, 540, 760, 1000, 1300, 1700];

export type HwKey =
  | 'clock' | 'cache' | 'bus' | 'api'
  | 'npu' | 'vram' | 'tops'
  | 'tokenLimit' | 'contextWindow' | 'billing'
  | 'ads' | 'streamers' | 'stars'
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
      { key: 'parallel', name: 'Parallel CIs', detail: 'One more CI', max: 3, steps: [300, 2500, 15000] },
      { key: 'clock', name: 'Clock Speed', detail: 'Code/Compile', max: 100, base: 25, growth: 1.17 },
      { key: 'cache', name: 'Cache Size', detail: 'Commit/Merge', max: 100, base: 25, growth: 1.17 },
      { key: 'bus', name: 'Bus Timing', detail: 'Build/Debug', max: 100, base: 45, growth: 1.19 },
      { key: 'api', name: 'API Version', detail: 'Push/Deploy', max: 100, base: 20, growth: 1.17 },
    ],
  },
  {
    group: 'GPUs',
    items: [
      { key: 'nodes', name: 'Node Links', detail: 'Stack more bots on a CI', max: 3, steps: [500, 4000, 20000] },
      { key: 'npu', name: 'NPU Cores', detail: 'Bot pacing', max: 100, base: 40, growth: 1.2 },
      { key: 'vram', name: 'VRAM', detail: 'Bot cooldowns', max: 25, base: 30, growth: 1.3 },
      { key: 'tops', name: 'TOPS', detail: 'Stack synergy', max: 50, base: 35, growth: 1.22 },
    ],
  },
  {
    group: 'Memory',
    items: [
      { key: 'seats', name: 'Bot Seats', detail: 'Hire a rookie', max: 7, steps: [200, 700, 2000, 5500, 13000, 30000, 70000] },
      { key: 'tokenLimit', name: 'Token Limit', detail: 'Max tank', max: 60, base: 50, growth: 1.13 },
      { key: 'contextWindow', name: 'Context Window', detail: 'Token burn', max: 20, base: 60, growth: 1.35 },
      { key: 'billing', name: 'Billing Cycle', detail: 'Daily regen', max: 30, base: 40, growth: 1.22 },
    ],
  },
  {
    group: 'Cloud Hosts',
    items: [
      { key: 'slots', name: 'App Slots', detail: 'One more app', max: 11, steps: [60, 250, 700, 1600, 3500, 7500, 15000, 28000, 50000, 85000, 140000] },
      { key: 'ads', name: 'Ads & Mentions', detail: 'Clicks', max: 100, base: 45, growth: 1.16 },
      { key: 'streamers', name: 'Live Streamers', detail: 'Shares', max: 100, base: 45, growth: 1.16 },
      { key: 'stars', name: '5 Star Ratings', detail: 'Slower cooling', max: 20, base: 80, growth: 1.4 },
    ],
  },
];
export const HW_DEFS = Object.fromEntries(HARDWARE.flatMap((g) => g.items).map((d) => [d.key, d])) as Record<HwKey, HwDef>;
export const HW_KEYS = Object.keys(HW_DEFS) as HwKey[];

/** Which CPU upgrade speeds each stage, in STAGES order. */
export const CPU_FOR_STAGE: readonly HwKey[] = ['clock', 'clock', 'cache', 'cache', 'api', 'bus', 'bus', 'api'];

export type ToolKey = 'lint' | 'diff' | 'buildCache' | 'canary';
export const TOOLS: readonly { key: ToolKey; name: string; detail: string; stages: readonly number[] }[] = [
  { key: 'lint', name: 'Linter & Autocomplete', detail: 'Code + Compile', stages: [0, 1] },
  { key: 'diff', name: 'Fast Diff', detail: 'Commit + Merge', stages: [2, 3] },
  { key: 'buildCache', name: 'Build Cache', detail: 'Build + Debug', stages: [5, 6] },
  { key: 'canary', name: 'Canary Deployments', detail: 'Push + Deploy', stages: [4, 7] },
];
export const TOOL_MAX = 25;
export const STAGE_UPGRADE_MAX = 200;
export const STAGE_UPGRADE_BONUS = 0.0025;
/** Clicks to automate each stage. Write Code comes free with the first bot. */
export const AUTOMATION_COST = [0, 40, 150, 400, 900, 2000, 4500, 10000];
export const AUTO_CASH_COST = 3000;

export const BOT_NAMES = ['Byte', 'Pip', 'Nova', 'Juno', 'Rex', 'Zed', 'Ada', 'Mox'];
export const TIERS = [
  { name: 'Free', speed: 0.5, burn: 0.2, cooldown: 0.3, clicks: 0, shares: 0 },
  { name: 'Pro', speed: 0.9, burn: 0.3, cooldown: 0.22, clicks: 500, shares: 150 },
  { name: 'Super', speed: 1.5, burn: 0.45, cooldown: 0.14, clicks: 5000, shares: 1500 },
  { name: 'Cluster', speed: 2.4, burn: 0.65, cooldown: 0.08, clicks: 40000, shares: 12000 },
] as const;

export const SKILLS = [
  { id: 'front', name: 'Code + Compile', stages: [0, 1] },
  { id: 'merge', name: 'Commit + Merge', stages: [2, 3] },
  { id: 'build', name: 'Build + Debug', stages: [5, 6] },
  { id: 'ship', name: 'Push + Deploy', stages: [4, 7] },
] as const;
export type SkillId = (typeof SKILLS)[number]['id'];
export const SKILL_MAX = 5;
export const SKILL_BONUS = 0.15;
export const RETRAIN_TOKENS = 200;
export const RETRAIN_MS = 3 * 3600_000;
export const AGENTS_MAX = 10;

export const TOKEN_BASE_TANK = 400;
export const TOKEN_PER_LIMIT = 150;
export const TOKEN_BASE_DAILY = 1200;
export const TOKEN_PACK = 50;
export const PACK_CLICKS = 80;
export const PACK_SHARES = 35;
export const PACK_GROWTH = 1.15;
export const CHECKIN_TOKENS = [100, 150, 200, 250, 300, 400, 600];

export const BOOST_MS = 15 * 60_000;
export const BOOST_CLICKS = 120;
export const BOOST_SHARES = 60;
export const BUGS_PER_APP = 3;
export const TAP_WORK = 0.8;

export const OFFER_THRESHOLDS = [60_000, 600_000, 5_000_000, 40_000_000];
export const OFFER_STARS = [10, 30, 75, 160];
export const OFFER_MIN_APPS = 3;

export type PermKey = 'offline' | 'ceiling' | 'discount' | 'base';
export const PERMS: readonly { key: PermKey; name: string; detail: (level: number) => string; costs: readonly number[] }[] = [
  { key: 'offline', name: 'Offline Cap', detail: (l) => `${12 + l * 3}h of catch-up`, costs: [3, 8, 20, 45] },
  { key: 'ceiling', name: 'Max Token Bank', detail: (l) => `Tank +${l * 40}%`, costs: [2, 5, 10, 20, 40] },
  { key: 'discount', name: 'Hardware Vendor Discounts', detail: (l) => `Hardware -${l * 5}%`, costs: [2, 5, 10, 20, 40] },
  { key: 'base', name: 'Base Pipeline Speed', detail: (l) => `All stages +${l * 5}%`, costs: [1, 2, 3, 5, 8, 12, 18, 25, 35, 50] },
];
export const STAR_INCOME = 0.02;

export const EMBLEM_SHAPES = ['hex', 'shield', 'circle', 'diamond', 'square'] as const;
export const EMBLEM_FRAMES = ['plain', 'double', 'notched'] as const;
export const EMBLEM_GLYPHS = ['bolt', 'star', 'terminal', 'cube', 'wave', 'eye', 'leaf', 'key', 'ring', 'crown'] as const;
export const EMBLEM_COLORS = ['#2dd4bf', '#60a5fa', '#c084fc', '#f472b6', '#f87171', '#fbbf24', '#4ade80', '#e2e8f0', '#134e4a', '#1e293b', '#3b0764', '#7f1d1d'];

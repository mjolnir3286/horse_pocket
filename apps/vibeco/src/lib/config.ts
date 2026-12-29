/** Static game data for VibeCo Dev 2.0. Numbers follow the locked 2.0 spec. */

export type Genre = 'tool' | 'personal' | 'educational' | 'creative' | 'security' | 'arcade';
export interface GenreDef {
  name: string;
  styles: [string, string];
}
export const GENRES: Record<Genre, GenreDef> = {
  tool: { name: 'Tool', styles: ['Utility', 'Calculator'] },
  personal: { name: 'Personal', styles: ['Tracker', 'Log'] },
  educational: { name: 'Educational', styles: ['Reader', 'Reference'] },
  creative: { name: 'Creative', styles: ['Audio Synth', 'Sketchpad'] },
  security: { name: 'Security', styles: ['Cipher', 'Vault'] },
  arcade: { name: 'Arcade', styles: ['Reflex', 'Puzzle'] },
};
export const GENRE_IDS = Object.keys(GENRES) as Genre[];

export const EDITIONS = ["'88", "'98", "'12", "'26"] as const;

export const BOT_NAMES = ['Byte', 'Pip', 'Nova', 'Juno', 'Rex', 'Zed'] as const;
export const BOT_COLORS = ['#fbbf24', '#2dd4bf', '#c084fc', '#f472b6', '#60a5fa', '#4ade80'] as const;

export const EMBLEM_SHAPES = ['hex', 'shield', 'circle', 'diamond', 'square'] as const;
export const EMBLEM_FRAMES = ['plain', 'double', 'notched'] as const;
export const EMBLEM_GLYPHS = ['bolt', 'star', 'terminal', 'cube', 'wave', 'eye', 'leaf', 'key', 'ring', 'crown'] as const;
export const EMBLEM_COLORS = ['#2dd4bf', '#60a5fa', '#c084fc', '#f472b6', '#f87171', '#fbbf24', '#4ade80', '#e2e8f0', '#134e4a', '#1e293b', '#3b0764', '#7f1d1d'];

export const CURRENCIES = ['LOC', 'Commits', 'Pushes', 'Builds', 'Debugs', 'Releases'] as const;
export type Currency = (typeof CURRENCIES)[number];
export const CURRENCY_LABELS = ['Lines of code', ...CURRENCIES.slice(1)] as const;
export type Recipe = Partial<Record<Currency, number>>;

export interface StageDef {
  name: string;
  /** Base timer in seconds. */
  base: number;
  inputs: Recipe;
  speedBase: number;
  speedGrowth: number;
  /** Milestone Token stage factor. */
  factor: number;
  bot: string;
  license: number;
}

export const STAGES: readonly StageDef[] = [
  { name: 'Code', base: 10, inputs: {}, speedBase: 4, speedGrowth: 1.18, factor: 1, bot: 'Byte', license: 40 },
  { name: 'Commit', base: 30, inputs: { LOC: 1 }, speedBase: 24, speedGrowth: 1.18, factor: 2, bot: 'Pip', license: 100 },
  { name: 'Push', base: 120, inputs: { LOC: 2, Commits: 1 }, speedBase: 5, speedGrowth: 1.19, factor: 3, bot: 'Nova', license: 220 },
  { name: 'Build', base: 480, inputs: { Commits: 2, Pushes: 1 }, speedBase: 4, speedGrowth: 1.19, factor: 4, bot: 'Juno', license: 450 },
  { name: 'Debug', base: 1800, inputs: { Pushes: 2, Builds: 1 }, speedBase: 3, speedGrowth: 1.22, factor: 6, bot: 'Rex', license: 900 },
  { name: 'Release', base: 7200, inputs: { Builds: 2, Debugs: 1 }, speedBase: 1, speedGrowth: 1.14, factor: 8, bot: 'Zed', license: 1800 },
];

/** Speed upgrade of stage i is paid with the previous stage's currency (Write Code pays LOC). */
export const speedPayIndex = (i: number): number => Math.max(0, i - 1);

export const SPEED_LEVEL_CAP = 400;
export const SPEED_PER_LEVEL = 1.1;
export const BASE_YIELD = 2;
export const MILESTONE_EVERY = 25;
export const PULSE_BELOW = 0.25;

export const BOT_OUT_BASE = [25, 80, 250, 800, 2500, 8000];
export const BOT_OUT_GROWTH = 1.22;
export const BOT_OUT_MAX = 50;
export const BOT_EFF_BASE = [0, 100, 300, 1000, 3000, 10000];
export const BOT_EFF_GROWTH = 1.25;
export const BOT_EFF_MAX = 20;
export const BOT_SPEED_BASE = 25;
export const BOT_SPEED_GROWTH = 1.22;
export const BOT_SPEED_MAX = 50;
export const INPUT_FLOOR = 0.4;

export const APP_SLOTS = 12;
export const NEW_APP_RECIPES: readonly Recipe[] = [
  { LOC: 20, Commits: 4 },
  { Commits: 20, Pushes: 6 },
  { Pushes: 22, Builds: 5 },
  { Builds: 120, Debugs: 30 },
  { Builds: 400, Debugs: 120, Releases: 20 },
  { Debugs: 400, Releases: 80 },
  { Debugs: 1280, Releases: 320 },
  { Debugs: 3600, Releases: 1050 },
  { Releases: 1800 },
  { Releases: 48000 },
  { Releases: 160000 },
  { Releases: 300000 },
];
/** Original (unscaled) new-app recipes, the base for edition recipes. */
export const EDITION_BASE_RECIPES: readonly Recipe[] = [
  { LOC: 20, Commits: 4 },
  { Commits: 20, Pushes: 6 },
  { Pushes: 22, Builds: 5 },
  { Builds: 12, Debugs: 3 },
  { Builds: 20, Debugs: 6, Releases: 1 },
  { Debugs: 10, Releases: 2 },
  { Debugs: 16, Releases: 4 },
  { Debugs: 24, Releases: 7 },
  { Releases: 6 },
  { Releases: 12 },
  { Releases: 32 },
  { Releases: 50 },
];
export const EDITION_MULT = [3, 9, 27];
export const EDITION_MIN: readonly Recipe[] = [
  { Pushes: 20, Builds: 5 },
  { Builds: 30, Debugs: 6, Releases: 2 },
  { Debugs: 40, Releases: 20 },
];
export const EDITION_SCALE = 10;

export const TOKEN_RATE = [30, 75, 180, 450];
export const DAILY_CAP_HOURS = 24;
export const COLLECT_ALL_COST = 6000;
export const BOOST_MS = 15 * 60_000;
/** Boost bugs spawn about twice a day: every 8–16 hours. */
export const BOOST_BUG_MIN_MS = 8 * 3_600_000;
export const BOOST_BUG_SPAN_MS = 8 * 3_600_000;
/** The daily Star bug appears at a random point in the first 60 minutes of that day's active play. */
export const STAR_BUG_WINDOW_MS = 60 * 60_000;

export const OFFER_MIN_APPS = 10;
export const OFFER_BASE = 10;
export const OFFER_EXPIRE_MS = 6 * 3_600_000;
export const DAILY_BONUS_BASE = 60;
export const DAILY_BONUS_PER_STEP = 10;

export const OFFLINE_BASE_H = 12;
export const OFFLINE_PER_LEVEL_H = 3;

export type PerkKey = 'speed' | 'output' | 'offline' | 'autoCollect' | 'offer';
export const PERKS: readonly { key: PerkKey; name: string; detail: string; costs: readonly number[] }[] = [
  { key: 'speed', name: 'Stage Speed', detail: 'All stage speed +600%/lv', costs: [80, 140, 230, 360, 560, 860, 1300, 2000, 3000, 4500] },
  { key: 'output', name: 'Stage Output', detail: 'All stage output +50%/lv', costs: [20, 50, 110, 220, 420, 800, 1500, 2800, 5200, 9500] },
  { key: 'offline', name: 'Offline Cap', detail: 'Offline cap +3h/lv', costs: [10, 25, 60, 140] },
  { key: 'autoCollect', name: 'Auto-Collect', detail: 'Unlocks the Auto-Collect toggle', costs: [150] },
  { key: 'offer', name: 'Offer Star Multiplier', detail: 'Buyout offers +25%/lv', costs: [1, 2, 5, 10, 20, 40, 80, 150, 250, 400] },
];

export const BUGS_PER_APP = 3;
export const TOKEN_BUG_CAP = 10;
export const TOKEN_BUG_INTERVAL_MS = 2.4 * 3600_000;
export const TOKEN_BUG_REWARD = [2, 5, 12, 30] as const;

/** Buyout offer multiplier for Offer Star Multiplier levels 0–10. */
export const OFFER_MULTIPLIERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12] as const;

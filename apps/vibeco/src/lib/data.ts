/**
 * The save: an encoded, checksummed blob kept in the `fields` record of `vibeco_data`, and the same
 * blob in a backup file. Loading rebuilds the state from known fields only.
 */
import { parseBuyMult } from './bulk.ts';
import { emptyBars, fullBars, v2StageCaps, type Bars } from './cascade.ts';
import { BOT_NAMES, BUGS_PER_APP, QOL, GENRE_IDS, HW_DEFS, HW_KEYS, PERMS, SHARE_BUG_CAP, SKILLS, SKILL_MAX, STAGE_BAR_MAX, STAGES, stageMaxLevel, TAP_SHARE_MAX, TAP_SHARE_MIN, TOOL_MAX, AGENTS_MAX, type Genre, type SkillId } from './config.ts';
import { bucketCycles, ciCount, dayKey, seatCount, appSlots } from './economy.ts';
import { newGame } from './state.ts';
import { grantTutorialSlot } from './tutorial.ts';
import type { App, Emblem, GameState } from './types.ts';

export const DATA_STORE = 'fields';
export const DATA_VERSION = 1;
export interface SaveData {
  save: string;
}

const HEADER = 'VC1';

function checksum(text: string): string {
  // FNV-1a. Catches corruption and casual hand edits; it is not security.
  let h = 0x811c9dc5;
  const salted = 'vibeco:' + text;
  for (let i = 0; i < salted.length; i++) {
    h ^= salted.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function encodeSave(state: GameState): string {
  let binary = '';
  // Chat and the Terminal log are only what's on screen, so they aren't saved.
  const saved: Partial<GameState> = { ...state };
  delete saved.chat;
  delete saved.log;
  for (const byte of new TextEncoder().encode(JSON.stringify({ ...saved, pipeline: 5 }))) binary += String.fromCharCode(byte);
  const body = btoa(binary);
  return `${HEADER}.${body}.${checksum(body)}`;
}

export function decodeSave(blob: unknown): GameState | null {
  if (typeof blob !== 'string') return null;
  const [header, body, sum, extra] = blob.split('.');
  if (header !== HEADER || !body || !sum || extra !== undefined || checksum(body) !== sum) return null;
  try {
    const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
    return sanitizeState(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}

export function sanitizeData(raw: unknown): GameState | null {
  return raw && typeof raw === 'object' ? decodeSave((raw as Record<string, unknown>).save) : null;
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown, fallback = 0, min = 0, max = 1e15): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;
const int = (v: unknown, fallback = 0, min = 0, max = 1e15): number => Math.floor(num(v, fallback, min, max));
const str = (v: unknown, max: number, fallback = ''): string => (typeof v === 'string' ? v.slice(0, max) : fallback);
const bool = (v: unknown, fallback = false): boolean => (typeof v === 'boolean' ? v : fallback);

const emblem = (v: unknown): Emblem => {
  const e = obj(v);
  return { shape: int(e.shape, 0, 0, 4), frame: int(e.frame, 0, 0, 2), glyph: int(e.glyph, 0, 0, 9), color: int(e.color, 0, 0, 11), back: int(e.back, 9, 0, 11) };
};

/* Version 1 saves kept one work number per build and sold per-stage automation. */
const V1_STAGE_WORK = 63;
const V1_AUTOMATION_COST = [0, 40, 150, 400, 900, 2000, 4500, 10000];

/** The 0.3.0–0.3.2 odometer pipeline: caps and scale tables, kept only to migrate those saves. */
const ODOMETER_STAGES = [
  { cap: 3, weight: 0 },
  { cap: 2, weight: 0.12 },
  { cap: 2, weight: 0.16 },
  { cap: 2, weight: 0.2 },
  { cap: 2, weight: 0.24 },
  { cap: 2, weight: 0.28 },
  { cap: 2, weight: 0.32 },
  { cap: 2, weight: 0.36 },
] as const;
const ODOMETER_EDITION_SCALE = [40, 200, 800];
const ODOMETER_NEW_APP_SCALE = [1, 8, 24, 60, 120, 220, 360, 540, 760, 1000, 1300, 1700];
const odometerCaps = (scale: number): number[] =>
  ODOMETER_STAGES.map((s, i) => (i === 0 ? s.cap : Math.max(s.cap, Math.round(s.cap * scale ** s.weight))));

/** How far an odometer build is, 0 to 1, by the work still needed (the old `overall`). */
function odometerFraction(bars: unknown, scale: number): number {
  const caps = odometerCaps(scale);
  const last = caps.length - 1;
  const saved = list(bars).map((v, i) => num(v, 0, 0, caps[i] ?? 0));
  const at = (i: number): number => saved[i] ?? 0;
  if (at(last) >= caps[last]! - 1e-7) return 1;
  const left = (b: readonly number[]): number => {
    let need = caps[last]! - (b[last] ?? 0);
    for (let i = last; i > 0; i--) {
      const wraps = Math.ceil(need - 1e-7);
      need = wraps * caps[i - 1]! - (b[i - 1] ?? 0);
    }
    return Math.max(0, need);
  };
  const total = left(caps.map(() => 0));
  return total > 0 ? Math.max(0, Math.min(1, 1 - left(caps.map((_, i) => at(i))) / total)) : 1;
}

/** The 0.3.3 decoupled parallel pipeline (pipeline: 4), kept only to migrate those saves. */
const V4_STAGE_WEIGHTS = [1, 1, 1, 1.25, 1.25, 1.5, 1.75, 1.5] as const;
const V4_NEW_APP_WORK = 200;
const V4_EDITION_WORK = [290_000, 450_000, 600_000] as const;

function v4Fraction(bars: unknown, work: number): number {
  if (work <= 0) return 1;
  const caps = V4_STAGE_WEIGHTS.map((w) => Math.max(1, Math.round(work * w)));
  const saved = list(bars);
  let done = 0;
  let total = 0;
  for (let i = 0; i < caps.length; i++) {
    const cap = caps[i]!;
    total += cap;
    done += num(saved[i], 0, 0, cap);
  }
  return total > 0 ? Math.max(0, Math.min(1, done / total)) : 1;
}

function fractionToBuild(fraction: number, totalCycles: number): { bars: Bars; cycles: number } {
  if (totalCycles <= 0) return { bars: emptyBars(), cycles: 0 };
  const clamped = Math.max(0, Math.min(1, fraction));
  if (clamped >= 1 - 1e-7) return { bars: fullBars(), cycles: totalCycles };
  const exact = clamped * totalCycles;
  const cycles = Math.floor(exact);
  const rem = exact - cycles;
  return { bars: STAGES.map(() => rem * STAGE_BAR_MAX), cycles };
}

/** Reads a v5 build directly, or migrates any earlier save (v1, v2, pipeline 3, pipeline 4) without losing progress. */
function readBuild(
  bars: unknown,
  savedCycles: unknown,
  oldWork: unknown,
  totalCycles: number,
  pipeline: number,
  v1Scale: number,
  v4Work: number,
): { bars: Bars; cycles: number } {
  if (totalCycles <= 0) return { bars: emptyBars(), cycles: 0 };
  if (pipeline === 5 && Array.isArray(bars)) {
    const cycles = int(savedCycles, 0, 0, totalCycles);
    if (cycles >= totalCycles) return { bars: fullBars(), cycles: totalCycles };
    return { bars: STAGES.map((_, i) => num(bars[i], 0, 0, STAGE_BAR_MAX)), cycles };
  }
  if (pipeline === 4 && Array.isArray(bars)) {
    return fractionToBuild(v4Fraction(bars, v4Work), totalCycles);
  }
  if (pipeline === 3 && Array.isArray(bars)) {
    const fraction = v1Scale > 0 ? odometerFraction(bars, v1Scale) : 1;
    return fractionToBuild(fraction, totalCycles);
  }
  if (Array.isArray(bars)) {
    // A 0.2.0 save: average each bar's fraction of its old cap.
    const old = v2StageCaps(v1Scale);
    let sum = 0;
    for (let i = 0; i < old.length; i++) sum += num(bars[i], 0, 0, old[i]!) / old[i]!;
    return fractionToBuild(sum / old.length, totalCycles);
  }
  const fraction = v1Scale > 0 ? Math.min(1, num(oldWork) / (V1_STAGE_WORK * v1Scale)) : 1;
  return fractionToBuild(fraction, totalCycles);
}

/** Rebuilds a state from untrusted input, clamping every value to what the game allows. */
export function sanitizeState(raw: unknown): GameState | null {
  const r = obj(raw);
  if (typeof r.createdAt !== 'number' || typeof r.lastSeen !== 'number') return null;
  const s = newGame(num(r.createdAt));
  s.lastSeen = num(r.lastSeen);
  s.maxSeen = Math.max(s.lastSeen, num(r.maxSeen));

  const p = obj(r.prestige);
  const perms = obj(p.perms);
  for (const def of PERMS) s.prestige.perms[def.key] = int(perms[def.key], 0, 0, def.costs.length);
  s.prestige.lifetime = int(p.lifetime);
  s.prestige.stars = int(p.stars, 0, 0, s.prestige.lifetime);
  s.prestige.round = int(p.round, 0, 0, 1000);
  s.prestige.offer = typeof p.offer === 'number' ? int(p.offer, 1, 1) : null;
  s.prestige.declined = bool(p.declined);
  s.prestige.requestAt = typeof p.requestAt === 'number' ? num(p.requestAt) : null;

  const hw = obj(r.hw);
  for (const key of HW_KEYS) s.hw[key] = int(hw[key], 0, 0, HW_DEFS[key].max);
  // Saves from before Embeds was split out of Ratings keep that level on both rows.
  if (!('embeds' in hw)) s.hw.embeds = s.hw.stars;

  const studio = r.studio ? obj(r.studio) : null;
  s.studio = studio ? { name: str(studio.name, 28, 'Studio'), emblem: emblem(studio.emblem), tagline: str(studio.tagline, 80) } : null;
  s.tutorial = int(r.tutorial, -1, -1, 9);
  s.clicks = num(r.clicks);
  s.shares = num(r.shares);
  s.tokens = num(r.tokens, 0, 0, 1e7);
  // Saves from before the Daily Usage Reset start counting from the day they were last played.
  s.tokenDay = typeof r.tokenDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.tokenDay) ? r.tokenDay : dayKey(s.lastSeen);
  s.tokenPause = bool(r.tokenPause) || s.tokens < 1;
  // The Terminal log isn't saved; older saves that carry one start with an empty log.
  s.log = [];
  s.runClicks = num(r.runClicks);
  s.runShares = num(r.runShares);
  s.tapCount = int(r.tapCount);
  s.nextTapShare = int(r.nextTapShare, 12, TAP_SHARE_MIN, TAP_SHARE_MAX);

  // Saves that finished the tutorial with only 1 App Slot get the free second slot. Never takes a slot away.
  grantTutorialSlot(s);

  const ids = new Set<string>();
  s.apps = list(r.apps)
    .slice(0, appSlots(s))
    .flatMap((v): App[] => {
      const a = obj(v);
      const id = str(a.id, 12);
      const genre = a.genre as Genre;
      if (!/^app\d+$/.test(id) || ids.has(id) || !GENRE_IDS.includes(genre)) return [];
      ids.add(id);
      return [
        {
          id,
          name: str(a.name, 18, 'Untitled'),
          genre,
          style: a.style === 1 ? 1 : 0,
          accent: int(a.accent, 0, 0, 11),
          emblem: emblem(a.emblem),
          edition: int(a.edition, 0, 0, 3),
          bars: emptyBars(),
          cycles: 0,
          hype: num(a.hype, 0, 0, 1),
          boostUntil: num(a.boostUntil),
          freeBoost: bool(a.freeBoost),
          bugsFound: [...new Set(list(a.bugsFound).map((b) => int(b, 0, 0, BUGS_PER_APP - 1)))],
          shareBugs: int(a.shareBugs, 0, 0, SHARE_BUG_CAP),
          nextShareBugAt: num(a.nextShareBugAt),
        },
      ];
    });
  // 0.3.4 cycles saves carry pipeline: 5; 0.3.3 carry 4; 0.3.0–0.3.2 carry 3; older used 0.2.0 caps or v1 work.
  const pipeline = typeof r.pipeline === 'number' ? r.pipeline : 0;
  s.savedBoosts = int(r.savedBoosts, 0, 0, s.apps.length);
  const bugApp = str(r.boostBugAppId, 12);
  s.boostBugAppId = ids.has(bugApp) && s.savedBoosts < s.apps.length ? bugApp : null;
  s.nextBoostBugAt = num(r.nextBoostBugAt);
  for (const app of s.apps) {
    const saved = obj(list(r.apps).find((v) => obj(v).id === app.id));
    const b = readBuild(
      saved.bars,
      saved.cycles,
      saved.work,
      bucketCycles(s, app.id),
      pipeline,
      ODOMETER_EDITION_SCALE[app.edition] ?? 0,
      V4_EDITION_WORK[app.edition] ?? 0,
    );
    app.bars = b.bars;
    app.cycles = b.cycles;
  }
  s.nextAppId = Math.max(int(r.nextAppId, 1, 1), ...s.apps.map((a) => Number(a.id.slice(3)) + 1));
  const nb = readBuild(
    r.newBars,
    r.newCycles,
    r.newWork,
    bucketCycles(s, 'new'),
    pipeline,
    ODOMETER_NEW_APP_SCALE[Math.min(s.apps.length, ODOMETER_NEW_APP_SCALE.length - 1)]!,
    V4_NEW_APP_WORK,
  );
  s.newBars = nb.bars;
  s.newCycles = nb.cycles;

  s.cis = Array.from({ length: ciCount(s) }, (_, i) => {
    const target = str(obj(list(r.cis)[i]).target, 12, 'new');
    return { target: ids.has(target) ? target : 'new' };
  });
  s.bots = list(r.bots)
    .slice(0, s.apps.length > 0 ? seatCount(s) : 0)
    .map((v, i) => {
      const b = obj(v);
      const skill = SKILLS.find((k) => k.id === b.skill)?.id ?? (null as SkillId | null);
      const lastReply = str(b.lastReply, 120);
      return {
        name: BOT_NAMES[i]!,
        tier: int(b.tier, 0, 0, 3),
        ci: typeof b.ci === 'number' && b.ci >= 0 && b.ci < ciCount(s) ? Math.floor(b.ci) : null,
        skill,
        skillLevel: skill ? int(b.skillLevel, 1, 1, SKILL_MAX) : 0,
        retrainUntil: num(b.retrainUntil),
        ...(b.phase === 0 || b.phase === 1 || b.phase === 2 ? { phase: b.phase as 0 | 1 | 2, phaseLeft: Math.max(0, num(b.phaseLeft)) } : {}),
        ...(lastReply ? { lastReply } : {}),
      };
    });
  // Older saves and backups may carry chat; it is ignored.
  s.chat = [];
  s.unread = int(r.unread, 0, 0, 99);
  s.lastAlertAt = num(r.lastAlertAt);
  s.stageLevels = STAGES.map((_, i) => int(list(r.stageLevels)[i], 0, 0, stageMaxLevel(i)));
  // Automation is gone: give back the Clicks spent on it, and end the tutorial step that asked for it.
  if (typeof r.automation === 'number') {
    const owned = int(r.automation, 1, 1, STAGES.length);
    s.clicks += V1_AUTOMATION_COST.slice(1, owned).reduce((sum, cost) => sum + cost, 0);
    if (owned > 1 && s.tutorial >= 7) s.tutorial = -1;
  }
  const tools = obj(r.tools);
  s.tools = { lint: int(tools.lint, 0, 0, TOOL_MAX), diff: int(tools.diff, 0, 0, TOOL_MAX), buildCache: int(tools.buildCache, 0, 0, TOOL_MAX), canary: int(tools.canary, 0, 0, TOOL_MAX) };
  s.autoCashUnlocked = bool(r.autoCashUnlocked);
  s.autoCashOn = s.autoCashUnlocked && bool(r.autoCashOn);
  const qol = obj(r.qol);
  for (const q of QOL) s.qol[q.key] = bool(qol[q.key]);
  s.autoUpdateOn = bool(r.autoUpdateOn, true);
  s.autoRetargetOn = bool(r.autoRetargetOn, true);
  s.spikeSniperOn = bool(r.spikeSniperOn, true);
  s.agents = int(r.agents, 0, 0, AGENTS_MAX);

  const ex = obj(r.exchange);
  s.exchange = { day: str(ex.day, 10), count: int(ex.count, 0, 0, 500) };
  const m = obj(r.market);
  // Saves from before equal genres carry random-walk demand (0.75 to 1.5); everyone starts back at 1.
  for (const g of GENRE_IDS) s.market.demand[g] = 1;
  s.market.moves = list(m.moves).slice(0, 2).flatMap((v) => {
    const mv = obj(v);
    const genre = mv.genre as Genre;
    const factor = num(mv.factor, 1, 0.8, 1.2);
    const until = num(mv.until);
    return GENRE_IDS.includes(genre) && until > 0 ? [{ genre, factor, until }] : [];
  });
  const viral = obj(m.viral);
  const viralGenre = viral.genre as Genre;
  s.market.viral = {
    day: str(viral.day, 10),
    genre: GENRE_IDS.includes(viralGenre) ? viralGenre : 'tool',
    start: num(viral.start),
    end: num(viral.end),
  };
  s.market.nextShift = num(m.nextShift);
  s.market.blipAt = num(m.blipAt);
  s.market.blipUntil = num(m.blipUntil);
  s.market.blipValue = num(m.blipValue, 1, 1, 1.5);
  const c = obj(r.checkin);
  s.checkin = { day: str(c.day, 10), streak: int(c.streak, 0, 0, 7) };
  const u = obj(r.unlocks);
  s.unlocks = {
    maxTier: int(u.maxTier, 0, 0, 3),
    maxEdition: int(u.maxEdition, 0, 0, 3),
    maxApps: int(u.maxApps, 0, 0, 12),
    botsHired: int(u.botsHired, 0, 0, 8),
    crt: str(u.crt, 12, 'green'),
    bg: str(u.bg, 12, 'default'),
    skin: int(u.skin, -1, -1, 3),
    eggs: [...new Set(list(u.eggs).map((e) => str(e, 20)).filter(Boolean))].slice(0, 40),
  };
  const set = obj(r.settings);
  s.settings = { sfx: bool(set.sfx, true), music: bool(set.music), buyMult: parseBuyMult(set.buyMult, bool(set.buyTen)) };
  // Older saves can have the tutorial ended above.
  grantTutorialSlot(s);
  return s;
}

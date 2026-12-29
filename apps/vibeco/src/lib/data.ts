/**
 * The save: an encoded, checksummed blob kept in the `fields` record of `vibeco_data`, and the same
 * blob in a backup file. Loading rebuilds the state from known fields only. 2.0 saves start fresh.
 */
import { parseBuyMult } from './bulk.ts';
import { EGG_IDS } from './eggs.ts';
import { newGame } from './state.ts';
import type { App, Emblem, GameState } from './types.ts';
import { APP_COLORS, refreshCosmeticUnlocks } from './unlocks.ts';
import { BUGS_PER_APP, TOKEN_BUG_CAP, GENRE_IDS, type Genre } from './config.ts';

export const DATA_STORE = 'fields';
export const DATA_VERSION = 2;
export const SLOT_COUNT = 3;
export interface SaveData {
  save: string;
}

const HEADER = 'VC2';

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
  // Chat and the terminal log are only what's on screen, so they aren't saved.
  const saved: Partial<GameState> = { ...state };
  delete saved.chat;
  for (const byte of new TextEncoder().encode(JSON.stringify(saved))) binary += String.fromCharCode(byte);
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
const num = (v: unknown, fallback = 0, min = 0, max = 1e18): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;
const int = (v: unknown, fallback = 0, min = 0, max = 1e15): number => Math.floor(num(v, fallback, min, max));
const str = (v: unknown, max: number, fallback = ''): string => (typeof v === 'string' ? v.slice(0, max) : fallback);
const bool = (v: unknown, fallback = false): boolean => (typeof v === 'boolean' ? v : fallback);
const ids = (v: unknown): string[] => [...new Set(list(v).filter((x): x is string => typeof x === 'string' && (EGG_IDS as readonly string[]).includes(x)))];
const strings = (v: unknown): string[] => [...new Set(list(v).filter((x): x is string => typeof x === 'string').map((x) => x.slice(0, 32)))];

const emblem = (v: unknown): Emblem => {
  const e = obj(v);
  return { shape: int(e.shape, 0, 0, 4), frame: int(e.frame, 0, 0, 2), glyph: int(e.glyph, 0, 0, 9), color: int(e.color, 0, 0, 11), back: int(e.back, 9, 0, 11) };
};

function app(v: unknown, fallbackId: string): App {
  const a = obj(v);
  const genre = GENRE_IDS.includes(a.genre as Genre) ? (a.genre as Genre) : 'tool';
  return {
    id: str(a.id, 24, fallbackId) || fallbackId,
    name: str(a.name, 18, 'Untitled') || 'Untitled',
    genre,
    style: a.style === 1 ? 1 : 0,
    accent: int(a.accent, 0, 0, 11),
    emblem: emblem(a.emblem),
    colorTheme: (APP_COLORS as readonly string[]).includes(String(a.colorTheme)) ? String(a.colorTheme) : '',
    edition: int(a.edition, 0, 0, 3),
    pending: num(a.pending),
    boostUntil: num(a.boostUntil),
    boostBug: bool(a.boostBug),
    starBug: bool(a.starBug),
    bugsFound: [...new Set(list(a.bugsFound).map((b) => int(b, 0, 0, BUGS_PER_APP - 1)))],
    freeBoost: bool(a.freeBoost),
    tokenBugs: int(a.tokenBugs, 0, 0, TOKEN_BUG_CAP),
    nextTokenBugAt: num(a.nextTokenBugAt),
  };
}

export function sanitizeState(raw: unknown): GameState {
  const r = obj(raw);
  const now = Date.now();
  const s = newGame(now);
  s.createdAt = num(r.createdAt, now);
  s.lastSeen = num(r.lastSeen, now);
  if (r.studio && typeof r.studio === 'object') {
    const st = obj(r.studio);
    s.studio = { name: str(st.name, 28, 'Studio') || 'Studio', emblem: emblem(st.emblem), tagline: str(st.tagline, 80) };
  }
  s.tutorial = int(r.tutorial, 0, -1, 4);
  s.cur = Array.from({ length: 6 }, (_, i) => num(list(r.cur)[i]));
  s.speed = Array.from({ length: 6 }, (_, i) => int(list(r.speed)[i], 0, 0, 400));
  s.stages = Array.from({ length: 6 }, (_, i) => {
    const st = obj(list(r.stages)[i]);
    return { running: bool(st.running), progress: num(st.progress, 0, 0, 1), on: bool(st.on) };
  });
  s.bots = Array.from({ length: 6 }, (_, i) => {
    const b = obj(list(r.bots)[i]);
    const lastReply = str(b.lastReply, 120);
    return { licensed: bool(b.licensed), out: int(b.out, 0, 0, 50), eff: int(b.eff, 0, 0, 20), speed: int(b.speed, 0, 0, 50), kudosDay: str(b.kudosDay, 10), ...(lastReply ? { lastReply } : {}) };
  });
  s.tokens = num(r.tokens);
  s.apps = list(r.apps).slice(0, 12).map((a, i) => app(a, 'app' + (i + 1)));
  // Apps saved before app colors existed get colors from the unassigned pool, in order.
  for (const a of s.apps) {
    if (a.colorTheme) continue;
    const held = new Set(s.apps.map((x) => x.colorTheme));
    a.colorTheme = APP_COLORS.find((c) => !held.has(c)) ?? APP_COLORS[s.apps.indexOf(a) % APP_COLORS.length]!;
  }
  s.nextAppId = int(r.nextAppId, s.apps.length + 1, 1);
  s.collectAll = bool(r.collectAll);
  s.autoCollectOn = bool(r.autoCollectOn);
  s.stars = num(r.stars);
  const p = obj(r.perks);
  s.perks = { speed: int(p.speed, 0, 0, 10), output: int(p.output, 0, 0, 10), offline: int(p.offline, 0, 0, 4), autoCollect: bool(p.autoCollect), offer: int(p.offer, 0, 0, 10) };
  const c = obj(r.cosmetics);
  s.cosmetics = {
    owned: strings(c.owned),
    unlocked: strings(c.unlocked),
    crt: str(c.crt, 16, 'green') || 'green',
    visual: ['crt', '0', '1', '2', '3'].includes(String(c.visual)) ? String(c.visual) : 'crt',
    sprite: int(c.sprite, 0, 0, 3),
  };
  const e = obj(r.eggs);
  s.eggs = { found: ids(e.found), claimed: ids(e.claimed).filter((id) => ids(e.found).includes(id)) };
  s.pulsed = Array.from({ length: 6 }, (_, i) => bool(list(r.pulsed)[i]));
  s.starBugCaught = bool(r.starBugCaught);
  s.cosmeticBought = bool(r.cosmeticBought);
  const ib = obj(r.inbox);
  const offer = ib.offer && typeof ib.offer === 'object' ? obj(ib.offer) : null;
  s.inbox = {
    offer: offer ? { stars: int(offer.stars, 0), arrivedAt: num(offer.arrivedAt) } : null,
    bonusDay: str(ib.bonusDay, 10),
    readOfferAt: num(ib.readOfferAt),
    bonusSeenDay: str(ib.bonusSeenDay, 10),
  };
  const of = obj(r.offers);
  s.offers = { day: str(of.day, 10), times: list(of.times).slice(0, 2).map((t) => num(t)), delivered: int(of.delivered, 0, 0, 2) };
  s.starBugDay = str(r.starBugDay, 10);
  s.starBugDelayDay = str(r.starBugDelayDay, 10);
  s.starBugDelayMs = num(r.starBugDelayMs);
  s.starBugPlayMs = num(r.starBugPlayMs);
  s.nextBoostBugAt = num(r.nextBoostBugAt);
  s.savedBoosts = int(r.savedBoosts, 0, 0, s.apps.length);
  s.unread = int(r.unread, 0, 0, 99);
  s.lastChatAt = num(r.lastChatAt);
  s.adCooldownUntil = num(r.adCooldownUntil);
  s.adTappedDay = str(r.adTappedDay, 10);
  const lt = obj(r.lifetime);
  s.lifetime = { deploys: int(lt.deploys), buyouts: int(lt.buyouts), starsEarned: num(lt.starsEarned), playMs: num(lt.playMs) };
  const se = obj(r.settings);
  s.settings = { sfx: bool(se.sfx, true), music: bool(se.music), buyMult: parseBuyMult(se.buyMult) };
  refreshCosmeticUnlocks(s);
  return s;
}

export interface SlotInfo {
  slot: number;
  studio: string | null;
  apps: number;
  stars: number;
  savedAt: number;
}

export const slotKey = (slot: number): string => 'slot' + slot;

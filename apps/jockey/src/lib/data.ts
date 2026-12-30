/**
 * Jockey's saved data and the sanitizer that rebuilds it from known fields, for storage and imports.
 * Pure TypeScript. Saved sites and satellites are one pool shared by Azimuth & Elevation and Link Budget.
 */
export const DATA_VERSION = 2;
export const DB_VERSION = 1;
export const FIELDS_STORE = 'fields';
export const SITES_STORE = 'sites';
export const SATELLITES_STORE = 'satellites';
export const LINKS_STORE = 'links';
export const LIST_STORES = [SITES_STORE, SATELLITES_STORE, LINKS_STORE] as const;

export const NAME_MAX = 60;
export const HISTORY_MAX = 20;
export const SAVED_MAX = 500;
const TEXT_MAX = 200;
const INPUT_KEYS_MAX = 80;

export interface Site {
  id: string;
  name: string;
  /** Optional 3 to 5 letters or digits, unique among sites. '' when unset. */
  code: string;
  lat: number;
  lon: number;
  /** Metres. */
  alt: number;
}

export interface Satellite {
  id: string;
  name: string;
  code: string;
  /** Degrees east. */
  lon: number;
  inclination: number;
}

export interface LinkPreset {
  id: string;
  name: string;
  code: string;
  inputs: Record<string, string>;
}

export interface HistoryEntry {
  expr: string;
  result: string;
}

export interface AppData {
  lastCalc: string;
  degrees: boolean;
  history: HistoryEntry[];
  /** What was last typed in each calculator, by calculator id. */
  inputs: Record<string, Record<string, string>>;
  sites: Site[];
  satellites: Satellite[];
  links: LinkPreset[];
}

export const EMPTY_DATA: AppData = {
  lastCalc: 'standard',
  degrees: true,
  history: [],
  inputs: {},
  sites: [],
  satellites: [],
  links: [],
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const UNSAFE = new Set(['__proto__', 'constructor', 'prototype']);
const text = (v: unknown, max = NAME_MAX): string => (typeof v === 'string' ? v.slice(0, max) : '');
const between = (v: unknown, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null;

/** A typed code as stored: uppercase letters and digits. */
export const cleanCode = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

/** An error for a code that can't be saved, or null. An empty code is fine. */
export function codeError(code: string, id: string | null, others: readonly { id: string; code: string }[]): string | null {
  if (code === '') return null;
  if (code.length < 3) return 'Codes are 3 to 5 letters or digits.';
  return others.some((o) => o.id !== id && o.code === code) ? 'That code is already used.' : null;
}

export function sanitizeInputs(value: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isRecord(value)) return out;
  for (const [key, v] of Object.entries(value).slice(0, INPUT_KEYS_MAX)) {
    if (!UNSAFE.has(key) && /^[a-zA-Z0-9_]{1,40}$/.test(key) && typeof v === 'string') out[key] = v.slice(0, TEXT_MAX);
  }
  return out;
}

function list<T extends { id: string; name: string; code: string }>(value: unknown, read: (r: Record<string, unknown>) => Omit<T, 'id' | 'name' | 'code'> | null): T[] {
  if (!Array.isArray(value)) return [];
  const ids = new Set<string>();
  const codes = new Set<string>();
  const out: T[] = [];
  for (const raw of value) {
    if (out.length >= SAVED_MAX || !isRecord(raw)) continue;
    const id = text(raw.id, 80);
    const name = text(raw.name).trim();
    const rest = read(raw);
    if (!id || ids.has(id) || !name || !rest) continue;
    let code = cleanCode(text(raw.code));
    if (code.length < 3 || codes.has(code)) code = '';
    ids.add(id);
    if (code) codes.add(code);
    out.push({ id, name, code, ...rest } as T);
  }
  return out;
}

/** Rebuilds saved data from known fields only. Null when it isn't an object at all. */
export function sanitizeData(value: unknown): AppData | null {
  if (!isRecord(value)) return null;
  const inputs: AppData['inputs'] = {};
  if (isRecord(value.inputs)) {
    for (const [id, v] of Object.entries(value.inputs).slice(0, 50)) {
      if (!UNSAFE.has(id) && /^[a-z0-9-]{1,40}$/.test(id)) inputs[id] = sanitizeInputs(v);
    }
  }
  const history = (Array.isArray(value.history) ? value.history : [])
    .filter(isRecord)
    .map((h) => ({ expr: text(h.expr, TEXT_MAX), result: text(h.result, 40) }))
    .filter((h) => h.expr && h.result)
    .slice(0, HISTORY_MAX);
  let lastCalc = text(value.lastCalc, 40);
  // Speed Conversion moved into the Unit Converter as its Speed category (DATA_VERSION 2).
  if (inputs.speed) {
    if (!inputs.converter) inputs.converter = { ...inputs.speed, category: 'speed' };
    delete inputs.speed;
  }
  if (lastCalc === 'speed') {
    lastCalc = 'converter';
    inputs.converter = { ...inputs.converter, category: 'speed' };
  }
  return {
    lastCalc: /^[a-z0-9-]+$/.test(lastCalc) ? lastCalc : EMPTY_DATA.lastCalc,
    degrees: value.degrees !== false,
    history,
    inputs,
    sites: list<Site>(value.sites, (r) => {
      const lat = between(r.lat, -90, 90);
      const lon = between(r.lon, -180, 180);
      return lat === null || lon === null ? null : { lat, lon, alt: between(r.alt, -500, 100000) ?? 0 };
    }),
    satellites: list<Satellite>(value.satellites, (r) => {
      const lon = between(r.lon, -180, 180);
      return lon === null ? null : { lon, inclination: between(r.inclination, 0, 30) ?? 0 };
    }),
    links: list<LinkPreset>(value.links, (r) => (isRecord(r.inputs) ? { inputs: sanitizeInputs(r.inputs) } : null)),
  };
}

/** The part of the data kept one record per field. */
export const dataFields = (d: AppData) => ({ lastCalc: d.lastCalc, degrees: d.degrees, history: d.history, inputs: d.inputs });

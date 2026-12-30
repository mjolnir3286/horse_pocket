/** Coordinate input masks and pasted positions. Pure TypeScript. */
import { formatDdm, formatDecimal, formatDms, parseAngle, parseMgrs, toMgrs, type LatLon } from './coords.ts';

export type CoordFormat = 'dd' | 'dms' | 'ddm' | 'mgrs';
export type AngleFormat = Exclude<CoordFormat, 'mgrs'>;

export function coordPattern(format: AngleFormat, isLat: boolean): string {
  const d = isLat ? 'DD' : 'DDD';
  if (format === 'dd') return d + '.DDDDDD°';
  if (format === 'dms') return d + "° MM' SS.S\"";
  return d + "° MM.MMMM'";
}

const degreeDigits = (isLat: boolean) => (isLat ? 2 : 3);

/**
 * How many leading digits are the whole degrees of a DMS or DDM longitude.
 * Two when three digits can't be a valid longitude (starts with 2-9, starts with 19, or over 180);
 * otherwise three, including leading-zero entry such as 077.
 */
function longitudeDegreeDigits(digits: string): number {
  if (!digits) return 3;
  if (digits[0] >= '2' && digits[0] <= '9') return 2;
  if (digits.length >= 2 && digits.startsWith('19')) return 2;
  if (digits.length >= 3 && Number(digits.slice(0, 3)) > 180) return 2;
  return 3;
}

/** Decimal degrees: the user types the decimal point. The degree sign is kept at the end. */
function maskDecimal(input: string, isLat: boolean): string {
  const cleaned = input.replace(/,/g, '.').replace(/[^\d.]/g, '');
  if (!cleaned) return '';
  const dot = cleaned.indexOf('.');
  const maxWhole = degreeDigits(isLat);
  if (dot === -1) {
    const whole = cleaned.slice(0, maxWhole);
    return whole ? whole + '°' : '';
  }
  const whole = cleaned.slice(0, dot).slice(0, maxWhole);
  const frac = cleaned.slice(dot + 1).replace(/\./g, '').slice(0, fractionDigits('dd'));
  return whole + '.' + frac + '°';
}
const fractionDigits = (f: AngleFormat) => (f === 'dd' ? 6 : f === 'dms' ? 2 : 4);

/** Inserts the symbols for digits typed in a latitude or longitude box. Decimal degrees keep the point the user typed. */
export function maskAngle(input: string, format: AngleFormat, isLat: boolean): string {
  if (format === 'dd') return maskDecimal(input, isLat);
  const digits = input.replace(/\D/g, '');
  if (!digits) return '';
  const n = isLat ? 2 : longitudeDegreeDigits(digits);
  const clipped = digits.slice(0, n + (format === 'dms' ? 4 : 2) + fractionDigits(format));
  const d = clipped.slice(0, n);
  if (clipped.length < n) return d;
  const rest = clipped.slice(n);
  const m = rest.slice(0, 2);
  const out = d + '°';
  if (format === 'ddm') {
    if (m.length < 2) return out + (m ? ' ' + m : '');
    const frac = rest.slice(2);
    return out + ' ' + m + (frac ? '.' + frac : '') + "'";
  }
  if (m.length < 2) return out + (m ? ' ' + m : '');
  const head = out + ' ' + m + "'";
  const sec = rest.slice(2, 4);
  if (sec.length < 2) return head + (sec ? ' ' + sec : '');
  const frac = rest.slice(4);
  return head + ' ' + sec + (frac ? '.' + frac : '') + '"';
}

/** Uppercases MGRS and inserts spaces between the zone, the square, and the easting and northing. */
export function maskMgrs(input: string): string {
  const s = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const m = /^(\d{0,2})([A-Z]?)([A-Z]{0,2})(.*)$/.exec(s);
  if (!m) return s;
  const head = m[1] + m[2];
  if (!m[2]) return s;
  if (!m[3]) return head + (m[4] ? ' ' + m[4] : '');
  const out = head + ' ' + m[3];
  const rest = m[4];
  if (!rest) return out;
  // Keep a space the user typed between easting and northing of a shorter reference.
  const manual = /^\s*\d{1,2}[A-Z]\s*[A-Z]{2}\s+(\d+)\s+(\d+)\s*$/i.exec(input);
  if (manual) return out + ' ' + manual[1] + ' ' + manual[2];
  const full = rest.length > 5 ? rest.slice(0, 5) + ' ' + rest.slice(5) : rest;
  return out + ' ' + full;
}

/** The digits of a position, laid out for the mask, without the hemisphere. */
export function maskedPosition(v: number, format: AngleFormat, isLat: boolean): string {
  if (format === 'dd') {
    const a = Math.abs(v).toFixed(6);
    const [d, f] = a.split('.');
    return d + '.' + f + '°';
  }
  const text = format === 'dms' ? formatDms(v, isLat) : formatDdm(v, isLat);
  const parts = text.replace(/[′]/g, "'").replace(/[″]/g, '"').replace(/\s+[NSEW]$/, '');
  return parts.replace(/^\d+/, (d) => d.padStart(degreeDigits(isLat), '0'));
}

export const hemisphere = (v: number, isLat: boolean): string => (isLat ? (v < 0 ? 'S' : 'N') : v < 0 ? 'W' : 'E');

export function positionText(p: LatLon, format: CoordFormat): string | null {
  if (format === 'mgrs') return toMgrs(p.lat, p.lon);
  const f = format === 'dd' ? (v: number, lat: boolean) => formatDecimal(v, lat) : format === 'dms' ? formatDms : formatDdm;
  return f(p.lat, true) + ', ' + f(p.lon, false);
}

/** Which angle format a single latitude or longitude is written in. */
export function detectAngleFormat(text: string): AngleFormat {
  const s = text.trim().replace(/[′’']/g, "'").replace(/[″”“"]/g, '"');
  if (s.includes('"')) return 'dms';
  const groups = s.match(/\d+(?:\.\d+)?/g) ?? [];
  if (groups.length >= 3) return 'dms';
  if (groups.length === 2 || s.includes("'")) return 'ddm';
  return 'dd';
}

export type PastedPosition =
  | { kind: 'pair'; format: CoordFormat; point: LatLon }
  | { kind: 'single'; format: AngleFormat; value: number };

/** Reads a pasted MGRS position, a latitude/longitude pair, or one latitude or longitude. */
export function parsePastedPosition(text: string, isLat: boolean): PastedPosition | null {
  const s = text.trim().replace(/−/g, '-');
  if (!s) return null;
  const mgrs = parseMgrs(s);
  if (mgrs.ok) return { kind: 'pair', format: 'mgrs', point: mgrs.value };

  let pair: [string, string] | null = null;
  const comma = s.split(/\s*[,;]\s*/);
  if (comma.length === 2) pair = [comma[0], comma[1]];
  else {
    const hemi = /^(.*?[NS])\s+(.+)$/i.exec(s);
    if (hemi) pair = [hemi[1], hemi[2]];
    else {
      const simple = /^([+-]?\d+(?:\.\d+)?°?)\s+([+-]?\d+(?:\.\d+)?°?)(?:\s*([EW]))?$/i.exec(s);
      if (simple) pair = [simple[1], simple[2] + (simple[3] ?? '')];
    }
  }
  if (pair) {
    const a = parseAngle(pair[0], true);
    const b = parseAngle(pair[1], false);
    if (!a.ok || !b.ok) return null;
    return { kind: 'pair', format: detectAngleFormat(pair[0]), point: { lat: a.value, lon: b.value } };
  }
  const one = parseAngle(s, isLat);
  return one.ok ? { kind: 'single', format: detectAngleFormat(s), value: one.value } : null;
}

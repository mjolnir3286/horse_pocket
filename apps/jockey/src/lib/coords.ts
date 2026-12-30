/**
 * Positions in decimal degrees, degrees-minutes-seconds, degrees-decimal-minutes and MGRS (WGS84).
 * UTM and MGRS follow the standard Transverse Mercator series. Pure TypeScript.
 */

const A = 6378137;
const F = 1 / 298.257223563;
const E2 = F * (2 - F);
const EP2 = E2 / (1 - E2);
const K0 = 0.9996;
const RAD = Math.PI / 180;

export const MGRS_UNAVAILABLE = "MGRS isn't available outside 80°S to 84°N.";

export interface LatLon {
  lat: number;
  lon: number;
}

const normLon = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;

/** UTM zone number, with the Norway and Svalbard exceptions. */
export function utmZone(lat: number, lon: number): number {
  const l = normLon(lon);
  let zone = Math.floor((l + 180) / 6) + 1;
  if (zone > 60) zone = 60;
  if (lat >= 56 && lat < 64 && l >= 3 && l < 12) zone = 32;
  if (lat >= 72 && lat < 84) {
    if (l >= 0 && l < 9) zone = 31;
    else if (l >= 9 && l < 21) zone = 33;
    else if (l >= 21 && l < 33) zone = 35;
    else if (l >= 33 && l < 42) zone = 37;
  }
  return zone;
}

const centralMeridian = (zone: number) => (zone - 1) * 6 - 180 + 3;

export interface Utm {
  zone: number;
  north: boolean;
  easting: number;
  northing: number;
}

export function toUtm(lat: number, lon: number): Utm {
  const zone = utmZone(lat, lon);
  const phi = lat * RAD;
  const lambda = (normLon(lon) - centralMeridian(zone)) * RAD;
  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const tanPhi = Math.tan(phi);
  const N = A / Math.sqrt(1 - E2 * sinPhi * sinPhi);
  const T = tanPhi * tanPhi;
  const C = EP2 * cosPhi * cosPhi;
  const Aa = cosPhi * lambda;
  const M =
    A *
    ((1 - E2 / 4 - (3 * E2 * E2) / 64 - (5 * E2 ** 3) / 256) * phi -
      ((3 * E2) / 8 + (3 * E2 * E2) / 32 + (45 * E2 ** 3) / 1024) * Math.sin(2 * phi) +
      ((15 * E2 * E2) / 256 + (45 * E2 ** 3) / 1024) * Math.sin(4 * phi) -
      ((35 * E2 ** 3) / 3072) * Math.sin(6 * phi));
  const easting =
    K0 * N * (Aa + ((1 - T + C) * Aa ** 3) / 6 + ((5 - 18 * T + T * T + 72 * C - 58 * EP2) * Aa ** 5) / 120) + 500000;
  let northing =
    K0 *
    (M + N * tanPhi * ((Aa * Aa) / 2 + ((5 - T + 9 * C + 4 * C * C) * Aa ** 4) / 24 + ((61 - 58 * T + T * T + 600 * C - 330 * EP2) * Aa ** 6) / 720));
  if (lat < 0) northing += 10000000;
  return { zone, north: lat >= 0, easting, northing };
}

export function fromUtm(u: Utm): LatLon {
  const x = u.easting - 500000;
  const y = u.north ? u.northing : u.northing - 10000000;
  const M = y / K0;
  const mu = M / (A * (1 - E2 / 4 - (3 * E2 * E2) / 64 - (5 * E2 ** 3) / 256));
  const e1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2));
  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) +
    ((21 * e1 * e1) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) +
    ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) +
    ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu);
  const sin1 = Math.sin(phi1);
  const cos1 = Math.cos(phi1);
  const tan1 = Math.tan(phi1);
  const C1 = EP2 * cos1 * cos1;
  const T1 = tan1 * tan1;
  const N1 = A / Math.sqrt(1 - E2 * sin1 * sin1);
  const R1 = (A * (1 - E2)) / (1 - E2 * sin1 * sin1) ** 1.5;
  const D = x / (N1 * K0);
  const lat =
    phi1 -
    ((N1 * tan1) / R1) *
      ((D * D) / 2 -
        ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * EP2) * D ** 4) / 24 +
        ((61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * EP2 - 3 * C1 * C1) * D ** 6) / 720);
  const lon =
    (D - ((1 + 2 * T1 + C1) * D ** 3) / 6 + ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * EP2 + 24 * T1 * T1) * D ** 5) / 120) / cos1;
  return { lat: lat / RAD, lon: centralMeridian(u.zone) + lon / RAD };
}

const BANDS = 'CDEFGHJKLMNPQRSTUVWX';
const COLS = ['ABCDEFGH', 'JKLMNPQR', 'STUVWXYZ'];
const ROWS = 'ABCDEFGHJKLMNPQRSTUV';

export function latitudeBand(lat: number): string {
  if (lat < -80 || lat >= 84) return '';
  if (lat >= 72) return 'X';
  return BANDS[Math.floor((lat + 80) / 8)];
}

export const mgrsAvailable = (lat: number) => lat >= -80 && lat <= 84;

/** MGRS at 1 m (10 digits), e.g. "18S UJ 23394 07395". Null outside 80°S to 84°N. */
export function toMgrs(lat: number, lon: number): string | null {
  if (!mgrsAvailable(lat)) return null;
  const u = toUtm(lat, lon);
  const band = latitudeBand(lat);
  const col = Math.floor(u.easting / 100000);
  const colLetter = COLS[(u.zone - 1) % 3][col - 1];
  let row = Math.floor(u.northing / 100000) % 20;
  if (u.zone % 2 === 0) row = (row + 5) % 20;
  const rowLetter = ROWS[row];
  const e = Math.floor(u.easting % 100000);
  const n = Math.floor(u.northing % 100000);
  return `${String(u.zone).padStart(2, '0')}${band} ${colLetter}${rowLetter} ${String(e).padStart(5, '0')} ${String(n).padStart(5, '0')}`;
}

export type MgrsResult = { ok: true; value: LatLon } | { ok: false; error: string };

/** Reads MGRS with 2 to 10 digits (1 digit each for easting and northing up to 5). Returns the centre of the square. */
export function parseMgrs(text: string): MgrsResult {
  const s = text.toUpperCase().replace(/\s+/g, '');
  const m = /^(\d{1,2})([C-HJ-NP-X])([A-HJ-NP-Z])([A-HJ-NP-V])(\d*)$/.exec(s);
  if (!m) return { ok: false, error: "That isn't an MGRS position." };
  const zone = Number(m[1]);
  const band = m[2];
  const digits = m[5];
  if (zone < 1 || zone > 60) return { ok: false, error: 'The zone must be 1 to 60.' };
  if (digits.length < 2 || digits.length > 10 || digits.length % 2 !== 0) return { ok: false, error: 'Use 2 to 10 digits, the same count for east and north.' };
  const set = COLS[(zone - 1) % 3];
  const col = set.indexOf(m[3]) + 1;
  if (col < 1) return { ok: false, error: "That square isn't in this zone." };
  let row = ROWS.indexOf(m[4]);
  if (zone % 2 === 0) row = (row - 5 + 20) % 20;
  const half = digits.length / 2;
  const scale = 10 ** (5 - half);
  const easting = col * 100000 + Number(digits.slice(0, half)) * scale + scale / 2;
  const northing = row * 100000 + Number(digits.slice(half)) * scale + scale / 2;
  // Pick the northing cycle (every 2,000 km) whose latitude falls in the band.
  const bandIndex = band === 'X' ? 19 : BANDS.indexOf(band);
  const bandSouth = -80 + bandIndex * 8;
  const bandNorth = band === 'X' ? 84 : bandSouth + 8;
  const southern = band < 'N';
  let best: LatLon | null = null;
  for (let cycle = 0; cycle < 5; cycle++) {
    const n = northing + cycle * 2000000;
    const p = fromUtm({ zone, north: !southern, easting, northing: n });
    if (p.lat >= bandSouth - 0.5 && p.lat <= bandNorth + 0.5) {
      best = p;
      if (p.lat >= bandSouth - 1e-6 && p.lat <= bandNorth + 1e-6) break;
    }
  }
  if (!best) return { ok: false, error: "That square isn't in this latitude band." };
  return { ok: true, value: { lat: best.lat, lon: normLon(best.lon) } };
}

const hemi = (v: number, pos: string, neg: string) => (v < 0 ? neg : pos);

/** "38.897700° N" */
export function formatDecimal(v: number, isLat: boolean, decimals = 6): string {
  return `${Math.abs(v).toFixed(decimals)}° ${isLat ? hemi(v, 'N', 'S') : hemi(v, 'E', 'W')}`;
}

function dmsParts(v: number) {
  let total = Math.abs(v) * 3600;
  total = Math.round(total * 100) / 100;
  const d = Math.floor(total / 3600);
  const m = Math.floor((total - d * 3600) / 60);
  const s = total - d * 3600 - m * 60;
  return { d, m, s };
}

/** "38° 53′ 51.72″ N" */
export function formatDms(v: number, isLat: boolean): string {
  const { d, m, s } = dmsParts(v);
  return `${d}° ${String(m).padStart(2, '0')}′ ${s.toFixed(2).padStart(5, '0')}″ ${isLat ? hemi(v, 'N', 'S') : hemi(v, 'E', 'W')}`;
}

/** "38° 53.8620′ N" */
export function formatDdm(v: number, isLat: boolean): string {
  const total = Math.round(Math.abs(v) * 60 * 10000) / 10000;
  const d = Math.floor(total / 60);
  const m = total - d * 60;
  return `${d}° ${m.toFixed(4).padStart(7, '0')}′ ${isLat ? hemi(v, 'N', 'S') : hemi(v, 'E', 'W')}`;
}

export type CoordParse = { ok: true; value: number } | { ok: false; error: string };

const clean = (t: string) =>
  t
    .replace(/[′’']/g, "'")
    .replace(/[″”“"]/g, '"')
    .replace(/−/g, '-')
    .trim();

/**
 * Reads one latitude or longitude. Accepts a signed decimal, or degrees with N/S/E/W, with optional
 * minutes and seconds: 38.8977, -77.0365, 38 53 51.7 N, 38°53'51.7"N, 38 53.862 N.
 */
export function parseAngle(text: string, isLat: boolean): CoordParse {
  const s = clean(text).toUpperCase();
  if (!s) return { ok: false, error: 'Empty.' };
  const m = /^([+-]?)\s*(\d+(?:\.\d+)?)\s*°?\s*(?:(\d+(?:\.\d+)?)\s*'?\s*(?:(\d+(?:\.\d+)?)\s*"?\s*)?)?([NSEW])?$/.exec(s);
  if (!m) return { ok: false, error: "That isn't a coordinate." };
  const sign = m[1] === '-' ? -1 : 1;
  const d = Number(m[2]);
  const min = m[3] === undefined ? 0 : Number(m[3]);
  const sec = m[4] === undefined ? 0 : Number(m[4]);
  const h = m[5];
  if (min >= 60 || sec >= 60) return { ok: false, error: 'Minutes and seconds must be under 60.' };
  if (h) {
    if (isLat && (h === 'E' || h === 'W')) return { ok: false, error: 'Latitude uses N or S.' };
    if (!isLat && (h === 'N' || h === 'S')) return { ok: false, error: 'Longitude uses E or W.' };
    if (m[1]) return { ok: false, error: 'Use a minus sign or a hemisphere, not both.' };
  }
  let v = d + min / 60 + sec / 3600;
  if (sign < 0 || h === 'S' || h === 'W') v = -v;
  const limit = isLat ? 90 : 180;
  if (v < -limit || v > limit) return { ok: false, error: isLat ? 'Latitude must be from 90°S to 90°N.' : 'Longitude must be from 180°W to 180°E.' };
  return { ok: true, value: v };
}

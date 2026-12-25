/**
 * Look angles to a geostationary or inclined geosynchronous satellite. Pure TypeScript.
 *
 * The ground site is on the WGS84 ellipsoid. The satellite is on a circular orbit of the geosynchronous
 * radius. With inclination it traces its daily figure eight around the entered longitude, and the whole
 * orbit is sampled for the elevation and azimuth swing.
 */
export const EARTH_RADIUS_KM = 6378.137;
export const GEO_RADIUS_KM = 42164.17;
const FLATTENING = 1 / 298.257223563;
const E2 = FLATTENING * (2 - FLATTENING);
const RAD = Math.PI / 180;

export interface LookInput {
  /** Degrees north. */
  lat: number;
  /** Degrees east. */
  lon: number;
  /** Metres above sea level. */
  alt: number;
  /** Satellite longitude, degrees east. */
  satLon: number;
  /** Orbit inclination, degrees. 0 for geostationary. */
  inclination: number;
}

export interface LookAngles {
  /** True azimuth, degrees clockwise from north. */
  azimuth: number;
  elevation: number;
  rangeKm: number;
  /** Linear polarization skew, degrees. Positive is clockwise, seen from behind the dish. */
  skew: number;
  visible: boolean;
  /** Elevation over one day. */
  minElevation: number;
  maxElevation: number;
  /** Azimuth over one day, as the westmost and eastmost ends of the swing. */
  azimuthFrom: number;
  azimuthTo: number;
}

type Vec = [number, number, number];
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const scale = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec): Vec => scale(a, 1 / Math.hypot(...a));

function siteFrame(lat: number, lon: number, altM: number) {
  const phi = lat * RAD;
  const lam = lon * RAD;
  const n = EARTH_RADIUS_KM / Math.sqrt(1 - E2 * Math.sin(phi) ** 2);
  const h = altM / 1000;
  const position: Vec = [
    (n + h) * Math.cos(phi) * Math.cos(lam),
    (n + h) * Math.cos(phi) * Math.sin(lam),
    (n * (1 - E2) + h) * Math.sin(phi),
  ];
  const up: Vec = [Math.cos(phi) * Math.cos(lam), Math.cos(phi) * Math.sin(lam), Math.sin(phi)];
  const east: Vec = [-Math.sin(lam), Math.cos(lam), 0];
  const north: Vec = [-Math.sin(phi) * Math.cos(lam), -Math.sin(phi) * Math.sin(lam), Math.cos(phi)];
  return { position, up, east, north };
}

/** Satellite position in Earth-fixed coordinates at argument of latitude `u` (radians) of its orbit. */
function satellite(satLon: number, inclination: number, u: number): Vec {
  const i = inclination * RAD;
  const lat = Math.asin(Math.sin(i) * Math.sin(u));
  const lon = satLon * RAD + Math.atan2(Math.cos(i) * Math.sin(u), Math.cos(u)) - u;
  return [GEO_RADIUS_KM * Math.cos(lat) * Math.cos(lon), GEO_RADIUS_KM * Math.cos(lat) * Math.sin(lon), GEO_RADIUS_KM * Math.sin(lat)];
}

function look(frame: ReturnType<typeof siteFrame>, sat: Vec) {
  const d = sub(sat, frame.position);
  const range = Math.hypot(...d);
  const azimuth = (Math.atan2(dot(d, frame.east), dot(d, frame.north)) / RAD + 360) % 360;
  const elevation = Math.asin(dot(d, frame.up) / range) / RAD;
  return { azimuth, elevation, range, d };
}

/** Signed angle from a to b in degrees, within ±180. */
const turn = (a: number, b: number) => ((b - a + 540) % 360) - 180;

export function lookAngles(input: LookInput): LookAngles {
  const frame = siteFrame(input.lat, input.lon, input.alt);
  const nominal = look(frame, satellite(input.satLon, 0, 0));

  // Polarization: the satellite's reference is the Earth's axis. Compare it with local vertical, looking along the path.
  const k = unit(nominal.d);
  const flat = (v: Vec): Vec => unit(sub(v, scale(k, dot(v, k))));
  const up = flat(frame.up);
  const axis = flat([0, 0, 1]);
  const right = cross(k, up);
  let skew = Math.atan2(dot(axis, right), dot(axis, up)) / RAD;
  if (!Number.isFinite(skew)) skew = 0;

  let minElevation = nominal.elevation;
  let maxElevation = nominal.elevation;
  let west = 0;
  let east = 0;
  if (input.inclination > 0) {
    for (let step = 0; step < 720; step++) {
      const p = look(frame, satellite(input.satLon, input.inclination, (step * Math.PI) / 360));
      minElevation = Math.min(minElevation, p.elevation);
      maxElevation = Math.max(maxElevation, p.elevation);
      const delta = turn(nominal.azimuth, p.azimuth);
      west = Math.min(west, delta);
      east = Math.max(east, delta);
    }
  }

  return {
    azimuth: nominal.azimuth,
    elevation: nominal.elevation,
    rangeKm: nominal.range,
    skew,
    visible: maxElevation > 0,
    minElevation,
    maxElevation,
    azimuthFrom: (nominal.azimuth + west + 360) % 360,
    azimuthTo: (nominal.azimuth + east + 360) % 360,
  };
}

/** Slant range to the geosynchronous orbit at a given elevation, from a spherical Earth. */
export function geoRangeFromElevation(elevationDeg: number): number {
  const el = elevationDeg * RAD;
  return Math.sqrt(GEO_RADIUS_KM ** 2 - (EARTH_RADIUS_KM * Math.cos(el)) ** 2) - EARTH_RADIUS_KM * Math.sin(el);
}

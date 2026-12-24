import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GEO_RADIUS_KM, EARTH_RADIUS_KM, geoRangeFromElevation, lookAngles } from './geo.ts';
import { atmosphericLoss, dishGain, fspl, linkBudget, zenithAttenuation } from './link.ts';
import { solveLink } from './linkForm.ts';
import { mismatch } from './rf.ts';

const close = (a: number, b: number, tolerance: number) => assert.ok(Math.abs(a - b) <= tolerance, `${a} is not within ${tolerance} of ${b}`);
const RAD = Math.PI / 180;

/** The textbook spherical Earth formulas, to check the WGS84 vector method against. */
function sphere(lat: number, lon: number, satLon: number) {
  const d = (satLon - lon) * RAD;
  const cosPsi = Math.cos(lat * RAD) * Math.cos(d);
  const elevation = Math.atan((cosPsi - EARTH_RADIUS_KM / GEO_RADIUS_KM) / Math.sqrt(1 - cosPsi ** 2)) / RAD;
  const azimuth = (180 - Math.atan2(Math.tan(d), Math.sin(lat * RAD)) / RAD + 360) % 360;
  return { elevation, azimuth };
}

test('a satellite straight overhead', () => {
  const look = lookAngles({ lat: 0, lon: 10, alt: 0, satLon: 10, inclination: 0 });
  close(look.elevation, 90, 1e-6);
  close(look.rangeKm, 35786, 1);
});

test('look angles match the closed form GEO formulas', () => {
  for (const [lat, lon, satLon] of [[38.9, -77, -101], [35.14, -79, -35], [51.5, -0.1, 28.2], [-33.9, 151.2, 160], [21.3, -157.9, -135]]) {
    const look = lookAngles({ lat, lon, alt: 0, satLon, inclination: 0 });
    const expected = sphere(lat, lon, satLon);
    close(look.elevation, expected.elevation, 0.25);
    close(look.azimuth, expected.azimuth, 0.25);
  }
  const south = lookAngles({ lat: 38.9, lon: -77, alt: 0, satLon: -77, inclination: 0 });
  close(south.azimuth, 180, 1e-6);
  close(south.elevation, 44.9, 0.3);
  close(south.skew, 0, 1e-6);
  assert.equal(south.visible, true);
});

test('below the horizon, and polarization skew direction', () => {
  assert.equal(lookAngles({ lat: 40, lon: -75, alt: 0, satLon: 90, inclination: 0 }).visible, false);
  const west = lookAngles({ lat: 38.9, lon: -77, alt: 0, satLon: -110, inclination: 0 });
  const east = lookAngles({ lat: 38.9, lon: -77, alt: 0, satLon: -44, inclination: 0 });
  close(Math.abs(west.skew), Math.atan(Math.sin(33 * RAD) / Math.tan(38.9 * RAD)) / RAD, 0.5);
  close(west.skew, -east.skew, 1e-6);
});

test('an inclined orbit swings the elevation by about the inclination', () => {
  const look = lookAngles({ lat: 38.9, lon: -77, alt: 0, satLon: -77, inclination: 5 });
  close(look.minElevation, sphere(43.9, -77, -77).elevation, 0.3);
  close(look.maxElevation, sphere(33.9, -77, -77).elevation, 0.3);
  assert.ok(look.minElevation < look.elevation && look.elevation < look.maxElevation);
  const fixed = lookAngles({ lat: 38.9, lon: -77, alt: 0, satLon: -77, inclination: 0 });
  assert.equal(fixed.minElevation, fixed.maxElevation);
});

test('free space loss, dish gain and clear air loss against known values', () => {
  close(fspl(14, 36000), 206.49, 0.05);
  close(fspl(4, 36000), 195.6, 0.05);
  close(geoRangeFromElevation(90), 35786, 1);
  close(geoRangeFromElevation(0), 41679, 1);
  close(dishGain(1.2, 14.25, 0.6), 42.85, 0.05);
  close(zenithAttenuation(13), 0.0775, 1e-9);
  close(atmosphericLoss(12, 30), 0.14, 1e-9);
  close(atmosphericLoss(12, 1), atmosphericLoss(12, 5), 1e-12);
});

test('a link budget adds up', () => {
  const r = linkBudget({ ghz: 14, elevation: 90, rangeKm: 36000, txPowerDbw: 10, txGainDbi: 40, otherLossDb: 0, weatherDb: 3, gOverT: 0, rxGainDbi: 30, bandwidthHz: 1e6, dataRateBps: 1e6, requiredDb: 6 });
  close(r.eirpDbw, 50, 1e-9);
  close(r.isotropicDbw, 50 - 206.49 - 0.085 - 3, 0.05);
  close(r.cn0, r.isotropicDbw + 228.599, 1e-9);
  close(r.cn!, r.cn0 - 60, 1e-9);
  close(r.margin!, r.ebn0! - 6, 1e-9);
  assert.equal(r.marginBasis, 'Eb/N0');
  close(r.carrierDbw!, r.isotropicDbw + 30, 1e-9);
});

test('the link form reports what is missing or wrong, and solves when complete', () => {
  const empty = solveLink({});
  assert.ok(!empty.ok && empty.missing);
  const form = { ghz: '14', elevation: '40', power: '20', txMode: 'gain', txGain: '42', rxMode: 'gain', rxGain: '50', tsys: '150', bandwidth: '2', weather: '6', required: '10' };
  const r = solveLink(form);
  assert.ok(r.ok);
  close(r.gOverT, 50 - 10 * Math.log10(150), 1e-9);
  close(r.result.eirpDbw, 10 * Math.log10(20) + 42, 1e-9);
  assert.equal(r.weatherDb, 6);
  assert.equal(r.rangeFromElevation, true);
  assert.equal(r.result.marginBasis, 'C/N');
  const bad = solveLink({ ...form, ghz: '80' });
  assert.ok(!bad.ok && !bad.missing && /Frequency is/.test(bad.error));
  const custom = solveLink({ ...form, weather: 'custom', weatherCustom: '4.5' });
  assert.ok(custom.ok && custom.weatherDb === 4.5);
});

test('VSWR mismatch values', () => {
  const m = mismatch(2);
  close(m.gamma, 1 / 3, 1e-9);
  close(m.returnLossDb, 9.54, 0.01);
  close(m.reflectedPercent, 11.11, 0.01);
  close(m.mismatchLossDb, 0.512, 0.001);
  assert.equal(mismatch(1).returnLossDb, Infinity);
});

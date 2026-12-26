import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JOCKEY_ACHIEVEMENTS } from './achievements.ts';
import { EMPTY_DATA, cleanCode, codeError, dataFields, sanitizeData, type AppData } from './data.ts';
import { CALCULATORS, CATEGORIES, DEFAULT_CALCULATOR } from '../registry/calculators.ts';
import { REFERENCES, REFERENCE_GROUPS } from '../registry/references.ts';
import { findCidrRow } from './cidr.ts';
import { ipv6Compressed, parseIpv4, parseIpv6, parsePrefix4, subnet4 } from './ip.ts';
import { CABLES, HEADERS } from './pinouts.ts';
import { resistance } from './resistor.ts';
import { IEEE_BANDS, ITU_BANDS, NATO_BANDS, bandAt, parsePosition, wavelengthColor } from './spectrum.ts';
import { AWG } from './tables.ts';

const sample: AppData = {
  lastCalc: 'link',
  degrees: false,
  history: [{ expr: '1+1', result: '2' }],
  inputs: { link: { ghz: '14' } },
  sites: [{ id: 's1', name: 'Home', code: 'HOME', lat: 35.1, lon: -79, alt: 80 }],
  satellites: [{ id: 'g1', name: 'WGS 7', code: 'WGS7', lon: -52.5, inclination: 0.05 }],
  links: [{ id: 'l1', name: 'Uplink', code: '', inputs: { ghz: '14' } }],
};

test('saved data survives a backup round trip', () => {
  assert.deepEqual(sanitizeData(JSON.parse(JSON.stringify(sample))), sample);
  assert.deepEqual(sanitizeData({ ...dataFields(sample), sites: sample.sites, satellites: sample.satellites, links: sample.links }), sample);
  assert.deepEqual(sanitizeData({}), EMPTY_DATA);
  assert.equal(sanitizeData('nope'), null);
  assert.equal(sanitizeData([]), null);
});

test('the sanitizer drops bad records, unknown fields and unsafe keys', () => {
  const clean = sanitizeData(
    JSON.parse(
      '{"extra":1,"lastCalc":"<x>","inputs":{"__proto__":{"a":"1"},"area":{"constructor":"x","a":"1","b":2}},' +
        '"sites":[{"id":"a","name":"A","code":"abc","lat":95,"lon":0},{"id":"b","name":"B","code":"abc","lat":1,"lon":2,"junk":true},{"id":"c","name":"C","code":"ABC","lat":1,"lon":2}],' +
        '"satellites":[{"id":"d","name":"","lon":1}]}'
    )
  )!;
  assert.equal(clean.lastCalc, 'standard');
  assert.deepEqual(Object.keys(clean.inputs), ['area']);
  assert.deepEqual(clean.inputs.area, { a: '1' });
  assert.deepEqual(clean.sites, [
    { id: 'b', name: 'B', code: 'ABC', lat: 1, lon: 2, alt: 0 },
    { id: 'c', name: 'C', code: '', lat: 1, lon: 2, alt: 0 },
  ]);
  assert.deepEqual(clean.satellites, []);
});

test('site and satellite codes are 3 to 5 characters and unique', () => {
  assert.equal(cleanCode('ft-bg99'), 'FTBG9');
  assert.equal(codeError('', null, sample.sites), null);
  assert.equal(codeError('AB', null, sample.sites), 'Codes are 3 to 5 letters or digits.');
  assert.equal(codeError('HOME', null, sample.sites), 'That code is already used.');
  assert.equal(codeError('HOME', 's1', sample.sites), null);
});

test('the registry is consistent', () => {
  const ids = CALCULATORS.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.includes(DEFAULT_CALCULATOR));
  assert.equal(EMPTY_DATA.lastCalc, DEFAULT_CALCULATOR);
  assert.equal(CATEGORIES.length, 4);
  const refs = new Set<string>(REFERENCES.map((r) => r.id));
  assert.equal(refs.size, REFERENCES.length);
  for (const c of CALCULATORS) {
    assert.ok(CATEGORIES.some((x) => x.id === c.category), c.id);
    for (const ref of c.refs) assert.ok(refs.has(ref), `${c.id} links to ${ref}`);
    if (c.kind === 'schema') assert.equal(new Set(c.schema.fields.map((f) => f.key)).size, c.schema.fields.length, c.id);
  }
  for (const r of REFERENCES) assert.ok(REFERENCE_GROUPS.some((g) => g.id === r.group), r.id);
});

test('achievement ids are unique and hints are short', () => {
  assert.equal(new Set(JOCKEY_ACHIEVEMENTS.map((a) => a.id)).size, JOCKEY_ACHIEVEMENTS.length);
  for (const a of JOCKEY_ACHIEVEMENTS) assert.ok(!a.hint.startsWith('You') && a.hint.length < 40, a.hint);
});

test('IP parsing and narrow prefixes', () => {
  assert.equal(parsePrefix4('/31'), 31);
  assert.equal(parsePrefix4('255.0.255.0'), null);
  assert.equal(subnet4(parseIpv4('10.0.0.1')!, 31).usable, 2);
  assert.equal(subnet4(parseIpv4('10.0.0.1')!, 32).usable, 1);
  assert.equal(subnet4(parseIpv4('10.0.0.1')!, 0).total, 4294967296);
  assert.equal(ipv6Compressed(parseIpv6('2001:0db8:0000:0000:0001:0000:0000:0001')!), '2001:db8::1:0:0:1');
  assert.equal(ipv6Compressed(parseIpv6('::ffff:192.0.2.1')!), '::ffff:c000:201');
  assert.equal(parseIpv6('1::2::3'), null);
  assert.equal(parseIpv6('12345::'), null);
});

test('the CIDR chart search finds a mask or a host count', () => {
  assert.equal(findCidrRow('255.255.255.192'), 26);
  assert.equal(findCidrRow('/22'), 22);
  assert.equal(findCidrRow('500'), 23);
  assert.equal(findCidrRow('254'), 24);
  assert.equal(findCidrRow('255'), 23);
  assert.equal(findCidrRow('2'), 31);
  assert.equal(findCidrRow('abc'), null);
});

test('spectrum bands, typed positions and visible color', () => {
  const at = (text: string) => {
    const p = parsePosition(text);
    assert.ok(p.ok, text);
    return p.hz;
  };
  const ku = at('14.25 GHz');
  assert.equal(bandAt(IEEE_BANDS, ku)?.name, 'Ku');
  assert.equal(bandAt(ITU_BANDS, ku)?.name, 'SHF');
  assert.equal(bandAt(NATO_BANDS, ku)?.name, 'J');
  assert.ok(Math.abs(at('532 nm') - 5.635e14) < 1e12);
  assert.equal(parsePosition('14').ok, false);
  assert.equal(parsePosition('1 Hz').ok, false);
  assert.match(wavelengthColor(532)!, /^#[0-9a-f]{6}$/);
  assert.equal(wavelengthColor(900), null);
});

test('pinouts, resistor codes and wire gauge', () => {
  const cable = (id: string) => CABLES.find((c) => c.id === id)!;
  assert.deepEqual(cable('crossover').map, [3, 6, 1, 4, 5, 2, 7, 8]);
  assert.deepEqual(cable('rollover').map, [8, 7, 6, 5, 4, 3, 2, 1]);
  // A crossover wire keeps its color from one end to the other.
  cable('crossover').map!.forEach((b, i) => {
    if ([0, 1, 2, 5].includes(i)) assert.equal(cable('crossover').a.wires![i]!.label, cable('crossover').b!.wires![b! - 1]!.label);
  });
  assert.equal(cable('brocade').map, undefined);
  for (const h of HEADERS) {
    const drawn = h.rows.flat().filter((n) => n !== null).sort((a, b) => a! - b!);
    assert.deepEqual(drawn, h.pins.map((p) => p.pin), h.id);
  }
  assert.equal(HEADERS.find((h) => h.id === 'atx')!.pins.length, 24);
  assert.equal(resistance(['Yellow', 'Violet', 'Red', 'Gold']).ohms, 4700);
  assert.equal(resistance(['Brown', 'Black', 'Black', 'Brown', 'Brown']).ohms, 1000);
  const awg = (name: string) => AWG.find((w) => w.name === name)!;
  assert.equal(AWG.length, 34);
  assert.ok(Math.abs(awg('12').mm - 2.053) < 0.001);
  assert.ok(Math.abs(awg('24').ohmPer1000ft - 25.67) < 0.2);
  assert.ok(Math.abs(awg('0000').mm - 11.684) < 0.001);
});

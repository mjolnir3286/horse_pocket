/** IPv4 and IPv6 subnet math. Pure TypeScript. */

export function parseIpv4(text: string): number | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(text.trim());
  if (!m) return null;
  const parts = m.slice(1).map(Number);
  if (parts.some((p) => p > 255)) return null;
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

export const ipv4Text = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');

export const ipv4Binary = (n: number) =>
  [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].map((o) => o.toString(2).padStart(8, '0')).join('.');

export const maskFromPrefix = (prefix: number) => (prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0);

/** "24", "/24" or "255.255.255.0" → 24. Null when it isn't a prefix or a contiguous mask. */
export function parsePrefix4(text: string): number | null {
  const t = text.trim().replace(/^\//, '');
  if (/^\d{1,2}$/.test(t)) return Number(t) <= 32 ? Number(t) : null;
  const mask = parseIpv4(t);
  if (mask === null) return null;
  for (let p = 0; p <= 32; p++) if (maskFromPrefix(p) === mask) return p;
  return null;
}

/** Addresses that can be given to hosts. /31 is a point-to-point pair (RFC 3021), /32 a single host. */
export function usableHosts(prefix: number): number {
  if (prefix >= 32) return 1;
  if (prefix === 31) return 2;
  return 2 ** (32 - prefix) - 2;
}

const inBlock = (n: number, base: string, prefix: number) => (n & maskFromPrefix(prefix)) >>> 0 === parseIpv4(base);

export function ipv4Class(n: number): string {
  const first = n >>> 24;
  return first < 128 ? 'A' : first < 192 ? 'B' : first < 224 ? 'C' : first < 240 ? 'D (multicast)' : 'E (reserved)';
}

export function ipv4Scope(n: number): string {
  if (n === 0xffffffff) return 'Limited broadcast';
  if (inBlock(n, '10.0.0.0', 8) || inBlock(n, '172.16.0.0', 12) || inBlock(n, '192.168.0.0', 16)) return 'Private (RFC 1918)';
  if (inBlock(n, '100.64.0.0', 10)) return 'Carrier-grade NAT (RFC 6598)';
  if (inBlock(n, '127.0.0.0', 8)) return 'Loopback';
  if (inBlock(n, '169.254.0.0', 16)) return 'Link-local';
  if (inBlock(n, '192.0.2.0', 24) || inBlock(n, '198.51.100.0', 24) || inBlock(n, '203.0.113.0', 24)) return 'Documentation';
  if (inBlock(n, '198.18.0.0', 15)) return 'Benchmarking';
  if (inBlock(n, '224.0.0.0', 4)) return 'Multicast';
  if (inBlock(n, '240.0.0.0', 4)) return 'Reserved';
  if (inBlock(n, '0.0.0.0', 8)) return 'This network';
  return 'Public';
}

export interface Subnet4 {
  address: number;
  prefix: number;
  mask: number;
  wildcard: number;
  network: number;
  broadcast: number;
  first: number;
  last: number;
  usable: number;
  total: number;
  addressClass: string;
  scope: string;
}

export function subnet4(address: number, prefix: number): Subnet4 {
  const mask = maskFromPrefix(prefix);
  const wildcard = ~mask >>> 0;
  const network = (address & mask) >>> 0;
  const broadcast = (network | wildcard) >>> 0;
  const narrow = prefix >= 31;
  return {
    address,
    prefix,
    mask,
    wildcard,
    network,
    broadcast,
    first: narrow ? network : network + 1,
    last: narrow ? broadcast : broadcast - 1,
    usable: usableHosts(prefix),
    total: 2 ** (32 - prefix),
    addressClass: ipv4Class(address),
    scope: ipv4Scope(address),
  };
}

export function parseIpv6(text: string): bigint | null {
  let t = text.trim().toLowerCase();
  const zone = t.indexOf('%');
  if (zone >= 0) t = t.slice(0, zone);
  // A trailing IPv4 part, as in ::ffff:192.0.2.1, is two groups.
  const tail = /^(.*:)(\d+\.\d+\.\d+\.\d+)$/.exec(t);
  if (tail) {
    const v4 = parseIpv4(tail[2]);
    if (v4 === null) return null;
    t = tail[1] + (v4 >>> 16).toString(16) + ':' + (v4 & 0xffff).toString(16);
  }
  if (!/^[0-9a-f:]+$/.test(t)) return null;
  const halves = t.split('::');
  if (halves.length > 2) return null;
  const groups = (s: string) => (s === '' ? [] : s.split(':'));
  const head = groups(halves[0]);
  const rest = halves.length === 2 ? groups(halves[1]) : [];
  if ([...head, ...rest].some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null;
  const gap = 8 - head.length - rest.length;
  if (halves.length === 1 ? gap !== 0 : gap < 1) return null;
  const all = [...head, ...Array<string>(halves.length === 2 ? gap : 0).fill('0'), ...rest];
  return all.reduce((n, g) => (n << 16n) | BigInt(parseInt(g, 16)), 0n);
}

const groupsOf = (n: bigint) => Array.from({ length: 8 }, (_, i) => Number((n >> BigInt((7 - i) * 16)) & 0xffffn));

export const ipv6Expanded = (n: bigint) => groupsOf(n).map((g) => g.toString(16).padStart(4, '0')).join(':');

/** RFC 5952 form: lowercase, the longest run of two or more zero groups becomes "::". */
export function ipv6Compressed(n: bigint): string {
  const g = groupsOf(n);
  let best = { at: -1, length: 1 };
  for (let i = 0; i < 8; i++) {
    let j = i;
    while (j < 8 && g[j] === 0) j++;
    if (j - i > best.length) best = { at: i, length: j - i };
  }
  const hex = g.map((x) => x.toString(16));
  if (best.at < 0) return hex.join(':');
  return hex.slice(0, best.at).join(':') + '::' + hex.slice(best.at + best.length).join(':');
}

export function ipv6Scope(n: bigint): string {
  const top = (bits: number) => n >> BigInt(128 - bits);
  if (n === 0n) return 'Unspecified';
  if (n === 1n) return 'Loopback';
  if (top(96) === 0xffffn) return 'IPv4-mapped';
  if (top(10) === 0x3fan) return 'Link-local';
  if (top(7) === 0x7en) return 'Unique local (private)';
  if (top(8) === 0xffn) return 'Multicast';
  if (top(32) === 0x20010db8n) return 'Documentation';
  if (top(3) === 1n) return 'Global unicast';
  return 'Reserved';
}

/** A power of two as text: exact while it's short, then as 2^bits. */
export function powerOfTwo(bits: number): string {
  if (bits <= 40) return (1n << BigInt(bits)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `2^${bits} (about ${(2 ** bits).toExponential(2).replace('e+', 'e')})`;
}

export function subnet6(address: bigint, prefix: number) {
  const hostBits = BigInt(128 - prefix);
  const wildcard = (1n << hostBits) - 1n;
  const network = address & ~wildcard;
  return {
    network,
    last: network | wildcard,
    total: powerOfTwo(128 - prefix),
    subnets64: prefix <= 64 ? powerOfTwo(64 - prefix) : null,
    scope: ipv6Scope(address),
  };
}

import { fmt, num } from '../../lib/format.ts';
import {
  ipv4Binary,
  ipv4Text,
  ipv6Compressed,
  ipv6Expanded,
  parseIpv4,
  parseIpv6,
  parsePrefix4,
  subnet4,
  subnet6,
} from '../../lib/ip.ts';
import type { CalculatorSchema, ComputeResult, FieldValues } from '../types.ts';

/** "10.0.0.5/8" splits into the address and the prefix; the separate box is used when there's no slash. */
function split(address: string, prefix: string): [string, string] {
  const [a, p] = address.trim().split('/');
  return [a.trim(), p !== undefined ? p.trim() : prefix.trim()];
}

function compute(v: FieldValues): ComputeResult {
  const six = v.version === '6';
  const [address, prefixText] = split(six ? v.address6 ?? '' : v.address4 ?? '', six ? v.prefix6 ?? '' : v.prefix4 ?? '');
  if (!address || !prefixText) return null;
  if (six) {
    const ip = parseIpv6(address);
    if (ip === null) return { ok: false, error: "That isn't an IPv6 address." };
    const prefix = num(prefixText.replace(/^\//, ''));
    if (prefix === null || !Number.isInteger(prefix) || prefix < 0 || prefix > 128) return { ok: false, error: 'Prefix is 0 to 128.' };
    const s = subnet6(ip, prefix);
    return {
      ok: true,
      cards: [
        {
          rows: [
            { label: 'Network', value: `${ipv6Compressed(s.network)}/${prefix}`, primary: true, wide: true },
            { label: 'Network, expanded', value: ipv6Expanded(s.network), wide: true },
            { label: 'First address', value: ipv6Compressed(s.network), wide: true },
            { label: 'Last address', value: ipv6Compressed(s.last), wide: true },
            { label: 'Last, expanded', value: ipv6Expanded(s.last), wide: true },
          ],
        },
        {
          rows: [
            { label: 'Total addresses', value: s.total },
            { label: '/64 subnets', value: s.subnets64 ?? 'Smaller than one /64' },
            { label: 'Address type', value: s.scope },
          ],
        },
      ],
    };
  }
  const ip = parseIpv4(address);
  if (ip === null) return { ok: false, error: "That isn't an IPv4 address." };
  const prefix = parsePrefix4(prefixText);
  if (prefix === null) return { ok: false, error: 'Use a prefix like /24 or a mask like 255.255.255.0.' };
  const s = subnet4(ip, prefix);
  return {
    ok: true,
    cards: [
      {
        rows: [
          { label: 'Network', value: `${ipv4Text(s.network)}/${prefix}`, primary: true },
          { label: 'Broadcast', value: prefix >= 31 ? 'None' : ipv4Text(s.broadcast) },
          { label: 'First usable', value: ipv4Text(s.first) },
          { label: 'Last usable', value: ipv4Text(s.last) },
          { label: 'Usable hosts', value: fmt(s.usable, 12) },
          { label: 'Total addresses', value: fmt(s.total, 12) },
        ],
      },
      {
        rows: [
          { label: 'Subnet mask', value: ipv4Text(s.mask) },
          { label: 'Wildcard mask', value: ipv4Text(s.wildcard) },
          { label: 'Class', value: s.addressClass },
          { label: 'Address type', value: s.scope },
        ],
      },
      {
        title: 'Binary',
        rows: [
          { label: 'Address', value: ipv4Binary(s.address), wide: true },
          { label: 'Mask', value: ipv4Binary(s.mask), wide: true },
          { label: 'Network', value: ipv4Binary(s.network), wide: true },
        ],
      },
    ],
  };
}

const is = (version: string) => (v: FieldValues) => v.version === version;

export const subnetSchema: CalculatorSchema = {
  fields: [
    { key: 'version', label: 'Version', type: 'select', default: '4', options: [{ value: '4', label: 'IPv4' }, { value: '6', label: 'IPv6' }] },
    { key: 'address4', label: 'Address', type: 'text', placeholder: '192.168.1.10/24', showIf: is('4') },
    { key: 'prefix4', label: 'Prefix or mask', type: 'text', default: '24', showIf: is('4') },
    { key: 'address6', label: 'Address', type: 'text', placeholder: '2001:db8::1/48', showIf: is('6') },
    { key: 'prefix6', label: 'Prefix', type: 'text', default: '64', showIf: is('6') },
  ],
  compute,
};

/** The CIDR chart's search box. Pure TypeScript. */
import { parsePrefix4, usableHosts } from './ip.ts';

/** "/26", "255.255.255.192", or a host count such as "500" (the smallest subnet that holds it). */
export function findCidrRow(query: string): number | null {
  const t = query.trim().replace(/,/g, '');
  if (!t) return null;
  if (t.startsWith('/') || t.includes('.')) return parsePrefix4(t);
  if (!/^\d+$/.test(t)) return null;
  const hosts = Number(t);
  if (hosts < 1) return null;
  if (hosts === 1) return 32;
  for (let prefix = 31; prefix >= 0; prefix--) if (usableHosts(prefix) >= hosts) return prefix;
  return null;
}

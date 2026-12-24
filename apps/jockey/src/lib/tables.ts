/** Reference tables. Typical values for quick reference; check a datasheet before relying on one. */

/** Standard rectangular waveguide: operating range and TE10 cutoff in GHz, inside size in inches. */
export const WAVEGUIDES: readonly [name: string, from: number, to: number, cutoff: number, a: number, b: number][] = [
  ['WR-284', 2.6, 3.95, 2.078, 2.84, 1.34],
  ['WR-229', 3.3, 4.9, 2.577, 2.29, 1.145],
  ['WR-187', 3.95, 5.85, 3.153, 1.872, 0.872],
  ['WR-159', 4.9, 7.05, 3.711, 1.59, 0.795],
  ['WR-137', 5.85, 8.2, 4.301, 1.372, 0.622],
  ['WR-112', 7.05, 10, 5.26, 1.122, 0.497],
  ['WR-90', 8.2, 12.4, 6.557, 0.9, 0.4],
  ['WR-75', 10, 15, 7.869, 0.75, 0.375],
  ['WR-62', 12.4, 18, 9.488, 0.622, 0.311],
  ['WR-51', 15, 22, 11.572, 0.51, 0.255],
  ['WR-42', 18, 26.5, 14.051, 0.42, 0.17],
  ['WR-34', 22, 33, 17.357, 0.34, 0.17],
  ['WR-28', 26.5, 40, 21.077, 0.28, 0.14],
];

/** Coax: impedance, velocity factor, and typical loss in dB per 100 ft at 100 MHz, 1 GHz and 2.4 GHz. */
export const COAX: readonly [name: string, ohms: number, vf: number, at100: number, at1000: number, at2400: number][] = [
  ['RG-58', 50, 0.66, 4.9, 20, 33],
  ['RG-59', 75, 0.66, 3.4, 12, 20],
  ['RG-6', 75, 0.82, 2, 6.5, 10.5],
  ['RG-213', 50, 0.66, 1.9, 8, 13.7],
  ['LMR-240', 50, 0.84, 2.4, 8, 12.7],
  ['LMR-400', 50, 0.85, 1.2, 4.1, 6.6],
  ['LMR-600', 50, 0.87, 0.8, 2.7, 4.3],
  ['1/2" Heliax', 50, 0.88, 0.66, 2.2, 3.6],
];

export const SPECIAL_RANGES: readonly [range: string, name: string, note: string][] = [
  ['0.0.0.0/8', 'This network', 'Source only, before an address is assigned'],
  ['10.0.0.0/8', 'Private (RFC 1918)', 'Not routed on the internet'],
  ['172.16.0.0/12', 'Private (RFC 1918)', '172.16.0.0 to 172.31.255.255'],
  ['192.168.0.0/16', 'Private (RFC 1918)', 'Common home and office range'],
  ['100.64.0.0/10', 'Carrier-grade NAT', 'RFC 6598'],
  ['127.0.0.0/8', 'Loopback', 'This device'],
  ['169.254.0.0/16', 'Link-local', 'Self-assigned when DHCP fails'],
  ['192.0.2.0/24', 'Documentation', 'TEST-NET-1'],
  ['198.51.100.0/24', 'Documentation', 'TEST-NET-2'],
  ['203.0.113.0/24', 'Documentation', 'TEST-NET-3'],
  ['198.18.0.0/15', 'Benchmarking', 'Lab testing'],
  ['224.0.0.0/4', 'Multicast', '224.0.0.0 to 239.255.255.255'],
  ['240.0.0.0/4', 'Reserved', 'Future use'],
  ['255.255.255.255/32', 'Limited broadcast', 'Everyone on the local network'],
  ['::1/128', 'IPv6 loopback', 'This device'],
  ['::/128', 'IPv6 unspecified', 'No address yet'],
  ['fe80::/10', 'IPv6 link-local', 'Every interface has one'],
  ['fc00::/7', 'IPv6 unique local', 'Private; usually fd00::/8'],
  ['ff00::/8', 'IPv6 multicast', 'ff02::1 is all nodes'],
  ['2000::/3', 'IPv6 global unicast', 'Public internet'],
  ['2001:db8::/32', 'IPv6 documentation', 'Examples only'],
  ['::ffff:0:0/96', 'IPv4-mapped', 'IPv4 inside IPv6 sockets'],
];

export const PORTS: readonly [port: string, proto: string, name: string][] = [
  ['20', 'TCP', 'FTP data'], ['21', 'TCP', 'FTP control'], ['22', 'TCP', 'SSH, SCP, SFTP'], ['23', 'TCP', 'Telnet'],
  ['25', 'TCP', 'SMTP'], ['49', 'TCP', 'TACACS+'], ['53', 'TCP/UDP', 'DNS'], ['67', 'UDP', 'DHCP server'],
  ['68', 'UDP', 'DHCP client'], ['69', 'UDP', 'TFTP'], ['80', 'TCP', 'HTTP'], ['88', 'TCP/UDP', 'Kerberos'],
  ['110', 'TCP', 'POP3'], ['123', 'UDP', 'NTP'], ['135', 'TCP', 'Windows RPC'], ['137', 'UDP', 'NetBIOS name'],
  ['139', 'TCP', 'NetBIOS session'], ['143', 'TCP', 'IMAP'], ['161', 'UDP', 'SNMP'], ['162', 'UDP', 'SNMP trap'],
  ['179', 'TCP', 'BGP'], ['389', 'TCP/UDP', 'LDAP'], ['443', 'TCP/UDP', 'HTTPS (UDP for HTTP/3)'], ['445', 'TCP', 'SMB'],
  ['465', 'TCP', 'SMTP over TLS'], ['500', 'UDP', 'IPsec IKE'], ['514', 'UDP', 'Syslog'], ['520', 'UDP', 'RIP'],
  ['587', 'TCP', 'Mail submission'], ['636', 'TCP', 'LDAPS'], ['853', 'TCP', 'DNS over TLS'], ['993', 'TCP', 'IMAPS'],
  ['995', 'TCP', 'POP3S'], ['1194', 'UDP', 'OpenVPN'], ['1433', 'TCP', 'Microsoft SQL Server'], ['1812', 'UDP', 'RADIUS'],
  ['1813', 'UDP', 'RADIUS accounting'], ['3306', 'TCP', 'MySQL'], ['3389', 'TCP/UDP', 'Remote Desktop'], ['4500', 'UDP', 'IPsec NAT traversal'],
  ['5060', 'TCP/UDP', 'SIP'], ['5061', 'TCP', 'SIP over TLS'], ['5432', 'TCP', 'PostgreSQL'], ['5900', 'TCP', 'VNC'],
  ['8080', 'TCP', 'HTTP alternate'], ['8443', 'TCP', 'HTTPS alternate'], ['51820', 'UDP', 'WireGuard'],
];

export const RAM: readonly { name: string; rows: [string, string][] }[] = [
  { name: 'DDR3', rows: [['Pins', '240 DIMM, 204 SO-DIMM'], ['Voltage', '1.5 V (DDR3L 1.35 V)'], ['Speed', '800 to 2133 MT/s'], ['Peak per module', '6.4 to 17 GB/s'], ['Key', 'Notch well off center; fits DDR3 slots only']] },
  { name: 'DDR4', rows: [['Pins', '288 DIMM, 260 SO-DIMM'], ['Voltage', '1.2 V'], ['Speed', '1600 to 3200 MT/s standard'], ['Peak per module', '12.8 to 25.6 GB/s'], ['Key', 'Notch near center, slightly curved edge; DDR4 slots only']] },
  { name: 'DDR5', rows: [['Pins', '288 DIMM, 262 SO-DIMM'], ['Voltage', '1.1 V'], ['Speed', '4800 to 8800 MT/s standard'], ['Peak per module', '38.4 to 70.4 GB/s'], ['Key', 'Notch near center, different spot from DDR4; DDR5 slots only']] },
];

export const PCIE_LANES = [1, 4, 8, 16] as const;
/** Usable bandwidth per lane in one direction, GB/s. */
export const PCIE_GENERATIONS: readonly [name: string, gts: number, perLane: number][] = [
  ['PCIe 3.0', 8, 0.985],
  ['PCIe 4.0', 16, 1.969],
  ['PCIe 5.0', 32, 3.938],
  ['PCIe 6.0', 64, 7.563],
];
export const PCIE_SLOTS: readonly [lanes: string, length: string, power: string][] = [
  ['x1', '25 mm', '10 W (25 W for some full-height cards)'],
  ['x4', '39 mm', '25 W'],
  ['x8', '56 mm', '25 W'],
  ['x16', '89 mm', '75 W; more through 6-pin (+75 W), 8-pin (+150 W) or 12V-2x6 (up to 600 W)'],
];

/** Typical copper ampacity (chassis wiring, power transmission), AWG 0000 (−3) to 30. */
const AMPS: readonly [number, number][] = [
  [380, 302], [328, 239], [283, 190], [245, 150], [211, 119], [181, 94], [158, 75], [135, 60], [118, 47], [101, 37], [89, 30], [73, 24],
  [64, 19], [55, 15], [47, 12], [41, 9.3], [35, 7.4], [32, 5.9], [28, 4.7], [22, 3.7], [19, 2.9], [16, 2.3], [14, 1.8], [11, 1.5],
  [9, 1.2], [7, 0.92], [4.7, 0.729], [3.5, 0.577], [2.7, 0.457], [2.2, 0.361], [1.7, 0.288], [1.4, 0.226], [1.2, 0.182], [0.86, 0.142],
];

const COPPER_OHM_M = 1.724e-8;

export const AWG = AMPS.map(([chassis, power], i) => {
  const n = i - 3;
  const mm = 0.127 * 92 ** ((36 - n) / 39);
  const ohmPerKm = (COPPER_OHM_M / (Math.PI * (mm / 2000) ** 2)) * 1000;
  return {
    name: n <= 0 ? '0'.repeat(1 - n) : String(n),
    mm,
    inch: mm / 25.4,
    ohmPerKm,
    ohmPer1000ft: ohmPerKm * 0.3048,
    chassis,
    power,
  };
});

export const PREFIXES: readonly [name: string, symbol: string, value: string][] = [
  ['tera', 'T', '10^12 = 1,000,000,000,000'],
  ['giga', 'G', '10^9 = 1,000,000,000'],
  ['mega', 'M', '10^6 = 1,000,000'],
  ['kilo', 'k', '10^3 = 1,000'],
  ['centi', 'c', '10^-2 = 0.01'],
  ['milli', 'm', '10^-3 = 0.001'],
  ['micro', 'µ', '10^-6 = 0.000001'],
  ['nano', 'n', '10^-9 = 0.000000001'],
  ['pico', 'p', '10^-12 = 0.000000000001'],
  ['kibi', 'KiB', '2^10 = 1,024 bytes'],
  ['mebi', 'MiB', '2^20 = 1,048,576 bytes'],
  ['gibi', 'GiB', '2^30 = 1,073,741,824 bytes'],
  ['tebi', 'TiB', '2^40 = 1,099,511,627,776 bytes'],
];

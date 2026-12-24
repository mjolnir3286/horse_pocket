/** Cable and header pinouts. Pure data. Check a device's manual before wiring: vendors vary. */

export interface Wire {
  /** CSS color of the wire. */
  color: string;
  /** Draws a white wire with this colored stripe. */
  stripe?: boolean;
  label: string;
}

export interface CableEnd {
  title: string;
  /** Signal per pin, pin 1 first. */
  signals: string[];
  /** Wire color per pin. Missing when the colors aren't known or aren't standard. */
  wires?: (Wire | null)[];
}

export interface Cable {
  id: string;
  name: string;
  note: string;
  a: CableEnd;
  b?: CableEnd;
  /** `map[i]` is the 1-based pin of end B that pin i+1 of end A connects to, or null. */
  map?: (number | null)[];
}

const solid = (color: string, label: string): Wire => ({ color, label });
const striped = (color: string, label: string): Wire => ({ color, label: `White/${label}`, stripe: true });
const ORANGE = '#f28c28';
const GREEN = '#2e9e4f';
const BLUE = '#2f6fde';
const BROWN = '#8b5a2b';

export const T568A: Wire[] = [
  striped(GREEN, 'Green'), solid(GREEN, 'Green'), striped(ORANGE, 'Orange'), solid(BLUE, 'Blue'),
  striped(BLUE, 'Blue'), solid(ORANGE, 'Orange'), striped(BROWN, 'Brown'), solid(BROWN, 'Brown'),
];
export const T568B: Wire[] = [
  striped(ORANGE, 'Orange'), solid(ORANGE, 'Orange'), striped(GREEN, 'Green'), solid(BLUE, 'Blue'),
  striped(BLUE, 'Blue'), solid(GREEN, 'Green'), striped(BROWN, 'Brown'), solid(BROWN, 'Brown'),
];

/** 1000BASE-T uses all four pairs both ways; 10/100 uses pins 1, 2, 3 and 6. */
const MDI = ['TX+ (DA+)', 'TX− (DA−)', 'RX+ (DB+)', 'DC+', 'DC−', 'RX− (DB−)', 'DD+', 'DD−'];
const MDIX = ['RX+ (DB+)', 'RX− (DB−)', 'TX+ (DA+)', 'DD+', 'DD−', 'TX− (DA−)', 'DC+', 'DC−'];
const STRAIGHT = [1, 2, 3, 4, 5, 6, 7, 8];
const ROLLED = [8, 7, 6, 5, 4, 3, 2, 1];
const CONSOLE = ['RTS', 'DTR', 'TXD', 'GND', 'GND', 'RXD', 'DSR', 'CTS'];
const DB9 = ['DCD', 'RXD', 'TXD', 'DTR', 'GND', 'DSR', 'RTS', 'CTS', 'RI'];
const gray = (n: number): Wire => solid('#8a94a3', `Pin ${n}`);

export const CABLES: readonly Cable[] = [
  {
    id: 't568a', name: 'T568A', note: 'The T568A color order. Use it on both ends for a straight cable.',
    a: { title: 'End A', signals: MDI, wires: T568A }, b: { title: 'End B', signals: MDI, wires: T568A }, map: STRAIGHT,
  },
  {
    id: 't568b', name: 'T568B', note: 'The T568B color order, the common one in the US. Use it on both ends for a straight cable.',
    a: { title: 'End A', signals: MDI, wires: T568B }, b: { title: 'End B', signals: MDI, wires: T568B }, map: STRAIGHT,
  },
  {
    id: 'straight', name: 'Straight-Through', note: 'Computer to switch. Each pin goes to the same pin; the switch port swaps send and receive.',
    a: { title: 'Computer', signals: MDI, wires: T568B }, b: { title: 'Switch', signals: MDIX, wires: T568B }, map: STRAIGHT,
  },
  {
    id: 'crossover', name: 'Crossover', note: 'T568B to T568A. Swaps the orange and green pairs. Most gigabit ports do this on their own (auto MDI-X).',
    a: { title: 'End A (T568B)', signals: MDI, wires: T568B }, b: { title: 'End B (T568A)', signals: MDI, wires: T568A }, map: [3, 6, 1, 4, 5, 2, 7, 8],
  },
  {
    id: 'rollover', name: 'Cisco / Standard Rollover', note: 'A console cable: pin 1 to 8, 2 to 7, and so on. Shown with T568B colors; flat console cables may differ.',
    a: { title: 'Console port end', signals: CONSOLE, wires: T568B },
    b: { title: 'Adapter end', signals: [...CONSOLE].reverse(), wires: [...T568B].reverse() }, map: ROLLED,
  },
  {
    id: 'brocade', name: 'Brocade Rollover', note: 'Brocade / RUCKUS ICX console port signals only. The cable color order varies and is not confirmed here: check your cable or manual. Pins 3 (TXD), 4 and 5 (GND) and 6 (RXD) are the ones used.',
    a: { title: 'ICX console port', signals: ['Not used', 'Not used', 'TXD', 'GND', 'GND', 'RXD', 'Not used', 'Not used'] },
  },
  {
    id: 'db9', name: 'DB9 / RS-232', note: 'Null modem wiring between two computers (DTE to DTE). A straight serial cable joins each pin to the same pin.',
    a: { title: 'DB9 A', signals: DB9, wires: DB9.map((_, i) => gray(i + 1)) },
    b: { title: 'DB9 B', signals: DB9, wires: DB9.map((_, i) => gray(i + 1)) }, map: [null, 3, 2, 6, 5, 4, 8, 7, null],
  },
  {
    id: 'console', name: 'RJ45 Console', note: 'Cisco-style RJ45 console port to a PC serial port (DB9), with the rollover and adapter together. 9600 8N1 is usual.',
    a: { title: 'RJ45 console', signals: CONSOLE, wires: T568B },
    b: { title: 'PC DB9', signals: DB9 }, map: [8, 6, 2, 5, 5, 3, 4, 7],
  },
];

export interface HeaderPin {
  pin: number;
  /** Short text in the pin. */
  short: string;
  signal: string;
  note: string;
  color: string;
}

export interface Header {
  id: string;
  name: string;
  note: string;
  /** Rows of pin numbers as drawn; null is a gap or a missing (key) pin. */
  rows: (number | null)[][];
  pins: HeaderPin[];
}

const C = { y: '#e3b007', r: '#d64541', o: '#e8862d', k: '#3b414b', g: '#2e9e4f', p: '#8e5bc7', s: '#8a94a3', b: '#2f6fde', w: '#d5dae1' };
const pin = (n: number, short: string, signal: string, note: string, color: string): HeaderPin => ({ pin: n, short, signal, note, color });
const gnd = (n: number, note = 'Ground return.') => pin(n, 'GND', 'Ground', note, C.k);
const v12 = (n: number) => pin(n, '12V', '+12 V', 'Yellow wire.', C.y);
const v5 = (n: number) => pin(n, '5V', '+5 V', 'Red wire.', C.r);
const v33 = (n: number, note = 'Orange wire.') => pin(n, '3V3', '+3.3 V', note, C.o);
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const data = (n: number, short: string, signal: string, note: string, color = C.g) => pin(n, short, signal, note, color);

export const HEADERS: readonly Header[] = [
  {
    id: 'atx', name: '24-pin ATX', note: 'Main board power. Colors are the usual ATX wire colors.',
    rows: [range(1, 12), range(13, 24)],
    pins: [
      v33(1), v33(2), gnd(3), v5(4), gnd(5), v5(6), gnd(7),
      pin(8, 'PG', 'Power good (PWR_OK)', 'Gray. High when the supply is stable.', C.s),
      pin(9, 'SB', '+5 V standby', 'Purple. On whenever the supply has mains power.', C.p),
      v12(10), v12(11), v33(12), v33(13, 'Orange wire; often also carries the 3.3 V sense wire.'),
      pin(14, '−12', '−12 V', 'Blue wire.', C.b), gnd(15),
      pin(16, 'ON', 'PS_ON#', 'Green. Pull to ground to turn the supply on.', C.g),
      gnd(17), gnd(18), gnd(19),
      pin(20, 'NC', 'Not connected', 'Was −5 V on old supplies.', C.w),
      v5(21), v5(22), v5(23), gnd(24),
    ],
  },
  {
    id: 'eps', name: '8-pin EPS / CPU', note: 'CPU power. Not interchangeable with 8-pin PCIe, even though the plugs look alike.',
    rows: [range(1, 4), range(5, 8)],
    pins: [gnd(1), gnd(2), gnd(3), gnd(4), v12(5), v12(6), v12(7), v12(8)],
  },
  {
    id: 'pcie-power', name: '6+2-pin PCIe Power', note: 'Graphics card power. Pins 4 and 8 are the detachable +2.',
    rows: [range(1, 4), range(5, 8)],
    pins: [
      v12(1), v12(2), v12(3),
      gnd(4, 'Sense: tells the card an 8-pin plug is fitted. Part of the +2.'),
      gnd(5), gnd(6, 'Sense: tells the card a plug is fitted.'), gnd(7), gnd(8, 'Part of the +2.'),
    ],
  },
  {
    id: 'front', name: 'Front Panel Header', note: 'The common Intel 9-pin layout. Check the board manual; some vendors differ.',
    rows: [[2, 4, 6, 8, null], [1, 3, 5, 7, 9]],
    pins: [
      data(1, 'HDD+', 'HDD_LED+', 'Drive activity light, positive.', C.o),
      data(2, 'PLED+', 'PWR_LED+', 'Power light, positive.', C.g),
      data(3, 'HDD−', 'HDD_LED−', 'Drive activity light, negative.', C.o),
      data(4, 'PLED−', 'PWR_LED−', 'Power light, negative.', C.g),
      data(5, 'RGND', 'Ground (reset)', 'One side of the reset button.', C.k),
      data(6, 'PWR', 'PWR_SW', 'Power button. Either way round.', C.b),
      data(7, 'RST', 'RESET_SW', 'Reset button. Either way round.', C.b),
      data(8, 'PGND', 'Ground (power)', 'Other side of the power button.', C.k),
      data(9, '5V', '+5 V', 'Reserved on many boards; leave unconnected.', C.r),
    ],
  },
  {
    id: 'usb2', name: 'USB 2.0 Internal', note: '9-pin header carrying two ports.',
    rows: [[2, 4, 6, 8, 10], [1, 3, 5, 7, null]],
    pins: [
      v5(1), v5(2), data(3, 'D−', 'Port A data −', 'Twisted with pin 5.', C.w), data(4, 'D−', 'Port B data −', 'Twisted with pin 6.', C.w),
      data(5, 'D+', 'Port A data +', 'Green wire.'), data(6, 'D+', 'Port B data +', 'Green wire.'), gnd(7), gnd(8),
      data(10, 'OC', 'No connect / overcurrent', 'Often unused.', C.s),
    ],
  },
  {
    id: 'usb3', name: 'USB 3.0 Internal', note: '19-pin header carrying two ports. Pin 20 is the key.',
    rows: [range(1, 10), [null, 19, 18, 17, 16, 15, 14, 13, 12, 11]],
    pins: [
      v5(1), data(2, 'RX−', 'Port 1 SuperSpeed receive −', ''), data(3, 'RX+', 'Port 1 SuperSpeed receive +', ''), gnd(4),
      data(5, 'TX−', 'Port 1 SuperSpeed transmit −', ''), data(6, 'TX+', 'Port 1 SuperSpeed transmit +', ''), gnd(7),
      data(8, 'D−', 'Port 1 USB 2.0 data −', '', C.w), data(9, 'D+', 'Port 1 USB 2.0 data +', ''),
      data(10, 'ID', 'ID / overcurrent', 'Vendor use varies.', C.s),
      data(11, 'D+', 'Port 2 USB 2.0 data +', ''), data(12, 'D−', 'Port 2 USB 2.0 data −', '', C.w), gnd(13),
      data(14, 'TX+', 'Port 2 SuperSpeed transmit +', ''), data(15, 'TX−', 'Port 2 SuperSpeed transmit −', ''), gnd(16),
      data(17, 'RX+', 'Port 2 SuperSpeed receive +', ''), data(18, 'RX−', 'Port 2 SuperSpeed receive −', ''), v5(19),
    ],
  },
  {
    id: 'fan', name: '3/4-pin Fan', note: 'A 3-pin fan fits a 4-pin header on pins 1 to 3.',
    rows: [range(1, 4)],
    pins: [
      gnd(1), v12(2),
      data(3, 'TACH', 'Tachometer', 'Speed signal from the fan.', C.g),
      data(4, 'PWM', 'PWM control', '4-pin only. Speed control signal.', C.b),
    ],
  },
  {
    id: 'argb', name: 'ARGB (5 V, 3-pin)', note: 'Addressable lighting. Never plug into a 12 V RGB header.',
    rows: [[1, 2, null, 4]],
    pins: [v5(1), data(2, 'DATA', 'Data', 'Addresses each light.', C.g), gnd(4)],
  },
  {
    id: 'rgb', name: 'RGB (12 V, 4-pin)', note: 'Single color control for the whole strip.',
    rows: [range(1, 4)],
    pins: [v12(1), data(2, 'G', 'Green return', ''), data(3, 'R', 'Red return', '', C.r), data(4, 'B', 'Blue return', '', C.b)],
  },
];

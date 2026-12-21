/**
 * Timeline emblems: tiny geometric silhouettes drawn from a few primitives in a 32 x 32 box. No faces or
 * textures, one color (`currentColor`), so they stay crisp and light in both themes. Pure data.
 */

export type EmblemPart =
  /** A filled path (even-odd, so inner shapes cut holes). */
  | { fill: string }
  /** A stroked path. `dash` draws it dotted. */
  | { stroke: string; dash?: boolean }
  /** A filled circle. */
  | { circle: [number, number, number] }
  /** A stroked ring. */
  | { ring: [number, number, number] }
  /** A filled five-point star: center and outer radius. */
  | { star: [number, number, number] };

const line = (x1: number, y1: number, x2: number, y2: number) => `M${x1} ${y1} L${x2} ${y2}`;
const wave = (y: number) => `M3 ${y} q3.25 -4 6.5 0 t6.5 0 t6.5 0 t6.5 0`;

export const EMBLEMS = {
  sun: [
    { circle: [16, 16, 6] },
    { stroke: [line(16, 3, 16, 7), line(16, 25, 16, 29), line(3, 16, 7, 16), line(25, 16, 29, 16), line(6.8, 6.8, 9.6, 9.6), line(22.4, 22.4, 25.2, 25.2), line(6.8, 25.2, 9.6, 22.4), line(22.4, 9.6, 25.2, 6.8)].join(' ') },
  ],
  tree: [{ fill: 'M16 3 L27 21 H5 Z' }, { fill: 'M14 21 H18 V29 H14 Z' }],
  ark: [{ fill: 'M3 18 H29 L25 25 H7 Z' }, { fill: 'M9 12 H23 V17 H9 Z' }, { fill: 'M8 11 L16 6 L24 11 Z' }],
  tower: [{ fill: 'M5 28 H27 V23 H24 V18 H21 V13 H18 V6 H14 V13 H11 V18 H8 V23 H5 Z' }],
  stars: [{ star: [16, 12, 7] }, { star: [7, 23, 4] }, { star: [25, 23, 4] }],
  altar: [{ fill: 'M7 20 H25 V28 H7 Z' }, { fill: 'M10 16 H22 V19 H10 Z' }, { fill: 'M16 3 C19 7 21 10 19 14 H13 C11 10 13 7 16 3 Z' }],
  ladder: [{ stroke: [line(11, 4, 11, 28), line(21, 4, 21, 28), line(11, 8, 21, 8), line(11, 13, 21, 13), line(11, 18, 21, 18), line(11, 23, 21, 23)].join(' ') }],
  sheaf: [
    { stroke: [line(16, 14, 16, 28), line(16, 14, 11, 27), line(16, 14, 21, 27)].join(' ') },
    { fill: 'M16 3 C19 6 19 11 16 14 C13 11 13 6 16 3 Z' },
    { fill: 'M9 6 C12 8 14 11 16 14 C12 13 9 10 9 6 Z' },
    { fill: 'M23 6 C20 8 18 11 16 14 C20 13 23 10 23 6 Z' },
  ],
  flame: [{ fill: 'M16 3 C20 9 25 12 25 19 A9 9 0 0 1 7 19 C7 14 10 12 12 8 C13 12 15 13 16 13 C16 9 15 6 16 3 Z' }],
  door: [{ fill: 'M6 4 H26 V8 H6 Z' }, { fill: 'M8 28 V9 H24 V28 H20 V12 H12 V28 Z' }],
  waves: [{ stroke: [wave(10), wave(17), wave(24)].join(' ') }],
  river: [{ stroke: [wave(13), wave(20)].join(' ') }, { fill: 'M3 27 H29 V29 H3 Z' }, { fill: 'M3 3 H29 V5 H3 Z' }],
  tablets: [{ fill: 'M4 28 V11 A5 5 0 0 1 14 11 V28 Z' }, { fill: 'M18 28 V11 A5 5 0 0 1 28 11 V28 Z' }],
  tent: [{ fill: 'M16 5 L29 27 H3 Z M16 16 L20 27 H12 Z' }],
  path: [{ stroke: 'M5 27 C10 20 22 22 20 14 C18 7 24 5 27 5', dash: true }, { circle: [5, 27, 2.5] }, { circle: [27, 5, 2.5] }],
  walls: [{ fill: 'M4 28 V12 H8 V8 H11 V12 H14 V8 H18 V12 H21 V8 H24 V12 H28 V28 Z M13 28 V21 A3 3 0 0 1 19 21 V28 Z' }],
  lamp: [{ fill: 'M4 18 C4 25 26 25 26 18 Z' }, { fill: 'M25 18 L30 15 L28 20 Z' }, { fill: 'M28 6 C30 9 30 11 28 12.5 C26 11 26 9 28 6 Z' }],
  pillars: [{ fill: 'M3 4 H29 V8 H3 Z' }, { fill: 'M6 9 H12 V28 H6 Z' }, { fill: 'M20 9 H26 V28 H20 Z' }],
  oil: [{ fill: 'M5 26 C5 15 13 7 25 4 C21 9 16 14 11 27 Z' }, { fill: 'M26 12 C28 15 28 17 26 18.5 C24 17 24 15 26 12 Z' }],
  sling: [{ circle: [23, 9, 3.5] }, { stroke: 'M4 27 C10 21 14 15 19.5 11.5 M8 29 C14 25 18 17 21 12' }],
  crown: [{ fill: 'M5 23 L4 9 L10 15 L16 6 L22 15 L28 9 L27 23 Z' }, { fill: 'M5 25 H27 V28 H5 Z' }],
  temple: [{ fill: 'M4 12 L16 4 L28 12 Z' }, { fill: 'M6 13 H26 V15 H6 Z' }, { fill: 'M8 16 H11 V25 H8 Z M14.5 16 H17.5 V25 H14.5 Z M21 16 H24 V25 H21 Z' }, { fill: 'M5 26 H27 V29 H5 Z' }],
  scroll: [{ fill: 'M7 4 H25 V8 H7 Z M7 24 H25 V28 H7 Z' }, { stroke: [line(10, 8, 10, 24), line(22, 8, 22, 24), line(13, 12, 19, 12), line(13, 16, 19, 16), line(13, 20, 17, 20)].join(' ') }],
  split: [{ fill: 'M4 24 L3 10 L8 15 L13 7 L14 24 Z M18 24 L19 7 L24 15 L29 10 L28 24 Z' }],
  fish: [{ fill: 'M3 16 C8 8 18 8 23 16 C18 24 8 24 3 16 Z M23 16 L29 10 V22 Z' }],
  chains: [{ ring: [10, 16, 5.5] }, { ring: [22, 16, 5.5] }],
  shield: [{ fill: 'M16 3 L27 7 V15 C27 22 22 26 16 29 C10 26 5 22 5 15 V7 Z' }],
  den: [{ fill: 'M3 28 C3 13 9 6 16 6 C23 6 29 13 29 28 Z M10 28 C10 21 12 17 16 17 C20 17 22 21 22 28 Z' }],
  star: [{ fill: 'M16 2 L19 13 L30 16 L19 19 L16 30 L13 19 L2 16 L13 13 Z' }],
  dove: [{ fill: 'M3 17 C8 17 11 14 13 9 C14 13 16 15 20 15 L27 11 L25 16 C23 21 18 24 12 23 L6 26 L8 21 C6 20 4 19 3 17 Z' }],
  mountain: [{ fill: 'M2 27 L12 9 L17 17 L21 12 L30 27 Z' }],
  cup: [{ fill: 'M8 5 H24 C24 13 20 17 17.5 17 V24 H21 V27 H11 V24 H14.5 V17 C12 17 8 13 8 5 Z' }],
  cross: [{ fill: 'M14 3 H18 V10 H25 V14 H18 V29 H14 V14 H7 V10 H14 Z' }],
  tomb: [{ fill: 'M2 28 C2 15 8 8 14 8 C20 8 25 15 25 28 Z M9 28 C9 23 11 20 14 20 C17 20 19 23 19 28 Z' }, { circle: [28.5, 25, 3] }],
  cloud: [{ fill: 'M8 24 A6 6 0 0 1 8.5 12 A8 8 0 0 1 23.5 12 A6 6 0 0 1 24 24 Z' }],
  ship: [{ fill: 'M3 20 H29 L25 27 H7 Z' }, { fill: 'M15 4 H16.5 V19 H15 Z' }, { fill: 'M17.5 5 L26 18 H17.5 Z M14 7 L7 18 H14 Z' }],
  letter: [{ stroke: 'M4 8 H28 V25 H4 Z M4 8 L16 17 L28 8' }],
  stones: [{ circle: [9, 22, 5] }, { circle: [21, 21, 6] }, { circle: [15, 11, 4] }],
  sword: [{ fill: 'M16 2 L18 6 V21 H14 V6 Z' }, { fill: 'M10 21 H22 V23.5 H10 Z' }, { fill: 'M14.75 23.5 H17.25 V29 H14.75 Z' }],
  road: [{ fill: 'M7 29 L14.5 12 H17.5 L25 29 Z' }, { stroke: [line(16, 2, 16, 7), line(8, 4, 11, 8), line(24, 4, 21, 8)].join(' ') }],
} satisfies Record<string, readonly EmblemPart[]>;

export type EmblemId = keyof typeof EMBLEMS;

/** Points of a five-point star for an SVG polygon. */
export function starPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(cx + radius * Math.cos(a)).toFixed(2)},${(cy + radius * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(' ');
}

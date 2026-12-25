/** The built-in pieces: wallpapers, floors, rugs, and furniture, all drawn from data. */
import { blockTop } from './blocks.ts';
import type { Creation, Pattern, PatternType, Placement, Prop, PropCategory, Shape } from './data.ts';

const INK = '#4a3428';

const R = (x0: number, y0: number, x1: number, y1: number, fill: string | null, stroke: string | null = null, w = 1.5): Shape => ({ t: 'rect', pts: [x0, y0, x1, y1], fill, stroke, w });
const RR = (x0: number, y0: number, x1: number, y1: number, fill: string | null, stroke: string | null = INK, w = 2.5): Shape => ({ t: 'roundRect', pts: [x0, y0, x1, y1], fill, stroke, w });
const E = (cx: number, cy: number, rx: number, ry: number, fill: string | null, stroke: string | null = null, w = 1.5): Shape => ({ t: 'ellipse', pts: [cx - rx, cy - ry, cx + rx, cy + ry], fill, stroke, w });
const L = (x0: number, y0: number, x1: number, y1: number, stroke: string, w = 2): Shape => ({ t: 'line', pts: [x0, y0, x1, y1], fill: null, stroke, w });
const P = (pts: number[], fill: string | null, stroke: string | null = null, w = 1.5): Shape => ({ t: 'path', pts, fill, stroke, w });
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

function pattern(id: string, type: PatternType, name: string, bg: string, shapes: Shape[], extra: Partial<Pattern> = {}): Pattern {
  return { id: 'c:' + id, kind: 'pattern', type, name, bg, shapes, ...extra };
}

const herringbone = (a: string, b: string, line: string): Shape[] =>
  range(4).flatMap((i) =>
    [0, 1].flatMap((k) => {
      const y = i * 25 + k * 12.5;
      const [left, right] = k ? [b, a] : [a, b];
      return [P([0, y, 50, y + 25, 50, y + 37.5, 0, y + 12.5], left, line, 0.8), P([50, y + 25, 100, y, 100, y + 12.5, 50, y + 37.5], right, line, 0.8)];
    })
  );

export const PATTERNS: readonly Pattern[] = [
  pattern('warm-cream', 'wallpaper', 'Warm Cream', '#f3e6cc', [E(25, 25, 1.5, 1.5, '#e6d3ae'), E(75, 75, 1.5, 1.5, '#e6d3ae')]),
  pattern('terracotta-stripes', 'wallpaper', 'Terracotta Stripes', '#f0d9c0', [R(8, 0, 34, 100, '#c96f4a'), R(58, 0, 68, 100, '#dd9a73')]),
  pattern('blueprint-grid', 'wallpaper', 'Blueprint Grid', '#2f5f94', [...range(4).flatMap((i) => [L(i * 25 + 12, 0, i * 25 + 12, 100, '#8fb8e0', 0.8), L(0, i * 25 + 12, 100, i * 25 + 12, '#8fb8e0', 0.8)])]),
  pattern('sage-botanical', 'wallpaper', 'Sage Botanical', '#b9c9a8', [
    L(25, 48, 25, 12, '#5f7d52', 1.8), E(18, 22, 7, 3.5, '#6f9160'), E(32, 30, 7, 3.5, '#6f9160'), E(18, 38, 7, 3.5, '#6f9160'),
    L(75, 98, 75, 62, '#5f7d52', 1.8), E(68, 72, 7, 3.5, '#809f6e'), E(82, 80, 7, 3.5, '#809f6e'), E(68, 88, 7, 3.5, '#809f6e'),
  ]),
  pattern('cozy-check', 'wallpaper', 'Cozy Check', '#f5e3c6', [R(0, 0, 50, 50, '#d98c5f'), R(50, 50, 100, 100, '#d98c5f'), L(25, 0, 25, 100, '#f8ecd9', 3), L(0, 75, 100, 75, '#f8ecd9', 3)]),
  pattern('night-sky', 'wallpaper', 'Night Sky Dots', '#1f2a4d', [E(14, 18, 2.5, 2.5, '#f6e7a7'), E(62, 10, 1.4, 1.4, '#ffffff'), E(80, 44, 3, 3, '#f6e7a7'), E(36, 56, 1.4, 1.4, '#ffffff'), E(18, 82, 2, 2, '#ffffff'), E(66, 78, 1.8, 1.8, '#f6e7a7')]),
  pattern('rose-wainscot', 'wallpaper', 'Dusty Rose Wainscot', '#d9a7a5', [R(0, 66, 100, 100, '#f2e7dc'), R(0, 63, 100, 67, '#b97f7d'), R(12, 72, 44, 95, null, '#c9b4a2', 2), R(56, 72, 88, 95, null, '#c9b4a2', 2)], { tall: true }),
  pattern('pastel-herringbone', 'wallpaper', 'Pastel Herringbone', '#f4ece4', herringbone('#c7dbe6', '#f1cdbd', '#f4ece4')),
  pattern('honey-oak', 'flooring', 'Honey Oak Planks', '#c9904e', [...range(4).map((i) => R(i * 25, 0, i * 25 + 25, 100, i % 2 ? '#d29b58' : '#c48a49', '#8f5f30', 0.8)), L(0, 30, 25, 30, '#8f5f30', 0.8), L(25, 72, 50, 72, '#8f5f30', 0.8), L(50, 18, 75, 18, '#8f5f30', 0.8), L(75, 58, 100, 58, '#8f5f30', 0.8)]),
  pattern('walnut-herringbone', 'flooring', 'Walnut Herringbone', '#6b442c', herringbone('#7a4e31', '#5e3a24', '#3f2617')),
  pattern('terracotta-tile', 'flooring', 'Terracotta Tile', '#e7cdb2', [R(2, 2, 48, 48, '#c56f4b'), R(52, 2, 98, 48, '#b96442'), R(2, 52, 48, 98, '#bb6744'), R(52, 52, 98, 98, '#c87450')]),
  pattern('checker-tile', 'flooring', 'Checkerboard Tile', '#f1ece2', [R(0, 0, 50, 50, '#3c3f45'), R(50, 50, 100, 100, '#3c3f45')]),
  pattern('oatmeal-carpet', 'flooring', 'Plush Oatmeal Carpet', '#d8c9ae', range(30).map((i) => E((i * 37) % 97, (i * 61) % 93, 1.6, 1.6, i % 2 ? '#cbbb9d' : '#e4d8c1'))),
  pattern('slate-stone', 'flooring', 'Slate Stone', '#3d434a', [R(2, 2, 62, 46, '#66707a'), R(66, 2, 98, 46, '#59626c'), R(2, 50, 34, 98, '#5f6872'), R(38, 50, 98, 98, '#6d7781')]),
  pattern('woven-runner', 'rug', 'Woven Runner', '#b4533c', [R(8, 3, 92, 97, null, '#f0d9a8', 4), ...range(9).map((i) => R(16, 10 + i * 9.4, 84, 13 + i * 9.4, i % 2 ? '#f0d9a8' : '#3f6f8f'))], { rugShape: 'rect', w: 1, d: 3 }),
  pattern('braided-rug', 'rug', 'Round Braided Rug', '#c98a55', [E(50, 50, 42, 42, '#e8c48f'), E(50, 50, 33, 33, '#9c5f43'), E(50, 50, 24, 24, '#d9a066'), E(50, 50, 14, 14, '#f2dcb4'), E(50, 50, 5, 5, '#9c5f43')], { rugShape: 'oval', w: 2, d: 2 }),
  pattern('check-rug', 'rug', 'Cozy Check Rug', '#efe0c4', [...range(3).flatMap((i) => [R(12 + i * 30, 0, 26 + i * 30, 100, '#d67a45'), R(0, 12 + i * 30, 100, 20 + i * 30, '#3f6f8f')]), R(2, 2, 98, 98, null, '#8a4b2c', 4)], { rugShape: 'rect', w: 3, d: 2 }),
  pattern('kilim', 'rug', 'Terracotta Kilim', '#b85a3c', [R(6, 6, 94, 94, null, '#f3dfb8', 3), P([50, 14, 86, 50, 50, 86, 14, 50], '#33506e', '#f3dfb8', 3), P([50, 30, 70, 50, 50, 70, 30, 50], '#e39a4f', '#f3dfb8', 2)], { rugShape: 'rect', w: 3, d: 2 }),
  pattern('starburst', 'rug', 'Starburst Rug', '#2f4a6b', [...range(12).map((i) => {
    const a = (i / 12) * Math.PI * 2;
    const at = (r: number, t: number) => [Math.round(50 + Math.cos(t) * r), Math.round(50 + Math.sin(t) * r)];
    return P([...at(6, a - 0.6), ...at(46, a), ...at(6, a + 0.6)], i % 2 ? '#eb7d34' : '#f3dfb8');
  }), E(50, 50, 10, 10, '#f3dfb8')], { rugShape: 'oval', w: 3, d: 3 }),
];

/** A solid piece of furniture, in tile units. The front faces +y at rotation 0. */
export type Part =
  | { p: 'box'; x: number; y: number; z: number; w: number; d: number; h: number; c: string }
  | { p: 'cyl'; x: number; y: number; z: number; r: number; h: number; c: string }
  | { p: 'ball'; x: number; y: number; z: number; r: number; c: string };

const B = (x: number, y: number, z: number, w: number, d: number, h: number, c: string): Part => ({ p: 'box', x, y, z, w, d, h, c });
const C = (x: number, y: number, z: number, r: number, h: number, c: string): Part => ({ p: 'cyl', x, y, z, r, h, c });
const O = (x: number, y: number, z: number, r: number, c: string): Part => ({ p: 'ball', x, y, z, r, c });
const legs = (w: number, d: number, h: number, c: string, t = 0.09): Part[] =>
  [[0.06, 0.06], [w - 0.06 - t, 0.06], [0.06, d - 0.06 - t], [w - 0.06 - t, d - 0.06 - t]].map(([x, y]) => B(x, y, 0, t, t, h, c));

export type Group = 'furniture' | 'window' | 'lighting' | 'wallart' | 'decor';

export interface BuiltIn {
  id: string;
  name: string;
  category: PropCategory;
  placement: Placement;
  w: number;
  d: number;
  h: number;
  /** Floor and tabletop pieces. */
  parts?: Part[];
  /** Wall pieces: a flat drawing stretched to w by h. */
  art?: Shape[];
  /** Height of a surface that tabletop pieces can sit on. */
  top?: number;
}

const solid = (id: string, name: string, category: PropCategory, w: number, d: number, h: number, parts: Part[], extra: Partial<BuiltIn> = {}): BuiltIn => ({ id: 'c:' + id, name, category, placement: 'floor', w, d, h, parts, ...extra });
const flat = (id: string, name: string, category: PropCategory, w: number, h: number, art: Shape[]): BuiltIn => ({ id: 'c:' + id, name, category, placement: 'wall', w, d: 0, h, art });

const WOOD = '#a96f42';
const WOOD_D = '#7d4e2d';
const WOOD_L = '#c99260';
const CREAM = '#f3e6cc';
const METAL = '#5b6270';

export const PROPS: readonly BuiltIn[] = [
  solid('sofa', 'Cozy Sofa', 'furniture', 2, 1, 1, [...legs(2, 1, 0.12, WOOD_D), B(0, 0.24, 0.12, 2, 0.76, 0.28, '#d9703a'), B(0, 0, 0.12, 2, 0.24, 0.82, '#c9602e'), B(0, 0.24, 0.4, 0.22, 0.76, 0.3, '#c9602e'), B(1.78, 0.24, 0.4, 0.22, 0.76, 0.3, '#c9602e'), B(0.24, 0.28, 0.4, 0.75, 0.68, 0.16, '#e8884e'), B(1.01, 0.28, 0.4, 0.75, 0.68, 0.16, '#e8884e')]),
  solid('armchair', 'Armchair', 'furniture', 1, 1, 1, [...legs(1, 1, 0.12, WOOD_D), B(0, 0.24, 0.12, 1, 0.76, 0.28, '#3f6f8f'), B(0, 0, 0.12, 1, 0.24, 0.86, '#35607c'), B(0, 0.24, 0.4, 0.18, 0.76, 0.28, '#35607c'), B(0.82, 0.24, 0.4, 0.18, 0.76, 0.28, '#35607c'), B(0.2, 0.28, 0.4, 0.6, 0.68, 0.15, '#5688a8')]),
  solid('stool', 'Wooden Stool', 'furniture', 1, 1, 0.6, [B(0.28, 0.28, 0, 0.08, 0.08, 0.48, WOOD_D), B(0.64, 0.28, 0, 0.08, 0.08, 0.48, WOOD_D), B(0.28, 0.64, 0, 0.08, 0.08, 0.48, WOOD_D), B(0.64, 0.64, 0, 0.08, 0.08, 0.48, WOOD_D), C(0.5, 0.5, 0.48, 0.3, 0.1, WOOD_L)], { top: 0.58 }),
  solid('coffee-table', 'Coffee Table', 'furniture', 2, 1, 0.5, [...legs(2, 1, 0.38, WOOD_D), B(0, 0, 0.38, 2, 1, 0.1, WOOD_L)], { top: 0.48 }),
  solid('round-table', 'Round Dining Table', 'furniture', 2, 2, 0.85, [C(1, 1, 0, 0.4, 0.07, WOOD_D), C(1, 1, 0.07, 0.12, 0.68, WOOD_D), C(1, 1, 0.75, 0.92, 0.1, WOOD_L)], { top: 0.85 }),
  solid('desk', 'Writing Desk', 'furniture', 2, 1, 0.85, [B(0.05, 0.08, 0, 0.1, 0.84, 0.75, WOOD_D), B(1.3, 0.08, 0, 0.65, 0.84, 0.75, WOOD), B(1.38, 0.92, 0.45, 0.5, 0.04, 0.2, WOOD_L), B(1.38, 0.92, 0.14, 0.5, 0.04, 0.2, WOOD_L), B(0, 0, 0.75, 2, 1, 0.1, WOOD_L), B(0.15, 0.06, 0.5, 1.15, 0.06, 0.25, WOOD_D)], { top: 0.85 }),
  solid('nightstand', 'Nightstand', 'furniture', 1, 1, 0.65, [...legs(1, 1, 0.12, WOOD_D), B(0.04, 0.04, 0.12, 0.92, 0.92, 0.48, WOOD), B(0.12, 0.96, 0.38, 0.76, 0.03, 0.17, WOOD_L), B(0.45, 0.99, 0.43, 0.1, 0.03, 0.06, CREAM), B(0, 0, 0.6, 1, 1, 0.07, WOOD_L)], { top: 0.67 }),
  solid('bed', 'Cozy Bed', 'furniture', 2, 3, 1.1, [B(0, 0, 0, 2, 0.18, 1.1, WOOD), B(0.02, 0.18, 0.1, 1.96, 2.72, 0.2, WOOD_D), B(0.08, 0.2, 0.3, 1.84, 2.68, 0.24, CREAM), B(0.2, 0.3, 0.54, 0.7, 0.5, 0.14, '#ffffff'), B(1.1, 0.3, 0.54, 0.7, 0.5, 0.14, '#ffffff'), B(0.06, 1.1, 0.54, 1.88, 1.82, 0.08, '#d9703a'), B(0.06, 1.1, 0.62, 1.88, 0.28, 0.04, '#f0a56b'), B(0, 2.9, 0, 2, 0.1, 0.5, WOOD)]),
  solid('bookshelf', 'Bookshelf', 'furniture', 2, 1, 2, [B(0, 0, 0, 2, 0.12, 2, WOOD_D), B(0, 0.12, 0, 0.1, 0.6, 2, WOOD), B(1.9, 0.12, 0, 0.1, 0.6, 2, WOOD), ...[0, 0.66, 1.32, 1.92].map((z) => B(0.1, 0.12, z, 1.8, 0.6, 0.08, WOOD_L)), ...['#c9503e', '#3f6f8f', '#e2a93b', '#5f8a55', '#8a5a9a'].flatMap((c, i) => [B(0.18 + i * 0.17, 0.2, 0.08, 0.13, 0.42, 0.42 + (i % 2) * 0.08, c), B(0.9 + i * 0.17, 0.2, 0.74, 0.13, 0.42, 0.45 - (i % 3) * 0.06, c), B(0.3 + i * 0.17, 0.2, 1.4, 0.13, 0.42, 0.38 + (i % 2) * 0.08, c)])]),
  solid('dresser', 'Dresser', 'furniture', 2, 1, 1, [...legs(2, 1, 0.12, WOOD_D), B(0, 0, 0.12, 2, 0.9, 0.8, WOOD), B(0, 0, 0.92, 2, 1, 0.08, WOOD_L), ...[0.2, 0.56].flatMap((z) => [B(0.1, 0.9, z, 0.85, 0.03, 0.28, WOOD_L), B(1.05, 0.9, z, 0.85, 0.03, 0.28, WOOD_L), B(0.45, 0.93, z + 0.11, 0.15, 0.03, 0.06, CREAM), B(1.4, 0.93, z + 0.11, 0.15, 0.03, 0.06, CREAM)])], { top: 1 }),
  flat('wall-shelf', 'Wall Shelf', 'furniture', 1.5, 0.7, [R(4, 70, 96, 84, WOOD_L, INK, 2), P([14, 84, 14, 100, 26, 84], WOOD_D, INK, 2), P([86, 84, 86, 100, 74, 84], WOOD_D, INK, 2), R(12, 24, 22, 70, '#c9503e', INK, 2), R(23, 32, 32, 70, '#3f6f8f', INK, 2), R(33, 20, 42, 70, '#e2a93b', INK, 2), RR(60, 44, 82, 70, '#f3e6cc'), E(71, 34, 14, 12, '#6f9160', INK, 2)]),
  flat('classic-window', 'Classic Window', 'window', 1.6, 1.4, [R(2, 2, 98, 94, '#f7f1e3', INK, 2.5), R(10, 10, 90, 86, '#9fd0ea', INK, 2), E(70, 30, 8, 9, '#ffe38a'), P([10, 86, 34, 58, 52, 76, 70, 62, 90, 86], '#7fae6b'), L(50, 10, 50, 86, '#f7f1e3', 5), L(10, 48, 90, 48, '#f7f1e3', 5), R(0, 92, 100, 100, '#f7f1e3', INK, 2.5)]),
  flat('arched-window', 'Arched Window', 'window', 1.3, 1.8, [P([4, 98, 4, 36, 14, 17, 30, 6, 50, 2, 70, 6, 86, 17, 96, 36, 96, 98], '#f7f1e3', INK, 2.5), P([13, 90, 13, 38, 22, 23, 35, 14, 50, 11, 65, 14, 78, 23, 87, 38, 87, 90], '#a9d6ee', INK, 2), L(50, 11, 50, 90, '#f7f1e3', 4.5), L(13, 40, 87, 40, '#f7f1e3', 4.5), L(13, 66, 87, 66, '#f7f1e3', 4.5)]),
  flat('door', 'Wooden Door', 'window', 1, 2.3, [R(2, 0.5, 98, 100, CREAM, INK, 3), R(10, 5, 90, 100, WOOD, INK, 2.5), R(20, 11, 80, 44, WOOD_L, WOOD_D, 3), R(20, 52, 80, 93, WOOD_L, WOOD_D, 3), E(76, 49, 6, 3, '#e2b93b', INK, 1.5)]),
  solid('floor-lamp', 'Floor Lamp', 'lighting', 1, 1, 1.9, [C(0.5, 0.5, 0, 0.26, 0.06, METAL), C(0.5, 0.5, 0.06, 0.035, 1.42, METAL), C(0.5, 0.5, 1.45, 0.32, 0.42, '#f6d58c')]),
  solid('desk-lamp', 'Desk Lamp', 'lighting', 1, 1, 0.6, [C(0.5, 0.5, 0, 0.16, 0.05, '#2f5f94'), C(0.5, 0.5, 0.05, 0.03, 0.34, '#2f5f94'), C(0.5, 0.5, 0.36, 0.22, 0.22, '#eb7d34')], { placement: 'tabletop' }),
  solid('monstera', 'Potted Monstera', 'decor', 1, 1, 1.4, [C(0.5, 0.5, 0, 0.26, 0.42, '#c56f4b'), C(0.5, 0.5, 0.42, 0.03, 0.4, '#4d7342'), O(0.3, 0.42, 0.75, 0.24, '#4f8a4a'), O(0.7, 0.55, 0.85, 0.26, '#5c9a54'), O(0.48, 0.5, 1.12, 0.27, '#6aab5f')]),
  flat('hanging-vine', 'Hanging Vine', 'decor', 0.8, 1.6, [RR(28, 2, 72, 16, '#c56f4b'), L(38, 16, 24, 74, '#4d7342', 2), L(52, 16, 56, 96, '#4d7342', 2), L(64, 16, 80, 60, '#4d7342', 2), ...[[30, 32], [26, 52], [24, 72], [50, 34], [58, 52], [52, 72], [57, 92], [70, 28], [78, 46], [80, 60]].map(([x, y]) => E(x, y, 9, 5, '#6aab5f', '#3f6338', 1.5))]),
  solid('cactus', 'Cactus Pot', 'decor', 1, 1, 0.8, [C(0.5, 0.5, 0, 0.2, 0.24, '#3f6f8f'), C(0.5, 0.5, 0.24, 0.11, 0.42, '#5f9a5a'), O(0.5, 0.5, 0.66, 0.11, '#5f9a5a'), O(0.68, 0.5, 0.45, 0.08, '#6dab66'), O(0.5, 0.5, 0.79, 0.05, '#e8708a')], { placement: 'tabletop' }),
  flat('landscape', 'Framed Landscape', 'wallart', 1.4, 1, [R(2, 2, 98, 98, WOOD, INK, 2.5), R(10, 12, 90, 88, '#b8def0', INK, 1.5), E(70, 34, 8, 11, '#ffd56b'), P([10, 88, 36, 44, 62, 88], '#7a8fb0'), P([10, 88, 10, 72, 34, 66, 58, 76, 90, 62, 90, 88], '#6f9160')]),
  flat('round-mirror', 'Round Mirror', 'wallart', 1, 1, [E(50, 50, 47, 47, '#e2b93b', INK, 2.5), E(50, 50, 38, 38, '#cfe6f0', INK, 2), L(32, 56, 56, 30, '#ffffff', 5), L(46, 64, 66, 43, '#ffffff', 3)]),
  flat('clock', 'Wall Clock', 'wallart', 0.7, 0.7, [E(50, 50, 47, 47, '#2f5f94', INK, 3), E(50, 50, 38, 38, '#fbf6ea'), L(50, 50, 50, 22, INK, 4), L(50, 50, 70, 58, INK, 4), E(50, 50, 5, 5, '#eb7d34')]),
  solid('retro-tv', 'Retro TV', 'decor', 1, 1, 0.8, [B(0.2, 0.3, 0, 0.08, 0.08, 0.1, WOOD_D), B(0.72, 0.3, 0, 0.08, 0.08, 0.1, WOOD_D), B(0.2, 0.64, 0, 0.08, 0.08, 0.1, WOOD_D), B(0.72, 0.64, 0, 0.08, 0.08, 0.1, WOOD_D), B(0.08, 0.2, 0.1, 0.84, 0.6, 0.6, '#c9602e'), B(0.14, 0.8, 0.18, 0.54, 0.03, 0.44, '#a9d6d0'), B(0.74, 0.8, 0.45, 0.1, 0.04, 0.1, CREAM), B(0.74, 0.8, 0.25, 0.1, 0.04, 0.1, CREAM), C(0.5, 0.5, 0.7, 0.02, 0.2, METAL)], { placement: 'tabletop' }),
  solid('books', 'Stacked Books', 'decor', 1, 1, 0.3, [B(0.25, 0.3, 0, 0.55, 0.42, 0.09, '#3f6f8f'), B(0.22, 0.32, 0.09, 0.52, 0.4, 0.08, '#c9503e'), B(0.28, 0.3, 0.17, 0.46, 0.38, 0.08, '#e2a93b')], { placement: 'tabletop' }),
];

export function builtInPattern(id: string): Pattern | null {
  return PATTERNS.find((p) => p.id === id) ?? null;
}

export function builtInProp(id: string): BuiltIn | null {
  return PROPS.find((p) => p.id === id) ?? null;
}

export interface Size {
  w: number;
  d: number;
  h: number;
  placement: Placement;
  /** True when Rotate turns through all four directions. */
  fourWay: boolean;
  rug: boolean;
  name: string;
  top?: number;
}

export interface Piece {
  builtIn?: BuiltIn;
  prop?: Prop;
  pattern?: Pattern;
  size: Size;
}

/** Looks a reference up in the built-in catalog first, then among custom pieces. */
export function resolvePiece(ref: string, custom: (id: string) => Creation | null): Piece | null {
  const builtIn = builtInProp(ref);
  if (builtIn) {
    return { builtIn, size: { w: builtIn.w, d: builtIn.d, h: builtIn.h, placement: builtIn.placement, fourWay: builtIn.placement !== 'wall', rug: false, name: builtIn.name, top: builtIn.top } };
  }
  const found = builtInPattern(ref) ?? custom(ref);
  if (!found) return null;
  if (found.kind === 'pattern') {
    if (found.type !== 'rug') return null;
    return { pattern: found, size: { w: found.w ?? 2, d: found.d ?? 2, h: 0, placement: 'floor', fourWay: false, rug: true, name: found.name } };
  }
  const wall = found.placement === 'wall';
  const built = !wall && !!found.blocks?.length;
  const d = wall ? 0 : built ? (found.d ?? found.w) : found.w;
  return { prop: found, size: { w: found.w, d, h: found.h, placement: found.placement, fourWay: built || (!wall && found.back !== null), rug: false, name: found.name, top: built ? blockTop(found) : undefined } };
}

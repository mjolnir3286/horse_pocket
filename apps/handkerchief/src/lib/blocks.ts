/** Built 3D pieces: the boxes of a custom prop, the faces to paint, and the Studio's starters. */
import { MAX_HEIGHT, type Block, type Prop } from './data.ts';
import { rotateBox, type Box } from './iso.ts';

export type Side = 'x' | 'y' | 'z';

export interface BlockFace {
  side: Side;
  /** Which block the face belongs to. */
  owner: number;
  /** Four corners as [x, y, z]. Edge n runs from corner n to the next one. */
  pts: [number, number, number][];
  color: string;
  /** Edges to outline: the others continue the same flat face. */
  edges: number[];
}

/** A prop's blocks turned to a rotation, as boxes. */
export function turnedBoxes(blocks: readonly Block[], w: number, d: number, rot: number): (Box & { color: string })[] {
  return blocks.map((b) => ({ ...rotateBox({ x0: b.x, y0: b.y, z0: b.z, x1: b.x + b.w, y1: b.y + b.d, z1: b.z + b.h }, w, d, rot), color: b.color }));
}

const stops = (values: number[]) => [...new Set(values.map((v) => Math.round(v * 1000) / 1000))].sort((a, b) => a - b);

/**
 * The visible faces of a set of boxes, in paint order. Boxes may cut into each other (the later one wins),
 * so space is split at every box edge into cells. Cells of one grid paint correctly in order of i + j + k.
 */
export function blockFaces(boxes: readonly (Box & { color: string })[]): BlockFace[] {
  const xs = stops(boxes.flatMap((b) => [b.x0, b.x1]));
  const ys = stops(boxes.flatMap((b) => [b.y0, b.y1]));
  const zs = stops(boxes.flatMap((b) => [b.z0, b.z1]));
  const nx = Math.max(0, xs.length - 1);
  const ny = Math.max(0, ys.length - 1);
  const nz = Math.max(0, zs.length - 1);
  const cells = new Int16Array(nx * ny * nz).fill(-1);
  const at = (list: number[], v: number) => list.indexOf(Math.round(v * 1000) / 1000);
  boxes.forEach((b, n) => {
    for (let i = at(xs, b.x0); i < at(xs, b.x1); i++)
      for (let j = at(ys, b.y0); j < at(ys, b.y1); j++)
        for (let k = at(zs, b.z0); k < at(zs, b.z1); k++) cells[(i * ny + j) * nz + k] = n;
  });
  const owner = (i: number, j: number, k: number) => (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? -1 : cells[(i * ny + j) * nz + k]);
  const faces: (BlockFace & { key: number })[] = [];
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      for (let k = 0; k < nz; k++) {
        const o = owner(i, j, k);
        if (o < 0) continue;
        const [x0, x1, y0, y1, z0, z1] = [xs[i], xs[i + 1], ys[j], ys[j + 1], zs[k], zs[k + 1]];
        const add = (side: Side, pts: BlockFace['pts'], next: [number, number, number][]) => {
          const [fx, fy, fz] = side === 'x' ? [1, 0, 0] : side === 'y' ? [0, 1, 0] : [0, 0, 1];
          if (owner(i + fx, j + fy, k + fz) >= 0) return;
          const edges = next.flatMap(([di, dj, dk], edge) => {
            const same = owner(i + di, j + dj, k + dk) === o && owner(i + di + fx, j + dj + fy, k + dk + fz) < 0;
            return same ? [] : [edge];
          });
          faces.push({ side, owner: o, pts, color: boxes[o].color, edges, key: i + j + k });
        };
        add('y', [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]]);
        add('x', [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [[0, 0, -1], [0, 1, 0], [0, 0, 1], [0, -1, 0]]);
        add('z', [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]]);
      }
    }
  }
  return faces.sort((a, b) => a.key - b.key);
}

/** The height a tabletop piece rests at: the top of what covers the middle of the footprint, if low enough. */
export function blockTop(prop: Pick<Prop, 'category' | 'blocks' | 'w' | 'd'>): number | undefined {
  if (prop.category !== 'furniture') return undefined;
  const mx = prop.w / 2;
  const my = (prop.d ?? prop.w) / 2;
  const tops = (prop.blocks ?? []).filter((b) => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.d).map((b) => b.z + b.h);
  const top = tops.length ? Math.max(...tops) : MAX_HEIGHT;
  return top <= 1.2 ? top : undefined;
}

export interface Starter {
  name: string;
  w: number;
  d: number;
  blocks: Block[];
}

const B = (x: number, y: number, z: number, w: number, d: number, h: number, color: string): Block => ({ x, y, z, w, d, h, color });
const WOOD = '#a96f42';
const DARK = '#7d4e2d';
const LIGHT = '#c99260';
const legs = (w: number, d: number, h: number): Block[] =>
  [[0.08, 0.08], [w - 0.2, 0.08], [0.08, d - 0.2], [w - 0.2, d - 0.2]].map(([x, y]) => B(x, y, 0, 0.12, 0.12, h, DARK));

export const STARTERS: readonly Starter[] = [
  { name: 'Blank', w: 1, d: 1, blocks: [] },
  { name: 'Table', w: 2, d: 1, blocks: [...legs(2, 1, 0.5), B(0, 0, 0.5, 2, 1, 0.1, LIGHT)] },
  { name: 'Chair', w: 1, d: 1, blocks: [...legs(1, 1, 0.4), B(0.05, 0.05, 0.4, 0.9, 0.9, 0.1, '#c9503e'), B(0.05, 0.05, 0.5, 0.9, 0.15, 0.7, WOOD)] },
  {
    name: 'Shelf',
    w: 2,
    d: 1,
    blocks: [B(0, 0, 0, 2, 0.1, 1.6, DARK), B(0, 0.1, 0, 0.1, 0.6, 1.6, WOOD), B(1.9, 0.1, 0, 0.1, 0.6, 1.6, WOOD), ...[0, 0.75, 1.5].map((z) => B(0.1, 0.1, z, 1.8, 0.6, 0.1, LIGHT))],
  },
  { name: 'Lamp', w: 1, d: 1, blocks: [B(0.3, 0.3, 0, 0.4, 0.4, 0.1, '#5b6270'), B(0.45, 0.45, 0.1, 0.1, 0.1, 1.1, '#5b6270'), B(0.2, 0.2, 1.2, 0.6, 0.6, 0.45, '#f6d58c')] },
];

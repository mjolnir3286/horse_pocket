/** What stands where in a room, and the order to paint it. No canvas, so node --test can run it. */
import { resolvePiece, type Piece } from './catalog.ts';
import type { Creation, Item, Room } from './data.ts';
import { depthSort, footprint, type Box } from './iso.ts';
import { findCustom, LOW_WALL_HEIGHT, refitItems, WALL_HEIGHT, wallsFor } from './room.ts';

export function pieceFor(room: Room, library: readonly Creation[], ref: string): Piece | null {
  return resolvePiece(ref, (id) => findCustom(room, library, id));
}

/** The space an item takes. */
export function itemBox(item: Item, piece: Piece, z: number): Box {
  const s = item.scale;
  if (piece.size.placement === 'wall') {
    const w = piece.size.w * s;
    const h = piece.size.h * s;
    const left = (item.wall ?? 'left') === 'left';
    return left
      ? { x0: item.x, y0: item.y, z0: item.z, x1: item.x + 0.05, y1: item.y + w, z1: item.z + h }
      : { x0: item.x, y0: item.y, z0: item.z, x1: item.x + w, y1: item.y + 0.05, z1: item.z + h };
  }
  const fp = footprint(piece.size.w, piece.size.d, item.rot);
  const cx = item.x + fp.w / 2;
  const cy = item.y + fp.d / 2;
  return { x0: cx - (fp.w * s) / 2, y0: cy - (fp.d * s) / 2, z0: z, x1: cx + (fp.w * s) / 2, y1: cy + (fp.d * s) / 2, z1: z + piece.size.h * s };
}

export type SceneEntry =
  | { kind: 'wall'; wall: 'left' | 'right'; x: number; y: number; height: number; box: Box }
  | { kind: 'item'; item: Item; piece: Piece; z: number; box: Box };

/**
 * Everything above the floor, far to near: wall panels, pieces on the walls, and standing pieces in one
 * order. Rugs lie flat, so they are listed apart and painted right after the floor.
 */
export function roomScene(room: Room, library: readonly Creation[]): { rugs: Extract<SceneEntry, { kind: 'item' }>[]; entries: SceneEntry[] } {
  const walls = wallsFor(room.tiles);
  const panel = (wall: 'left' | 'right', x: number, y: number, height: number): SceneEntry => ({
    kind: 'wall',
    wall,
    x,
    y,
    height,
    box: wall === 'left' ? { x0: x, y0: y, z0: 0, x1: x, y1: y + 1, z1: height } : { x0: x, y0: y, z0: 0, x1: x + 1, y1: y, z1: height },
  });
  const panels = [
    ...walls.left.map((w) => panel('left', w.x, w.y, WALL_HEIGHT)),
    ...walls.right.map((w) => panel('right', w.x, w.y, WALL_HEIGHT)),
    ...walls.lowLeft.map((w) => panel('left', w.x, w.y, LOW_WALL_HEIGHT)),
    ...walls.lowRight.map((w) => panel('right', w.x, w.y, LOW_WALL_HEIGHT)),
  ];

  // A wall piece whose wall is gone (or now cut away) is shown on the nearest full wall.
  const seated = refitItems(room, (i) => {
    const size = pieceFor(room, library, i.ref)?.size;
    return size?.placement === 'wall' ? { ...size, w: size.w * i.scale } : null;
  });
  const resolved = seated.flatMap((item) => {
    const piece = pieceFor(room, library, item.ref);
    return piece ? [{ item, piece }] : [];
  });
  const entry = (r: (typeof resolved)[number], z: number) => ({ kind: 'item' as const, ...r, z, box: itemBox(r.item, r.piece, z) });
  const rugs = resolved.filter((r) => r.piece.size.rug).sort((a, b) => a.item.layer - b.item.layer).map((r) => entry(r, 0));

  // Tabletop pieces rest on the highest surface under their middle.
  const others = resolved.filter((r) => !r.piece.size.rug);
  const floor = others.filter((r) => r.piece.size.placement === 'floor').map((r) => entry(r, 0));
  const things = others.map((r) => {
    let z = 0;
    if (r.piece.size.placement === 'tabletop') {
      const own = itemBox(r.item, r.piece, 0);
      const mx = (own.x0 + own.x1) / 2;
      const my = (own.y0 + own.y1) / 2;
      for (const f of floor) {
        const top = f.piece.size.top;
        if (top !== undefined && mx >= f.box.x0 && mx <= f.box.x1 && my >= f.box.y0 && my <= f.box.y1) z = Math.max(z, top * f.item.scale);
      }
    }
    const made = entry(r, z);
    // A surface ends where things rest on it, so they sort as standing on top of it.
    if (r.piece.size.top !== undefined) made.box.z1 = Math.min(made.box.z1, made.box.z0 + r.piece.size.top * r.item.scale);
    return made;
  });
  // Layer nudges only reorder pieces of the same sort: on the walls, or standing.
  const group = (e: SceneEntry) => (e.kind === 'item' ? e.piece.size.placement === 'wall' : null);
  const all: SceneEntry[] = [...panels, ...things];
  const layer = (e: SceneEntry) => (group(e) === null ? null : e.kind === 'item' ? e.item.layer : null);
  return { rugs, entries: depthSort(all, (e) => e.box, layer) };
}

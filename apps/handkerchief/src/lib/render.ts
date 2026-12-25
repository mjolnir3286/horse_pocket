/** Canvas drawing: vector shapes, tiled surfaces, the isometric room, and thumbnails. */
import { builtInPattern, type BuiltIn, type Part, type Piece } from './catalog.ts';
import { blockFaces, turnedBoxes, type BlockFace } from './blocks.ts';
import { GRID, type Creation, type Item, type Pattern, type Prop, type Room, type Shape } from './data.ts';
import { depthSort, footprint, project, resolveView, rotateBox, TH, TW, TZ, type Box, type Point } from './iso.ts';
import { findCustom, hasTile, LOW_WALL_HEIGHT, roomBounds, wallsFor, WALL_HEIGHT } from './room.ts';
import { roomScene, type SceneEntry } from './scene.ts';
import { inside, outline, rugTrim, shapesBounds, smoothSegments, TRIM_PAD, type Pt } from './stroke.ts';

type Ctx = CanvasRenderingContext2D;
const OUTLINE = 'rgba(56, 36, 24, 0.55)';

export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(amount >= 0 ? c + (255 - c) * amount : c * (1 + amount));
  return `rgb(${mix((n >> 16) & 255)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
}

/** Draws shapes in their 0-100 coordinates. */
export function drawShapes(ctx: Ctx, shapes: readonly Shape[]): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of shapes) {
    const [x0, y0, x1, y1] = s.pts;
    ctx.beginPath();
    if (s.t === 'rect') ctx.rect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
    else if (s.t === 'roundRect') {
      const w = Math.abs(x1 - x0);
      const h = Math.abs(y1 - y0);
      ctx.roundRect(Math.min(x0, x1), Math.min(y0, y1), w, h, Math.min(w, h) * 0.22);
    } else if (s.t === 'ellipse') ctx.ellipse((x0 + x1) / 2, (y0 + y1) / 2, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, 0, 0, Math.PI * 2);
    else {
      const { points, closed } = outline(s);
      ctx.moveTo(points[0][0], points[0][1]);
      // Freehand strokes are smoothed; straight-edged fills keep their corners.
      if (s.t === 'path' && points.length > 8) for (const seg of smoothSegments(points)) ctx.quadraticCurveTo(seg.c[0], seg.c[1], seg.to[0], seg.to[1]);
      else for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
      if (closed) ctx.closePath();
    }
    if (s.fill && s.t !== 'line') {
      ctx.fillStyle = s.fill;
      ctx.fill();
    }
    if (s.stroke && s.w > 0) {
      ctx.strokeStyle = s.stroke;
      ctx.lineWidth = s.w;
      ctx.stroke();
    }
  }
}

const tileCache = new WeakMap<Pattern, HTMLCanvasElement>();
const TILE = 128;

/** One repeat of a pattern. Repeating types wrap across the edges, so they tile without seams. */
export function patternTile(p: Pattern): HTMLCanvasElement {
  let canvas = tileCache.get(p);
  if (canvas) return canvas;
  canvas = document.createElement('canvas');
  canvas.width = TILE;
  canvas.height = TILE * (p.tall ? WALL_HEIGHT : 1);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(canvas.width / 100, canvas.height / 100);
  if (p.type === 'rug') {
    ctx.beginPath();
    if (p.rugShape === 'oval') ctx.ellipse(50, 50, 50, 50, 0, 0, Math.PI * 2);
    else ctx.rect(0, 0, 100, 100);
    ctx.clip();
  }
  if (p.bg) {
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, 100, 100);
  }
  const offsets = p.type === 'rug' || p.tall ? [0] : [-100, 0, 100];
  for (const dx of offsets) {
    for (const dy of offsets) {
      ctx.save();
      ctx.translate(dx, dy);
      drawShapes(ctx, p.shapes);
      ctx.restore();
    }
  }
  tileCache.set(p, canvas);
  return canvas;
}

function poly(ctx: Ctx, pts: readonly Point[]): void {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
}

/** Draws an image over the parallelogram with a corner at o and sides to u and v. */
function skew(ctx: Ctx, img: HTMLCanvasElement, o: Point, u: Point, v: Point, bleed = 2.5): void {
  ctx.save();
  ctx.transform((u.x - o.x) / img.width, (u.y - o.y) / img.width, (v.x - o.x) / img.height, (v.y - o.y) / img.height, o.x, o.y);
  ctx.drawImage(img, 0, 0, img.width + bleed, img.height + bleed);
  ctx.restore();
}

export function drawFloorTile(ctx: Ctx, p: Pattern, x: number, y: number): void {
  skew(ctx, patternTile(p), project(x, y), project(x + 1, y), project(x, y + 1));
}

const shadedCache = new WeakMap<Pattern, Partial<Record<'left' | 'right', HTMLCanvasElement>>>();

/** The tile with the wall's shadow baked in, so overlapping panel edges leave no bright seams. */
function wallTile(p: Pattern, wall: 'left' | 'right'): HTMLCanvasElement {
  const made = shadedCache.get(p) ?? {};
  let canvas = made[wall];
  if (!canvas) {
    const tile = patternTile(p);
    canvas = document.createElement('canvas');
    canvas.width = tile.width;
    canvas.height = tile.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(tile, 0, 0);
    // The left wall sits in a little more shadow.
    ctx.fillStyle = wall === 'left' ? 'rgba(40, 20, 10, 0.14)' : 'rgba(40, 20, 10, 0.03)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    shadedCache.set(p, { ...made, [wall]: canvas });
  }
  return canvas;
}

/** One 1-tile-wide wall panel. A lower height cuts the wall away above it. */
export function drawWallPanel(ctx: Ctx, p: Pattern, wall: 'left' | 'right', x: number, y: number, height = WALL_HEIGHT): void {
  const img = wallTile(p, wall);
  const reps = p.tall ? 1 : WALL_HEIGHT;
  // Left to right on screen.
  const at = (t: number, z: number) => (wall === 'left' ? project(x, y + 1 - t, z) : project(x + t, y, z));
  ctx.save();
  if (height < WALL_HEIGHT) {
    poly(ctx, [at(0, height), at(1, height), at(1, 0), at(0, 0)]);
    ctx.clip();
  }
  for (let k = 0; k < reps; k++) {
    const top = p.tall ? WALL_HEIGHT : k + 1;
    const bottom = p.tall ? 0 : k;
    skew(ctx, img, at(0, top), at(1, top), at(0, bottom));
  }
  ctx.restore();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const a = at(0, height);
  const b = at(1, height);
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function face(ctx: Ctx, pts: Point[], fill: string): void {
  poly(ctx, pts);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

function drawBox(ctx: Ctx, b: Box, c: string): void {
  const P = (x: number, y: number, z: number) => project(x, y, z);
  face(ctx, [P(b.x0, b.y1, b.z0), P(b.x1, b.y1, b.z0), P(b.x1, b.y1, b.z1), P(b.x0, b.y1, b.z1)], shade(c, -0.08));
  face(ctx, [P(b.x1, b.y0, b.z0), P(b.x1, b.y1, b.z0), P(b.x1, b.y1, b.z1), P(b.x1, b.y0, b.z1)], shade(c, -0.24));
  face(ctx, [P(b.x0, b.y0, b.z1), P(b.x1, b.y0, b.z1), P(b.x1, b.y1, b.z1), P(b.x0, b.y1, b.z1)], shade(c, 0.14));
}

function drawCylinder(ctx: Ctx, b: Box, c: string): void {
  const cx = (b.x0 + b.x1) / 2;
  const cy = (b.y0 + b.y1) / 2;
  const rx = ((b.x1 - b.x0) / 2) * TW * 0.707;
  const bottom = project(cx, cy, b.z0);
  const top = project(cx, cy, b.z1);
  const g = ctx.createLinearGradient(bottom.x - rx, 0, bottom.x + rx, 0);
  g.addColorStop(0, shade(c, 0.05));
  g.addColorStop(1, shade(c, -0.3));
  ctx.beginPath();
  ctx.moveTo(top.x - rx, top.y);
  ctx.lineTo(bottom.x - rx, bottom.y);
  ctx.ellipse(bottom.x, bottom.y, rx, rx / 2, 0, Math.PI, 0, true);
  ctx.lineTo(top.x + rx, top.y);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(top.x, top.y, rx, rx / 2, 0, 0, Math.PI * 2);
  ctx.fillStyle = shade(c, 0.16);
  ctx.fill();
  ctx.stroke();
}

function partBox(p: Part): Box {
  if (p.p === 'box') return { x0: p.x, y0: p.y, z0: p.z, x1: p.x + p.w, y1: p.y + p.d, z1: p.z + p.h };
  const h = p.p === 'cyl' ? p.h : p.r * 2 * 0.9;
  const z = p.p === 'cyl' ? p.z : p.z - h / 2;
  return { x0: p.x - p.r, y0: p.y - p.r, z0: z, x1: p.x + p.r, y1: p.y + p.r, z1: z + h };
}

/** A built-in solid piece with its footprint corner at the origin. */
export function drawSolid(ctx: Ctx, piece: BuiltIn, rot: number): void {
  const parts = (piece.parts ?? []).map((part) => ({ part, box: rotateBox(partBox(part), piece.w, piece.d, rot) }));
  for (const { part, box } of depthSort(parts, (e) => e.box)) {
    if (part.p === 'box') drawBox(ctx, box, part.c);
    else if (part.p === 'cyl') drawCylinder(ctx, box, part.c);
    else {
      const c = project((box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, part.z);
      const r = part.r * TW * 0.707;
      const g = ctx.createRadialGradient(c.x - r * 0.3, c.y - r * 0.35, r * 0.1, c.x, c.y, r);
      g.addColorStop(0, shade(part.c, 0.3));
      g.addColorStop(1, shade(part.c, -0.15));
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }
}

export function shapeBounds(shapes: readonly Shape[]): { x: number; y: number; w: number; h: number } {
  return shapesBounds(shapes);
}

/** Paints the faces of built blocks, in room units with the footprint's back corner at the origin. */
export function drawBlocks(ctx: Ctx, faces: readonly BlockFace[]): void {
  const light = { x: -0.24, y: -0.08, z: 0.14 };
  ctx.lineCap = 'round';
  for (const f of faces) {
    const pts = f.pts.map(([x, y, z]) => project(x, y, z));
    const fill = shade(f.color, light[f.side]);
    poly(ctx, pts);
    ctx.fillStyle = fill;
    ctx.fill();
    // Closes the hairline between two cells of one flat face.
    ctx.strokeStyle = fill;
    ctx.lineWidth = 0.6;
    ctx.stroke();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (const e of f.edges) {
      ctx.moveTo(pts[e].x, pts[e].y);
      ctx.lineTo(pts[(e + 1) % 4].x, pts[(e + 1) % 4].y);
    }
    ctx.stroke();
  }
}

const faceCache = new WeakMap<Prop, BlockFace[][]>();

/** A built prop's faces at a rotation, worked out once. */
export function propFaces(prop: Prop, rot: number): BlockFace[] {
  const made = faceCache.get(prop) ?? [];
  made[rot] ??= blockFaces(turnedBoxes(prop.blocks ?? [], prop.w, prop.d ?? prop.w, rot));
  faceCache.set(prop, made);
  return made[rot];
}

/**
 * A drawn floor piece (from 0.1.0) standing on the plane its front faces, with the bottom middle of the
 * drawing at the origin.
 */
function drawCutout(ctx: Ctx, prop: Prop, rot: number): void {
  const view = resolveView(rot, prop.back !== null);
  const shapes = view.view === 'back' && prop.back ? prop.back : prop.front;
  const box = shapeBounds(shapes);
  const k = Math.min(prop.w / box.w, prop.h / box.h);
  // Screen step for one tile along the plane: down to the right, or up to the right.
  const rise = rot % 2 === 0 ? TH / 2 : -TH / 2;
  ctx.save();
  ctx.transform((TW / 2) * k, rise * k, 0, TZ * k, 0, 0);
  if (view.mirrored) ctx.scale(-1, 1);
  ctx.translate(-(box.x + box.w / 2), -(box.y + box.h));
  drawShapes(ctx, shapes);
  ctx.restore();
}

/** A standing piece with the middle of its footprint at the room point (x, y, z). */
function drawStanding(ctx: Ctx, piece: Piece, rot: number, scale: number, x: number, y: number, z: number): void {
  const fp = footprint(piece.size.w, piece.size.d, rot);
  const mid = project(x, y, z);
  ctx.save();
  ctx.translate(mid.x, mid.y);
  ctx.scale(scale, scale);
  if (piece.prop && !piece.prop.blocks) {
    // A soft shadow grounds the flat drawing.
    ctx.fillStyle = 'rgba(40, 24, 16, 0.2)';
    ctx.beginPath();
    ctx.ellipse(0, 0, (fp.w * TW) / 3, (fp.w * TH) / 4, 0, 0, Math.PI * 2);
    ctx.fill();
    drawCutout(ctx, piece.prop, rot);
  } else {
    const c = project(fp.w / 2, fp.d / 2, 0);
    ctx.translate(-c.x, -c.y);
    if (piece.builtIn) drawSolid(ctx, piece.builtIn, rot);
    else drawBlocks(ctx, propFaces(piece.prop!, rot));
  }
  ctx.restore();
}

/** A flat piece laid into the wall plane. Built-ins stretch to their size; drawings keep their proportions. */
function drawOnWall(ctx: Ctx, piece: Piece, item: Item): Point[] {
  const wall = item.wall ?? 'left';
  const w = piece.size.w * item.scale;
  const h = piece.size.h * item.scale;
  const start = wall === 'left' ? item.y : item.x;
  const at = (t: number, z: number) => (wall === 'left' ? project(item.x, start + w - t, z) : project(start + t, item.y, z));
  const corners = [at(0, item.z + h), at(w, item.z + h), at(w, item.z), at(0, item.z)];
  const shapes = piece.builtIn?.art ?? piece.prop?.front ?? [];
  const box = piece.builtIn ? { x: 0, y: 0, w: 100, h: 100 } : shapeBounds(shapes);
  const o = corners[0];
  const u = corners[1];
  const v = corners[3];
  const paint = (list: readonly Shape[], dx: number, dy: number) => {
    ctx.save();
    ctx.translate(dx, dy);
    // Map the unit square onto the wall, then fit the drawing into it.
    ctx.transform(u.x - o.x, u.y - o.y, v.x - o.x, v.y - o.y, o.x, o.y);
    let sx = 1 / box.w;
  let sy = 1 / box.h;
  if (!piece.builtIn) {
    const fit = Math.min(w / box.w, h / box.h);
    sx = fit / w;
    sy = fit / h;
  }
  ctx.translate((1 - box.w * sx) / 2, (1 - box.h * sy) / 2);
  if (item.rot % 2 === 1) {
    ctx.translate(box.w * sx, 0);
    ctx.scale(-1, 1);
  }
  ctx.scale(sx, sy);
  ctx.translate(-box.x, -box.y);
    drawShapes(ctx, list);
    ctx.restore();
  };
  if (!piece.builtIn) {
    // A custom drawing casts a thin shadow down the wall, so it reads as hung on it.
    const dark = shapes.map((s) => ({ ...s, fill: s.fill && '#2a1a10', stroke: s.stroke && '#2a1a10' }));
    ctx.save();
    ctx.globalAlpha = 0.22;
    paint(dark, wall === 'left' ? 2 : -2, 2.5);
    ctx.restore();
  }
  paint(shapes, 0, 0);
  return corners;
}

/** The whole canvas footprint of a rug, from the drawn part that `trimRug` cut it down to. */
function untrimRug(box: Box, trim: { x: number; y: number; w: number; h: number }, rot: number): Box {
  if (trim.w >= 1 && trim.h >= 1 && trim.x === 0 && trim.y === 0) return box;
  if (rot % 2 === 0) {
    const fw = (box.x1 - box.x0) / trim.w;
    const fd = (box.y1 - box.y0) / trim.h;
    const x0 = box.x0 - trim.x * fw;
    const y0 = box.y0 - trim.y * fd;
    return { ...box, x0, y0, x1: x0 + fw, y1: y0 + fd };
  }
  const fw = (box.x1 - box.x0) / trim.h;
  const fd = (box.y1 - box.y0) / trim.w;
  const y0 = box.y0 - trim.x * fd;
  const x1 = box.x1 + trim.y * fw;
  return { ...box, x0: x1 - fw, y0, x1, y1: y0 + fd };
}

/**
 * A custom wall piece keeps its drawing's proportions inside its width and height, so a drawing of another
 * shape leaves gaps. The selection ring hugs the drawing instead of the whole width and height.
 */
function drawnOnWall(corners: Point[], piece: Piece): Point[] {
  const shapes = piece.prop?.front ?? [];
  if (!shapes.length) return corners;
  const box = shapesBounds(shapes, TRIM_PAD);
  const w = piece.size.w;
  const h = piece.size.h;
  const fit = Math.min(w / box.w, h / box.h);
  const fw = (box.w * fit) / w;
  const fh = (box.h * fit) / h;
  const [tl, tr, , bl] = corners;
  const at = (u: number, v: number): Point => ({
    x: tl.x + (tr.x - tl.x) * u + (bl.x - tl.x) * v,
    y: tl.y + (tr.y - tl.y) * u + (bl.y - tl.y) * v,
  });
  const u0 = (1 - fw) / 2;
  const v0 = (1 - fh) / 2;
  return [at(u0, v0), at(u0 + fw, v0), at(u0 + fw, v0 + fh), at(u0, v0 + fh)];
}

export interface Placed {
  item: Item;
  piece: Piece;
  /** Screen outline in room coordinates, for tapping. */
  hull: Point[];
  /** The selection ring: the floor footprint, or the piece's rectangle on the wall. */
  ring: Point[];
}

function hullOf(points: Point[]): Point[] {
  const p = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const q of list) {
      while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
      out.push(q);
    }
    return out.slice(0, -1);
  };
  return [...half(p), ...half([...p].reverse())];
}

function corners(b: Box): Point[] {
  return [b.z0, b.z1].flatMap((z) => [project(b.x0, b.y0, z), project(b.x1, b.y0, z), project(b.x1, b.y1, z), project(b.x0, b.y1, z)]);
}

/** A floor rectangle at height z, a little outside the box. */
function diamond(b: Box, z: number, pad = 0): Point[] {
  return [project(b.x0 - pad, b.y0 - pad, z), project(b.x1 + pad, b.y0 - pad, z), project(b.x1 + pad, b.y1 + pad, z), project(b.x0 - pad, b.y1 + pad, z)];
}

function surface(room: Room, library: readonly Creation[], ref: string, fallback: string): Pattern {
  const found = builtInPattern(ref) ?? findCustom(room, library, ref);
  return found?.kind === 'pattern' ? found : builtInPattern(fallback)!;
}

/** Draws the whole room in room coordinates and returns the placed items in paint order. */
export function drawRoom(ctx: Ctx, room: Room, library: readonly Creation[]): Placed[] {
  const floor = surface(room, library, room.floor, 'c:honey-oak');
  const left = surface(room, library, room.wallL, 'c:warm-cream');
  const right = surface(room, library, room.wallR, 'c:warm-cream');
  // The cut edge of the floor slab.
  const slab = 0.22;
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      if (!hasTile(room.tiles, x, y)) continue;
      if (!hasTile(room.tiles, x, y + 1)) face(ctx, [project(x, y + 1), project(x + 1, y + 1), project(x + 1, y + 1, -slab), project(x, y + 1, -slab)], '#8b6a4f');
      if (!hasTile(room.tiles, x + 1, y)) face(ctx, [project(x + 1, y), project(x + 1, y + 1), project(x + 1, y + 1, -slab), project(x + 1, y, -slab)], '#6f523c');
    }
  }
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) if (hasTile(room.tiles, x, y)) drawFloorTile(ctx, floor, x, y);

  const { rugs, entries } = roomScene(room, library);
  const placed: Placed[] = [];
  for (const { item, piece, box } of rugs) {
    // The canvas maps onto the rug's whole footprint; a see-through rug only shows its drawn part.
    const trim = rugTrim(piece.pattern!);
    const full = untrimRug(box, trim, item.rot);
    const pts = diamond(full, 0);
    ctx.save();
    if (item.rot % 2) skew(ctx, patternTile(piece.pattern!), pts[1], pts[2], pts[0], 0);
    else skew(ctx, patternTile(piece.pattern!), pts[0], pts[1], pts[3], 0);
    ctx.restore();
    const shown = diamond(box, 0);
    placed.push({ item, piece, hull: shown, ring: diamond(box, 0, 0.06) });
  }
  for (const entry of entries) {
    if (entry.kind === 'wall') drawWallPanel(ctx, entry.wall === 'left' ? left : right, entry.wall, entry.x, entry.y, entry.height);
    else placed.push(drawItem(ctx, entry));
  }
  return placed;
}

function drawItem(ctx: Ctx, { item, piece, z, box }: Extract<SceneEntry, { kind: 'item' }>): Placed {
  if (piece.size.placement === 'wall') {
    const hull = drawOnWall(ctx, piece, item);
    const ring = piece.prop ? drawnOnWall(hull, piece) : hull;
    return { item, piece, hull: ring, ring };
  }
  const full = { ...box, z1: z + piece.size.h * item.scale };
  drawStanding(ctx, piece, item.rot, item.scale, (box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, z);
  return { item, piece, hull: hullOf(corners(full)), ring: diamond(box, z, 0.06) };
}

export function drawSelection(ctx: Ctx, ring: readonly Point[], color: string): void {
  ctx.save();
  poly(ctx, ring);
  ctx.setLineDash([6, 4]);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.restore();
}

export function hitPlaced(placed: readonly Placed[], x: number, y: number): Placed | null {
  for (let i = placed.length - 1; i >= 0; i--) {
    if (inside([x, y], placed[i].hull.map((p): Pt => [p.x, p.y]))) return placed[i];
  }
  return null;
}

/** Which surface a room point is on. */
export function hitSurface(room: Room, x: number, y: number): 'floor' | 'wallL' | 'wallR' | null {
  const quad = (pts: Point[]) => inside([x, y], pts.map((p): Pt => [p.x, p.y]));
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      if (hasTile(room.tiles, i, j) && quad([project(i, j), project(i + 1, j), project(i + 1, j + 1), project(i, j + 1)])) return 'floor';
    }
  }
  const walls = wallsFor(room.tiles);
  const leftAt = (h: number) => (w: { x: number; y: number }) => quad([project(w.x, w.y), project(w.x, w.y + 1), project(w.x, w.y + 1, h), project(w.x, w.y, h)]);
  const rightAt = (h: number) => (w: { x: number; y: number }) => quad([project(w.x, w.y), project(w.x + 1, w.y), project(w.x + 1, w.y, h), project(w.x, w.y, h)]);
  if (walls.left.some(leftAt(WALL_HEIGHT)) || walls.lowLeft.some(leftAt(LOW_WALL_HEIGHT))) return 'wallL';
  if (walls.right.some(rightAt(WALL_HEIGHT)) || walls.lowRight.some(rightAt(LOW_WALL_HEIGHT))) return 'wallR';
  return null;
}

export interface View {
  scale: number;
  dx: number;
  dy: number;
}

export function fitRoom(tiles: readonly string[], width: number, height: number, pad = 14): View {
  const b = roomBounds(tiles);
  const scale = Math.min((width - pad * 2) / b.w, (height - pad * 2) / (b.h + 10));
  return { scale, dx: width / 2 - (b.x + b.w / 2) * scale, dy: height / 2 - (b.y + b.h / 2) * scale };
}

/** Sizes a canvas for the screen's pixel density and returns a context in CSS pixels. */
export function setupCanvas(canvas: HTMLCanvasElement, width: number, height: number): Ctx {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return ctx;
}

/** A small picture of any piece, centred in a size by size canvas. */
export function drawThumb(canvas: HTMLCanvasElement, piece: Creation | BuiltIn, size = 72): void {
  const ctx = setupCanvas(canvas, size, size);
  if ('kind' in piece && piece.kind === 'pattern') {
    const tile = patternTile(piece);
    if (piece.type === 'rug') ctx.drawImage(tile, 4, 4, size - 8, size - 8);
    else if (piece.tall) ctx.drawImage(tile, size / 4, 0, size / 2, size);
    else for (const x of [0, size / 2]) for (const y of [0, size / 2]) ctx.drawImage(tile, x, y, size / 2, size / 2);
    return;
  }
  if ('kind' in piece && piece.blocks) {
    fitVolume(ctx, { x0: 0, y0: 0, z0: 0, x1: piece.w, y1: piece.d ?? piece.w, z1: piece.h }, size, size, 3);
    drawBlocks(ctx, propFaces(piece, 0));
    return;
  }
  const builtIn = 'kind' in piece ? null : piece;
  const shapes = builtIn ? builtIn.art : (piece as Prop).front;
  if (shapes) {
    // Built-in wall art keeps its real proportions.
    const box = builtIn ? { x: 0, y: 0, w: 100, h: 100 } : shapeBounds(shapes);
    const ratio = builtIn ? builtIn.w / builtIn.h : box.w / box.h;
    const w = (size - 8) * Math.min(1, ratio);
    const h = (size - 8) * Math.min(1, 1 / ratio);
    ctx.translate((size - w) / 2, (size - h) / 2);
    ctx.scale(w / box.w, h / box.h);
    ctx.translate(-box.x, -box.y);
    drawShapes(ctx, shapes);
    return;
  }
  const solid = builtIn!;
  fitVolume(ctx, { x0: 0, y0: 0, z0: 0, x1: solid.w, y1: solid.d, z1: solid.h }, size, size, 3);
  drawSolid(ctx, solid, 0);
}

/** Centres and scales a box of room space in a canvas, and returns that view. */
export function fitVolume(ctx: Ctx, box: Box, width: number, height: number, pad: number): View {
  const pts = corners(box);
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const w = Math.max(...xs) - Math.min(...xs);
  const h = Math.max(...ys) - Math.min(...ys);
  const scale = Math.min((width - pad * 2) / w, (height - pad * 2) / h);
  const view = { scale, dx: width / 2 - (Math.min(...xs) + w / 2) * scale, dy: height / 2 - (Math.min(...ys) + h / 2) * scale };
  ctx.translate(view.dx, view.dy);
  ctx.scale(view.scale, view.scale);
  return view;
}
